-- Fixes integrated:
-- 1. fn_gap_cache_key       — adds domain to cache key
-- 2. fn_get_gap_cache       — adds domain param, uses new key
-- 3. fn_upsert_gap_cache    — adds domain param, fixes silent enum cast, uses new key
-- 4. fn_get_missing_skillsets — adds persona='learner' filter
-- 5. fn_get_learner_gap_cache — new: reads learner_profiles directly, no caller guesswork
-- 6. fn_get_role_gap_analysis — new: surfaces cached gaps for a learner's current role via roles.gap_cache_id
-- 7. trg_invalidate_gap_cache_on_publish — new: invalidates cache when a new thread is published for matching key
-- 8. idx_gap_cache_unique   — updated to include domain
begin;

drop index if exists idx_gap_cache_unique;
drop index if exists idx_gap_cache_lookup;

-- add domain column to gap_consensus_cache so the new key can be stored and queried efficiently
alter table gap_consensus_cache
  add column if not exists domain text;

-- 1. fn_gap_cache_key — now includes domain
--    key format: lower(target_role)|lower(college_tier)|lower(domain) any null param becomes 'any'
create or replace function fn_gap_cache_key(
  p_target_role  text,
  p_college_tier text default null,
  p_domain       text default null
)
returns text
language sql
immutable
security definer
set search_path = public
as $$
  select
    lower(trim(p_target_role))
    || '|' || coalesce(lower(trim(p_college_tier)), 'any')
    || '|' || coalesce(lower(trim(p_domain)), 'any');
$$;

-- rebuild unique index on new key format existing rows will have null domain → 
-- key includes 'any' run backfill below before recreating unique index

-- backfill cache_key for existing rows using new format (existing rows had no domain — key becomes target_role|tier|any)
-- Normalize legacy rows: set domain to 'any' when missing and recompute cache_key using the new fn_gap_cache_key. 
-- Then deduplicate any rows that would conflict under the new key by keeping the newest entry.

-- set domain default for legacy rows
UPDATE gap_consensus_cache
SET domain = 'any'
WHERE domain IS NULL;

-- backfill cache_key for rows that have a target_role
UPDATE gap_consensus_cache
SET cache_key = fn_gap_cache_key(
  target_role,
  college_tier::text,
  domain
)
WHERE target_role IS NOT NULL;

-- Deduplicate by cache_key keeping the newest (by expires_at, then synthesised_at)
WITH ranked AS (
  SELECT id, cache_key,
    ROW_NUMBER() OVER (PARTITION BY cache_key ORDER BY expires_at DESC NULLS LAST, synthesised_at DESC NULLS LAST, id) AS rn
  FROM gap_consensus_cache
  WHERE cache_key IS NOT NULL
)
DELETE FROM gap_consensus_cache g
USING ranked r
WHERE g.id = r.id AND r.rn > 1;

-- create a partial unique index to enforce uniqueness for non-null keys
CREATE UNIQUE INDEX IF NOT EXISTS idx_gap_cache_unique
  ON gap_consensus_cache (cache_key)
  WHERE cache_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_gap_cache_lookup
  ON gap_consensus_cache (cache_key, expires_at);

CREATE INDEX IF NOT EXISTS idx_gap_cache_domain
  ON gap_consensus_cache (domain)
  WHERE domain IS NOT NULL;

-- 2. fn_get_gap_cache — adds p_domain parameter
create or replace function fn_get_gap_cache(
  p_target_role  text,
  p_college_tier text default null,
  p_domain       text default null
)
returns table (
  id              uuid,
  gaps            jsonb,
  strategies      jsonb,
  thread_ids_used uuid[],
  synthesised_at  timestamptz,
  expires_at      timestamptz,
  is_fresh        boolean
)
language sql
stable
security definer
set search_path = public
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
  where gcc.cache_key = fn_gap_cache_key(
      p_target_role,
      p_college_tier,
      p_domain
    )
    and gcc.expires_at > now()
  limit 1;
$$;

-- 3. fn_upsert_gap_cache — adds p_domain, fixes silent cast
create or replace function fn_upsert_gap_cache(
  p_target_role  text,
  p_college_tier text,
  p_domain       text,
  p_gaps         jsonb,
  p_strategies   jsonb,
  p_thread_ids   uuid[],
  p_ttl_days     int default 7
)
returns uuid
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_id           uuid;
  v_college_tier college_tier_enum;
begin
  if p_college_tier is not null then
    if p_college_tier not in ('tier1', 'tier2', 'tier3') then
      raise exception
        'invalid college_tier value: %. Must be tier1, tier2, or tier3.',
        p_college_tier;
    end if;
    v_college_tier := p_college_tier::college_tier_enum;
  end if;

  insert into gap_consensus_cache (
    cache_key,
    target_role,
    college_tier,
    domain,
    gaps,
    strategies,
    thread_ids_used,
    synthesised_at,
    expires_at
  )
  values (
    fn_gap_cache_key(p_target_role, p_college_tier, p_domain),
    p_target_role,
    v_college_tier,
    p_domain,
    p_gaps,
    p_strategies,
    p_thread_ids,
    now(),
    now() + make_interval(days => p_ttl_days)
  )
  on conflict (cache_key) do update set
    gaps            = excluded.gaps,
    strategies      = excluded.strategies,
    thread_ids_used = excluded.thread_ids_used,
    domain          = excluded.domain,
    synthesised_at  = now(),
    expires_at      = now() + make_interval(days => p_ttl_days)
  returning gap_consensus_cache.id
  into v_id;

  return v_id;
end;
$$;

