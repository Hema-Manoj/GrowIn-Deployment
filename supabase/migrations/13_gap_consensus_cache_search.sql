begin;

create index if not exists idx_threads_search_vector
on threads
using gin(search_vector);

create index if not exists idx_threads_summary_embedding
on threads
using ivfflat (summary_embedding vector_cosine_ops)
with (lists = 100);

create index if not exists idx_threads_status_visible
on threads(status, is_visible);

create index if not exists idx_threads_domain
on threads(domain);

create index if not exists idx_threads_college_tier
on threads(college_tier);

create or replace function fn_search_threads(
  p_query text,
  p_limit int default 20,
  p_offset int default 0,
  p_college_tier text default null,
  p_domain text default null
)
returns table (
  thread_id uuid,
  title text,
  pioneer_id uuid,
  company text,
  role text,
  target_role text,
  domain text,
  college_tier college_tier_enum,
  timeline_months int,
  thread_score numeric,
  freshness numeric,
  rank float
)
language plpgsql
stable
as $$
declare
  v_tsquery tsquery;
begin
  if trim(coalesce(p_query, '')) = '' then
    return;
  end if;
  p_limit := least(greatest(p_limit, 1), 100);
  p_offset := greatest(p_offset, 0);
  v_tsquery := websearch_to_tsquery('english', p_query);
  return query
  select
    t.id as thread_id,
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
    ts_rank_cd(t.search_vector, v_tsquery)::float as rank
  from threads t
  where
    t.status = 'published'
    and t.is_visible = true
    and t.search_vector @@ v_tsquery
    and (
      p_college_tier is null
      or t.college_tier::text = p_college_tier
    )
    and (
      p_domain is null
      or t.domain = p_domain
    )
  order by
    rank desc,
    t.thread_score desc nulls last,
    t.freshness desc nulls last
  limit p_limit
  offset p_offset;
end;
$$;

create or replace function fn_hybrid_search(
  p_learner_id uuid,
  p_query text,
  p_limit int default 20,
  p_college_tier text default null,
  p_domain text default null
)
returns table (
  thread_id uuid,
  title text,
  pioneer_id uuid,
  target_role text,
  domain text,
  college_tier college_tier_enum,
  thread_score numeric,
  freshness numeric,
  keyword_rank float,
  semantic_rank float,
  final_score float
)
language plpgsql
stable
as $$
declare
  v_tsquery tsquery;
  v_context_embedding vector(768);
  v_max_score numeric;
begin
  if trim(coalesce(p_query, '')) = '' then
    return;
  end if;
  p_limit := least(greatest(p_limit, 1), 100);
  v_tsquery := websearch_to_tsquery('english', p_query);
  select u.context_embedding
  into v_context_embedding
  from users u
  where u.id = p_learner_id;
  select greatest(coalesce(max(t.thread_score), 1), 1)
  into v_max_score
  from threads t
  where
    t.status = 'published'
    and t.is_visible = true;
  return query
  with ranked_threads as (
    select
      t.id,
      t.title,
      t.pioneer_id,
      t.target_role,
      t.domain,
      t.college_tier,
      t.thread_score,
      t.freshness,
      ts_rank_cd(t.search_vector, v_tsquery)::float
      as keyword_rank,
      case
        when
          v_context_embedding is not null
          and t.summary_embedding is not null
        then
          ( 1 - (t.summary_embedding <=> v_context_embedding))::float
        else 0
      end
      as semantic_rank
    from threads t
    where
      t.status = 'published'
      and t.is_visible = true
      and (
        t.search_vector @@ v_tsquery
        or (
          v_context_embedding is not null
          and t.summary_embedding is not null
        )
      )
      and (
        p_college_tier is null
        or t.college_tier::text = p_college_tier
      )
      and (
        p_domain is null
        or t.domain = p_domain
      )
  )
  select
    rt.id as thread_id,
    rt.title,
    rt.pioneer_id,
    rt.target_role,
    rt.domain,
    rt.college_tier,
    rt.thread_score,
    rt.freshness,
    rt.keyword_rank,
    rt.semantic_rank,
    ((rt.keyword_rank * 0.45)+(rt.semantic_rank * 0.35)+(coalesce(rt.freshness, 0) / 100.0) * 0.10+
      (coalesce(rt.thread_score, 0) / v_max_score) * 0.10)::float as final_score
  from ranked_threads rt
  order by
    final_score desc,
    rt.thread_score desc nulls last,
    rt.freshness desc nulls last
  limit p_limit;
