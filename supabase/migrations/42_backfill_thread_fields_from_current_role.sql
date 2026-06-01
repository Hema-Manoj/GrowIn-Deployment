-- Backfill thread metadata from the pioneer's current role and user profile.
-- This migration only sources thread.company, thread.domain, thread.target_role, and thread.target_company_type from the current role row.
-- thread.role is intentionally left untouched.

with current_roles as (
  select distinct on (r.user_id)
    r.user_id,
    nullif(trim(r.title), '') as title,
    nullif(trim(r.company), '') as company,
    nullif(trim(r.company_type), '') as company_type,
    nullif(trim(r.domain), '') as domain
  from roles r
  where r.status::text = 'current'
  order by r.user_id, r.updated_at desc nulls last, r.start_date desc nulls last
)
update threads t
set
  target_role = cr.title,
  company = cr.company,
  target_company_type = cr.company_type,
  domain = cr.domain,
  college = coalesce(nullif(trim(u.college), ''), t.college),
  college_tier = coalesce(u.college_tier, t.college_tier)
from users u
left join current_roles cr on cr.user_id = u.id
where t.pioneer_id = u.id;

select
  count(*) as threads_count,
  count(*) filter (where target_role is null) as target_role_null_count,
  count(*) filter (where company is null) as company_null_count,
  count(*) filter (where target_company_type is null) as target_company_type_null_count,
  count(*) filter (where domain is null) as domain_null_count,
  count(*) filter (where college is null) as college_null_count,
  count(*) filter (where college_tier is null) as college_tier_null_count
from threads;