-- 4. fn_get_missing_skillsets — add persona='learner' filter
create or replace function fn_get_missing_skillsets(
  p_thread_id uuid,
  p_user_id   uuid
)
returns table (
  skillset_id  uuid,
  skill_name   text,
  proficiency  text,
  source       skillset_source
)
language plpgsql
stable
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
      where us.user_id  = p_user_id
        and us.persona  = 'learner'
    )
  order by s.name;
end;
$$;

-- 5. fn_get_learner_gap_cache
--    Reads target_role, college_tier, domain directly from learner_profiles + users for this learner.
--    Single call from the client — no guesswork about which table to read from.
create or replace function fn_get_learner_gap_cache(
  p_user_id uuid
)
returns table (
  id              uuid,
  gaps            jsonb,
  strategies      jsonb,
  thread_ids_used uuid[],
  synthesised_at  timestamptz,
  expires_at      timestamptz,
  is_fresh        boolean,
  target_role     text,
  college_tier    text,
  domain          text
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_target_role  text;
  v_college_tier text;
  v_domain       text;
begin
  if auth.uid() <> p_user_id then
    raise exception 'permission denied';
  end if;

  select
    lp.target_role,
    u.college_tier::text,
    lp.domain
  into v_target_role, v_college_tier, v_domain
  from learner_profiles lp
  join users u on u.id = lp.user_id
  where lp.user_id = p_user_id;

  if v_target_role is null then
    return;
  end if;

  return query
  select
    gcc.id,
    gcc.gaps,
    gcc.strategies,
    gcc.thread_ids_used,
    gcc.synthesised_at,
    gcc.expires_at,
    (gcc.expires_at > now()) as is_fresh,
    v_target_role,
    v_college_tier,
    v_domain
  from gap_consensus_cache gcc
  where gcc.cache_key = fn_gap_cache_key(
      v_target_role,
      v_college_tier,
      v_domain
    )
    and gcc.expires_at > now()
  limit 1;
end;
$$;

-- 6. fn_get_role_gap_analysis
--    For a learner's current role (via roles.gap_cache_id), return the cached gap analysis.
create or replace function fn_get_role_gap_analysis(
  p_user_id uuid
)
returns table (
  role_id         uuid,
  role_title      text,
  gap_cache_id    uuid,
  gaps            jsonb,
  strategies      jsonb,
  thread_ids_used uuid[],
  synthesised_at  timestamptz,
  expires_at      timestamptz,
  is_fresh        boolean
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() <> p_user_id then
    raise exception 'permission denied';
  end if;

  return query
  select
    r.id            as role_id,
    r.title         as role_title,
    r.gap_cache_id,
    gcc.gaps,
    gcc.strategies,
    gcc.thread_ids_used,
    gcc.synthesised_at,
    gcc.expires_at,
    (gcc.expires_at > now()) as is_fresh
  from roles r
  join gap_consensus_cache gcc on gcc.id = r.gap_cache_id
  where r.user_id       = p_user_id
    and r.status        = 'current'
    and r.gap_cache_id  is not null
    and gcc.expires_at  > now()
    and coalesce(r.company, '') <> '(Aspiring)'
  limit 1;
end;
$$;

-- 7. trg_invalidate_gap_cache_on_publish
--    When a thread is published, the gap analysis for that (target_role, college_tier, domain) combination is stale.
--    Delete the matching cache row so the next request triggers a fresh synthesis.
create or replace function fn_trg_invalidate_gap_cache_on_publish()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'published' and old.status <> 'published' then
    -- only invalidate if this thread has the fields needed
    -- to form a meaningful cache key
    if new.target_role is not null then
      delete from gap_consensus_cache
      where cache_key = fn_gap_cache_key(
        new.target_role,
        new.college_tier::text,
        new.domain
      );
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_invalidate_gap_cache_on_publish on threads;
create trigger trg_invalidate_gap_cache_on_publish
  after update of status
  on threads
  for each row
  when (old.status is distinct from new.status)
  execute function fn_trg_invalidate_gap_cache_on_publish();

-- GRANTS

-- key function: authenticated can call (used for lookups)
grant execute on function fn_gap_cache_key(text, text, text)
  to authenticated, service_role;

-- read cache: authenticated learners
grant execute on function fn_get_gap_cache(text, text, text)
  to authenticated, service_role;

-- upsert: service_role only (Edge Function writes cache)
grant execute on function fn_upsert_gap_cache(text,text,text,jsonb,jsonb,uuid[],int)
  to service_role;

-- link role to cache: service_role only
grant execute on function fn_link_role_gap_cache(uuid, uuid)
  to service_role;

-- learner convenience function: authenticated
grant execute on function fn_get_learner_gap_cache(uuid)
  to authenticated;

-- role gap analysis: authenticated
grant execute on function fn_get_role_gap_analysis(uuid)
  to authenticated;

-- skill gap function: authenticated
grant execute on function fn_get_missing_skillsets(uuid, uuid)
  to authenticated;

-- invalidation trigger: internal only, no client grant needed
grant execute on function fn_trg_invalidate_gap_cache_on_publish()
  to service_role;

drop function if exists fn_link_role_gap_cache(uuid,uuid);
-- helper: link a role row to a gap_cache_id (used by service_role)
create or replace function fn_link_role_gap_cache(
  p_role_id uuid,
  p_gap_cache_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update roles
  set gap_cache_id = p_gap_cache_id
  where id = p_role_id;
end;
$$;

-- REVOKE old function signatures that are now replaced
drop function if exists fn_gap_cache_key(text, text);
drop function if exists fn_get_gap_cache(text, text);
drop function if exists fn_upsert_gap_cache(text,text,jsonb,jsonb,uuid[],int);

commit;