end;
$$;

create or replace function fn_gap_cache_key(
  p_target_role text,
  p_college_tier text default null
)
returns text
language sql
immutable
as $$
  select
    lower(trim(p_target_role))
    || '|'
    || coalesce(
      lower(trim(p_college_tier)),
      'any'
    );
$$;

create unique index if not exists idx_gap_cache_unique
on gap_consensus_cache(cache_key);

create index if not exists idx_gap_cache_lookup
on gap_consensus_cache(cache_key, expires_at);

create or replace function fn_get_gap_cache(
  p_target_role text,
  p_college_tier text default null
)
returns table (
  id uuid,
  gaps jsonb,
  strategies jsonb,
  thread_ids_used uuid[],
  synthesised_at timestamptz,
  expires_at timestamptz,
  is_fresh boolean
)
language sql
stable
as $$
  select
    gcc.id,
    gcc.gaps,
    gcc.strategies,
    gcc.thread_ids_used,
    gcc.synthesised_at,
    gcc.expires_at,
    (gcc.expires_at > now()) as is_fresh
  from gap_consensus_cache gcc
  where
    gcc.cache_key = fn_gap_cache_key(
      p_target_role,
      p_college_tier
    )
    and gcc.expires_at > now()
  limit 1;
$$;

create or replace function fn_upsert_gap_cache(
  p_target_role text,
  p_college_tier text,
  p_gaps jsonb,
  p_strategies jsonb,
  p_thread_ids uuid[],
  p_ttl_days int default 7
)
returns uuid
language plpgsql
volatile
as $$
declare
  v_id uuid;
  v_college_tier college_tier_enum;
begin
  begin
    v_college_tier := p_college_tier::college_tier_enum;
  exception
    when others then
      v_college_tier := null;
  end;
  insert into gap_consensus_cache (
    cache_key,
    target_role,
    college_tier,
    gaps,
    strategies,
    thread_ids_used,
    synthesised_at,
    expires_at
  )
  values (
    fn_gap_cache_key(
      p_target_role,
      p_college_tier
    ),
    p_target_role,
    v_college_tier,
    p_gaps,
    p_strategies,
    p_thread_ids,
    now(),
    now() + make_interval(days => p_ttl_days)
  )
  on conflict (cache_key)
  do update set
    gaps = excluded.gaps,
    strategies = excluded.strategies,
    thread_ids_used = excluded.thread_ids_used,
    synthesised_at = now(),
    expires_at = now() + make_interval(days => p_ttl_days)
  returning gap_consensus_cache.id
  into v_id;
  return v_id;
end;
$$;

create or replace function fn_link_role_gap_cache(
  p_role_id uuid,
  p_cache_id uuid
)
returns void
language sql
volatile
as $$
  update roles
  set gap_cache_id = p_cache_id
  where id = p_role_id;
$$;

alter table gap_consensus_cache
enable row level security;

drop policy if exists "read_gap_cache" on gap_consensus_cache;

create policy "read_gap_cache" on gap_consensus_cache
for select using (auth.role() = 'authenticated');

drop policy if exists "service_insert_gap_cache" on gap_consensus_cache;

create policy "service_insert_gap_cache" on gap_consensus_cache
for insert with check (auth.role() = 'service_role');

drop policy if exists "service_update_gap_cache" on gap_consensus_cache;

create policy "service_update_gap_cache" on gap_consensus_cache
for update using (auth.role() = 'service_role')
with check (auth.role() = 'service_role');

drop policy if exists "service_delete_gap_cache" on gap_consensus_cache;

create policy "service_delete_gap_cache" on gap_consensus_cache
for delete using (auth.role() = 'service_role');

grant execute on function fn_search_threads(text,int,int,text,text) to authenticated;

grant execute on function fn_hybrid_search(uuid,text,int,text,text)to authenticated;

grant execute on function fn_gap_cache_key(text,text) to authenticated;

grant execute on function fn_get_gap_cache(text,text) to authenticated;

grant execute on function fn_upsert_gap_cache(text,text,jsonb,jsonb,uuid[],int) to service_role;

grant execute on function fn_link_role_gap_cache(uuid,uuid) to service_role;

grant execute on function fn_leaderboard_with_me(uuid,int) to authenticated;

grant execute on function fn_build_question_embedding_payload(uuid)to authenticated;

grant execute on function fn_mark_question_resolved(uuid) to authenticated;

analyze threads;
analyze gap_consensus_cache;

commit;