-- Backfill null/blank thread metadata from the pioneer's current role and user profile.
-- No deletes are performed. Only rows with missing fields are updated.
-- "Normalize all thread metadata from canonical profile tables"
-- 1) Preview what will be filled (dry run)
select
  t.id as thread_id,
  t.pioneer_id,
  t.target_role as old_target_role,
  coalesce(nullif(trim(u.target_role), ''), role_source.title) as source_target_role,
  t.company as old_company,
  role_source.company as source_company,
  t.target_company_type as old_target_company_type,
  role_source.company_type as source_target_company_type,
  t.role as old_role,
  null as new_role,
  t.domain as old_domain,
  coalesce(nullif(trim(u.domain), ''), role_source.domain) as source_domain,
  t.college as old_college,
  nullif(trim(u.college), '') as source_college,
  t.college_tier as old_college_tier,
  u.college_tier as source_college_tier
from threads t
join users u on u.id = t.pioneer_id
left join lateral (
  select
    nullif(trim(r.title), '') as title,
    nullif(trim(r.company), '') as company,
    nullif(trim(r.company_type), '') as company_type,
    nullif(trim(r.domain), '') as domain
  from roles r
  where r.user_id = t.pioneer_id
  order by case when r.status::text = 'current' then 0 else 1 end,
           r.updated_at desc nulls last,
           r.start_date desc nulls last
  limit 1
) role_source on true
order by t.created_at desc;

-- 2) Apply backfill
update threads t
set
  target_role  = coalesce(
    nullif(trim(u.target_role), ''),
    (
      select nullif(trim(r.title), '')
      from roles r
      where r.user_id = t.pioneer_id
      order by case when r.status::text = 'current' then 0 else 1 end,
               r.updated_at desc nulls last,
               r.start_date desc nulls last
      limit 1
    ),
    nullif(trim(t.target_role), '')
  ),
  company      = coalesce(
    (
      select nullif(trim(r.company), '')
      from roles r
      where r.user_id = t.pioneer_id
      order by case when r.status::text = 'current' then 0 else 1 end,
               r.updated_at desc nulls last,
               r.start_date desc nulls last
      limit 1
    ),
    nullif(trim(t.company), '')
  ),
  target_company_type = coalesce(
    (
      select nullif(trim(r.company_type), '')
      from roles r
      where r.user_id = t.pioneer_id
      order by case when r.status::text = 'current' then 0 else 1 end,
               r.updated_at desc nulls last,
               r.start_date desc nulls last
      limit 1
    ),
    nullif(trim(t.target_company_type), '')
  ),
  role         = null,
  domain       = coalesce(
    nullif(trim(u.domain), ''),
    (
      select nullif(trim(r.domain), '')
      from roles r
      where r.user_id = t.pioneer_id
      order by case when r.status::text = 'current' then 0 else 1 end,
               r.updated_at desc nulls last,
               r.start_date desc nulls last
      limit 1
    ),
    nullif(trim(t.domain), '')
  ),
  college      = coalesce(nullif(trim(u.college), ''), nullif(trim(t.college), '')),
  college_tier = coalesce(u.college_tier, t.college_tier)
from users u
where t.pioneer_id = u.id
;

-- 3) Check how many still incomplete
select count(*) as incomplete_threads
from threads t
where
  coalesce(nullif(trim(t.target_role), ''), '') = ''
  or coalesce(nullif(trim(t.company), ''), '') = ''
  or coalesce(nullif(trim(t.target_company_type), ''), '') = ''
  or coalesce(nullif(trim(t.domain), ''), '') = ''
  or coalesce(nullif(trim(t.college), ''), '') = ''
  or t.college_tier is null;