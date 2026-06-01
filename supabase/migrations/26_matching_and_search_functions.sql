begin;

drop function if exists match_threads_for_learner(uuid, int, text, text);
drop function if exists fn_match_by_background(uuid, int, text, text);
drop function if exists fn_search_threads(text, int, int, text, text);
drop function if exists fn_hybrid_search(uuid, text, int, text, text);

-- MATCH THREADS FOR LEARNER (feed/discovery)+fallbacks
-- Weights:
--   35% pioneer_identity vs user's context_embedding
--   25% sections_embedding vs user's goal_embedding
--   15% qa_embedding vs user's goal_embedding
--   15% freshness
--   10% thread_score
create or replace function match_threads_for_learner(
  p_learner_id  uuid,
  p_limit       int  default 20,
  p_college_tier text default null,
  p_domain       text default null
)
returns table (
  thread_id    uuid,
  title        text,
  pioneer_id   uuid,
  company      text,
  role         text,
  target_role  text,
  domain       text,
  college_tier college_tier_enum,
  timeline_months int,
  thread_score numeric,
  freshness    numeric,
  similarity   float,
  final_score  float
)
language plpgsql stable
security definer
set search_path = public
as $$
declare
  v_ctx          vector(768);
  v_goal         vector(768);
  v_ctx_norm     vector(768);
  v_goal_norm    vector(768);
  v_max_score    numeric;
  v_w_identity   numeric;
  v_w_sections   numeric;
  v_w_qa         numeric;
  v_w_freshness  numeric;
  v_w_score      numeric;
begin
  set local ivfflat.probes = 10;

  p_limit := least(greatest(p_limit, 1), 100);

  select context_embedding, goal_embedding
  into v_ctx, v_goal
  from users
  where id = p_learner_id;

  -- hard fallback: no context embedding at all → return by score+freshness
  if v_ctx is null then
    return query
      select
        t.id, t.title, t.pioneer_id, t.company, t.role,
        t.target_role, t.domain, t.college_tier,
        t.timeline_months, t.thread_score, t.freshness,
        0.0::float as similarity,
        (
          (coalesce(t.freshness, 0) / 100.0) * 0.5 +
          (coalesce(t.thread_score, 0) / greatest(
            (select max(thread_score) from threads
             where status='published' and is_visible=true), 1)
          ) * 0.5
        )::float as final_score
      from threads t
      where t.status = 'published'
        and t.is_visible = true
        and (p_college_tier is null or t.college_tier::text = p_college_tier)
        and (p_domain is null or t.domain = p_domain)
      order by final_score desc
      limit p_limit;
    return;
  end if;

  v_ctx_norm  := l2_normalize(v_ctx);
  v_goal_norm := case when v_goal is not null
                   then l2_normalize(v_goal)
                   else null end;

  -- weight redistribution
  if v_goal_norm is not null then
    v_w_identity  := 0.35;
    v_w_sections  := 0.25;
    v_w_qa        := 0.15;
    v_w_freshness := 0.15;
    v_w_score     := 0.10;
  else
    -- no goal → redistribute goal weights to identity + freshness + score
    v_w_identity  := 0.55;
    v_w_sections  := 0.0;
    v_w_qa        := 0.0;
    v_w_freshness := 0.25;
    v_w_score     := 0.20;
  end if;

  select greatest(coalesce(max(thread_score), 1), 1)
  into v_max_score
  from threads
  where status = 'published' and is_visible = true;

  return query
  select
    t.id,
    t.title,
    t.pioneer_id,
    t.company,
    t.role,
    t.target_role,
    t.domain,
    t.college_tier,
    t.timeline_months,
    t.thread_score,
    t.freshness,
    (1 - (t.pioneer_identity_embedding <=> v_ctx_norm))::float as similarity,
    (
      -- identity vs learner background
      v_w_identity * (1 - (t.pioneer_identity_embedding <=> v_ctx_norm))

      -- sections vs learner goal
      + case
          when v_goal_norm is not null and t.sections_embedding is not null
          then v_w_sections * (1 - (t.sections_embedding <=> v_goal_norm))
          when v_goal_norm is not null and t.qa_embedding is not null
          -- sections null but qa present then give sections weight to qa
          then v_w_sections * (1 - (t.qa_embedding <=> v_goal_norm))
          else 0.0
        end

      -- qa vs learner goal 
      + case
          when v_goal_norm is not null and t.qa_embedding is not null
          then v_w_qa * (1 - (t.qa_embedding <=> v_goal_norm))
          when v_goal_norm is not null and t.sections_embedding is not null
          -- qa null but sections present then give qa weight to sections
          then v_w_qa * (1 - (t.sections_embedding <=> v_goal_norm))
          else 0.0
        end

      -- freshness and score
      + v_w_freshness * (coalesce(t.freshness, 0) / 100.0)
      + v_w_score     * (coalesce(t.thread_score, 0) / v_max_score)
    )::float as final_score
  from threads t
  where t.status = 'published'
    and t.is_visible = true
    and t.pioneer_identity_embedding is not null
    and (p_college_tier is null or t.college_tier::text = p_college_tier)
    and (p_domain is null or t.domain = p_domain)
  order by final_score desc
  limit p_limit;
