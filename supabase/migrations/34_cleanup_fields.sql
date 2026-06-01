-- 1. search vector trigger fix (drop thread_summary reference)
-- 2. drop obsolete columns
-- 3. fix fn_trg_user_background_changed coalesce order
-- 4. fix fn_users_pending_context to include pioneers
-- 5. fix match_threads_for_learner fallback missing filters
begin;

-- 1. search vector trigger — drop before column removal thread_summary is being dropped so remove it from the trigger
drop trigger if exists trg_threads_search_vector on threads;

create or replace function fn_threads_search_vector()
returns trigger language plpgsql as $$
begin
  new.search_vector :=
    setweight(to_tsvector('english', coalesce(new.title, '')),       'A') ||
    setweight(to_tsvector('english', coalesce(new.target_role, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(new.domain, '')),      'B') ||
    setweight(to_tsvector('english', coalesce(new.thread_preview, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(new.college, '')),     'C');
  return new;
end;
$$;

create trigger trg_threads_search_vector
  before insert or update of title, target_role, domain, college
  on threads
  for each row execute function fn_threads_search_vector();

alter table threads
  drop column if exists summary_embedding,
  drop column if exists thread_overview_embedding,
  drop column if exists pioneer_snapshot_embedding,
  drop column if exists pioneer_info_embedding,
  drop column if exists context_embedding,
  drop column if exists summary_stale,
  drop column if exists summary_model,
  drop column if exists summary_generated_at,
  drop column if exists snapshot_embedded_at,
  drop column if exists thread_summary;

-- 3. fix fn_trg_user_background_changed
-- bug: coalesce(new.id, old.id, new.user_id, old.user_id) on roles table new.id is the role 
-- UUID not user UUID so the update matched no users and context never went stale
-- fix: user_id first, id as fallback (for users table trigger)
create or replace function fn_trg_user_background_changed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update users
  set context_embedding_stale = true
  where id = coalesce(new.user_id, old.user_id, new.id, old.id);
  return coalesce(new, old);
end;
$$;

-- 4. fix fn_users_pending_context
-- bug: filtered to role='learner' only — pioneers with stale context_embedding were never re-queued
-- fix: include all users, coalesce domain from both profile tables
create or replace function fn_users_pending_context(p_limit int default 50)
returns table (
  user_id      uuid,
  college      text,
  college_tier college_tier_enum,
  city         text,
  domain       text
)
language sql stable
security definer
set search_path = public
as $$
  select
    u.id,
    u.college,
    u.college_tier,
    u.city,
    coalesce(lp.domain, pp.domain) as domain
  from users u
  left join learner_profiles lp on lp.user_id = u.id
  left join pioneer_profiles pp on pp.user_id = u.id
  where u.context_embedding_stale = true
  order by u.updated_at desc
  limit p_limit;
$$;

-- 5. fix match_threads_for_learner
-- bug: fallback query when context_embedding is null ignored
-- p_college_tier and p_domain filters — new users got unfiltered feed regardless of their preferences
create or replace function match_threads_for_learner(
  p_learner_id   uuid,
  p_limit        int  default 20,
  p_college_tier text default null,
  p_domain       text default null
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
  similarity      float,
  final_score     float
)
language plpgsql stable
security definer
set search_path = public
as $$
declare
  v_ctx         vector(768);
  v_goal        vector(768);
  v_ctx_norm    vector(768);
  v_goal_norm   vector(768);
  v_max_score   numeric;
  v_w_identity  numeric;
  v_w_sections  numeric;
  v_w_qa        numeric;
  v_w_freshness numeric;
  v_w_score     numeric;
begin
  set local ivfflat.probes = 10;

  p_limit := least(greatest(p_limit, 1), 100);

  select context_embedding, goal_embedding
  into v_ctx, v_goal
  from users
  where id = p_learner_id;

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
             where status = 'published' and is_visible = true), 1)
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

  if v_goal_norm is not null then
    v_w_identity  := 0.35;
    v_w_sections  := 0.25;
    v_w_qa        := 0.15;
    v_w_freshness := 0.15;
    v_w_score     := 0.10;
  else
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
      v_w_identity * (1 - (t.pioneer_identity_embedding <=> v_ctx_norm))

      + case
          when v_goal_norm is not null and t.sections_embedding is not null
          then v_w_sections * (1 - (t.sections_embedding <=> v_goal_norm))
          when v_goal_norm is not null and t.qa_embedding is not null
          then v_w_sections * (1 - (t.qa_embedding <=> v_goal_norm))
          else 0.0
        end

      + case
          when v_goal_norm is not null and t.qa_embedding is not null
          then v_w_qa * (1 - (t.qa_embedding <=> v_goal_norm))
          when v_goal_norm is not null and t.sections_embedding is not null
          then v_w_qa * (1 - (t.sections_embedding <=> v_goal_norm))
          else 0.0
        end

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

grant execute on function fn_users_pending_context(int)
  to service_role;

grant execute on function match_threads_for_learner(uuid, int, text, text)
  to authenticated;

analyze threads;
analyze users;

commit;