end;
$$;

-- HYBRID SEARCH
-- Weights:
--   20% keyword (ts_rank_cd)
--   20% pioneer_identity vs context_embedding
--   15% sections vs query vector
--   15% qa vs query vector
--   15% freshness
--   15% thread_score
create or replace function fn_hybrid_search(
  p_learner_id      uuid,
  p_query           text,
  p_query_embedding vector(768) default null,
  p_limit           int  default 20,
  p_college_tier    text default null,
  p_domain          text default null
)
returns table (
  thread_id     uuid,
  title         text,
  pioneer_id    uuid,
  target_role   text,
  domain        text,
  college_tier  college_tier_enum,
  thread_score  numeric,
  freshness     numeric,
  keyword_rank  float,
  semantic_rank float,
  final_score   float
)
language plpgsql stable
security definer
set search_path = public
as $$
declare
  v_tsquery  tsquery;
  v_ctx      vector(768);
  v_ctx_norm vector(768);
  v_q_norm   vector(768);
  v_max      numeric;
begin
  set local ivfflat.probes = 10;

  if trim(coalesce(p_query, '')) = '' then return; end if;

  p_limit := least(greatest(p_limit, 1), 100);

  v_tsquery := websearch_to_tsquery('english', p_query);

  v_q_norm := case when p_query_embedding is not null
                then l2_normalize(p_query_embedding)
                else null end;

  -- learner context for background personalisation
  if p_learner_id is not null then
    select context_embedding into v_ctx
    from users where id = p_learner_id;
    v_ctx_norm := case when v_ctx is not null
                    then l2_normalize(v_ctx) else null end;
  end if;

  select greatest(coalesce(max(thread_score), 1), 1)
  into v_max
  from threads
  where status = 'published' and is_visible = true;

  return query
  select
    t.id,
    t.title,
    t.pioneer_id,
    t.target_role,
    t.domain,
    t.college_tier,
    t.thread_score,
    t.freshness,
    ts_rank_cd(t.search_vector, v_tsquery)::float as keyword_rank,
    -- semantic component
    case
      when v_q_norm is not null and t.sections_embedding is not null
        then (1 - (t.sections_embedding <=> v_q_norm))
      else 0.0
    end::float as semantic_rank,
    (
      -- keyword
      0.20 * ts_rank_cd(t.search_vector, v_tsquery)

      -- identity vs learner background (personalisation)
      + case
          when v_ctx_norm is not null and t.pioneer_identity_embedding is not null
          then 0.20 * (1 - (t.pioneer_identity_embedding <=> v_ctx_norm))
          else 0.0
        end

      -- sections vs query
      + case
          when v_q_norm is not null and t.sections_embedding is not null
          then 0.15 * (1 - (t.sections_embedding <=> v_q_norm))
          when v_q_norm is not null and t.qa_embedding is not null
          then 0.15 * (1 - (t.qa_embedding <=> v_q_norm))
          else 0.0
        end

      -- qa vs query
      + case
          when v_q_norm is not null and t.qa_embedding is not null
          then 0.15 * (1 - (t.qa_embedding <=> v_q_norm))
          when v_q_norm is not null and t.sections_embedding is not null
          then 0.15 * (1 - (t.sections_embedding <=> v_q_norm))
          else 0.0
        end

      -- freshness + score
      + 0.15 * (coalesce(t.freshness, 0) / 100.0)
      + 0.15 * (coalesce(t.thread_score, 0) / v_max)
    )::float as final_score
  from threads t
  where t.status = 'published'
    and t.is_visible = true
    and (
      t.search_vector @@ v_tsquery
      or (
        v_q_norm is not null
        and (t.sections_embedding is not null or t.qa_embedding is not null)
      )
    )
    and (p_college_tier is null or t.college_tier::text = p_college_tier)
    and (p_domain is null or t.domain = p_domain)
  order by final_score desc
  limit p_limit;
end;
$$;

-- NORMAL SEARCH (keyword dominant)
-- 80% keyword + 16% sections semantic + 4% qa semantic (No user vector — pure content search)
create or replace function fn_search_threads(
  p_query           text,
  p_query_embedding vector(768) default null,
  p_limit           int  default 20,
  p_offset          int  default 0,
  p_college_tier    text default null,
  p_domain          text default null
)
returns table (
  thread_id       uuid,
  title           text,
  pioneer_id      uuid,
  company         text,
  role            text,
  target_role     text,
  domain          text,
  college_tier    college_tier_enum,
  timeline_months int,
  thread_score    numeric,
  freshness       numeric,
  rank            float
)
language plpgsql stable
security definer
set search_path = public
as $$
declare
  v_tsquery tsquery;
  v_q_norm  vector(768);
begin
  if trim(coalesce(p_query, '')) = '' then return; end if;

  p_limit  := least(greatest(p_limit, 1), 100);
  p_offset := greatest(p_offset, 0);

  v_tsquery := websearch_to_tsquery('english', p_query);
  v_q_norm  := case when p_query_embedding is not null
                 then l2_normalize(p_query_embedding)
                 else null end;

  return query
  select
    t.id,
    t.title,
    t.pioneer_id,
    t.company,
    t.role,
    t.target_role,
    t.domain,
    t.college_tier,
    t.timeline_months,
    t.thread_score,
    t.freshness,
    (
      0.80 * ts_rank_cd(t.search_vector, v_tsquery)

      + case
          when v_q_norm is not null and t.sections_embedding is not null
          then 0.16 * (1 - (t.sections_embedding <=> v_q_norm))
          else 0.0
        end

      + case
          when v_q_norm is not null and t.qa_embedding is not null
          then 0.04 * (1 - (t.qa_embedding <=> v_q_norm))
          else 0.0
        end
    )::float as rank
  from threads t
  where t.status = 'published'
    and t.is_visible = true
    and t.search_vector @@ v_tsquery
    and (p_college_tier is null or t.college_tier::text = p_college_tier)
    and (p_domain is null or t.domain = p_domain)
  order by rank desc, t.thread_score desc nulls last
  limit p_limit
  offset p_offset;
end;
$$;

-- MATCH BY BACKGROUND (pioneer directory page only)
-- 50% identity vs context, 25% freshness, 25% thread_score
-- Raises exception if context_embedding null (because every pioneer must have their context embedded and this is pioneer only)
create or replace function fn_match_by_background(
  p_learner_id   uuid,
  p_limit        int  default 20,
  p_college_tier text default null,
  p_domain       text default null
)
returns table (
  thread_id            uuid,
  title                text,
  pioneer_id           uuid,
  company              text,
  role                 text,
  target_role          text,
  domain               text,
  college_tier         college_tier_enum,
  timeline_months      int,
  thread_score         numeric,
  freshness            numeric,
  background_similarity float
)
language plpgsql stable
security definer
set search_path = public
as $$
declare
  v_ctx      vector(768);
  v_ctx_norm vector(768);
  v_max      numeric;
begin
  set local ivfflat.probes = 5;

  select context_embedding into v_ctx
  from users where id = p_learner_id;

  if v_ctx is null then
    raise exception
      'user % has no context_embedding — run embed-user first',
      p_learner_id;
  end if;

  v_ctx_norm := l2_normalize(v_ctx);

  select greatest(coalesce(max(thread_score), 1), 1)
  into v_max
  from threads
  where status = 'published' and is_visible = true;

  return query
  select
    t.id,
    t.title,
    t.pioneer_id,
    t.company,
    t.role,
    t.target_role,
    t.domain,
    t.college_tier,
    t.timeline_months,
    t.thread_score,
    t.freshness,
    (
      0.50 * (1 - (t.pioneer_identity_embedding <=> v_ctx_norm))
      + 0.25 * (coalesce(t.freshness, 0) / 100.0)
      + 0.25 * (coalesce(t.thread_score, 0) / v_max)
    )::float as background_similarity
  from threads t
  where t.status = 'published'
    and t.is_visible = true
    and t.pioneer_identity_embedding is not null
    and (p_college_tier is null or t.college_tier::text = p_college_tier)
    and (p_domain is null or t.domain = p_domain)
  order by background_similarity desc
  limit p_limit;
end;
$$;

-- SKILL GAP FUNCTION
-- Returns skillsets a thread has that a learner is missing
create or replace function fn_get_missing_skillsets(
  p_thread_id uuid,
  p_user_id   uuid
)
returns table (
  skillset_id   uuid,
  skill_name    text,
  proficiency   text,
  source        skillset_source
)
language plpgsql stable
security definer
set search_path = public
as $$
begin
  if auth.uid() <> p_user_id then
    raise exception 'permission denied';
  end if;

  return query
  select
    ts.skillset_id,
    s.name,
    ts.proficiency,
    ts.source
  from thread_skillsets ts
  join skillsets s on s.id = ts.skillset_id
  where ts.thread_id = p_thread_id
    and ts.skillset_id not in (
      select us.skillset_id
      from user_skillsets us
      where us.user_id = p_user_id
    )
  order by s.name;
end;
$$;

-- GRANTS
grant execute on function match_threads_for_learner(uuid,int,text,text)
  to authenticated;

grant execute on function fn_hybrid_search(uuid,text,vector,int,text,text)
  to authenticated;

grant execute on function fn_search_threads(text,vector,int,int,text,text)
  to authenticated;

grant execute on function fn_match_by_background(uuid,int,text,text)
  to authenticated;

grant execute on function fn_get_missing_skillsets(uuid,uuid)
  to authenticated;

commit;