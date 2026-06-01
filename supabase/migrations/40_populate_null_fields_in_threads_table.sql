-- Backfill null/blank thread metadata from the pioneer's current role and user profile.
-- No deletes are performed. Only rows with missing fields are updated.

-- 1) Preview what will be filled (dry run)
select
  t.id as thread_id,
  t.pioneer_id,
  t.target_role as old_target_role,
  coalesce(
    nullif(trim(t.target_role), ''),
    (
      select nullif(trim(r.title), '')
      from roles r
      where r.user_id = t.pioneer_id
        and r.status::text = 'current'
      order by r.updated_at desc nulls last, r.start_date desc nulls last
      limit 1
    )
  ) as new_target_role,
  t.company as old_company,
  coalesce(
    nullif(trim(t.company), ''),
    (
      select nullif(trim(r.company), '')
      from roles r
      where r.user_id = t.pioneer_id
        and r.status::text = 'current'
      order by r.updated_at desc nulls last, r.start_date desc nulls last
      limit 1
    )
  ) as new_company,
  t.target_company_type as old_target_company_type,
  coalesce(
    nullif(trim(t.target_company_type), ''),
    (
      select nullif(trim(r.company_type), '')
      from roles r
      where r.user_id = t.pioneer_id
        and r.status::text = 'current'
      order by r.updated_at desc nulls last, r.start_date desc nulls last
      limit 1
    )
  ) as new_target_company_type,
  t.role as old_role_company_type,
  coalesce(
    nullif(trim(t.role), ''),
    (
      select nullif(trim(r.title), '')
      from roles r
      where r.user_id = t.pioneer_id
        and r.status::text = 'current'
      order by r.updated_at desc nulls last, r.start_date desc nulls last
      limit 1
    )
  ) as new_role_title,
  t.domain as old_domain,
  coalesce(
    nullif(trim(t.domain), ''),
    (
      select nullif(trim(r.domain), '')
      from roles r
      where r.user_id = t.pioneer_id
        and r.status::text = 'current'
      order by r.updated_at desc nulls last, r.start_date desc nulls last
      limit 1
    )
  ) as new_domain,
  t.college as old_college,
  coalesce(nullif(trim(t.college), ''), nullif(trim(u.college), '')) as new_college,
  t.college_tier as old_college_tier,
  coalesce(t.college_tier, u.college_tier) as new_college_tier
from threads t
join users u on u.id = t.pioneer_id
where
  coalesce(nullif(trim(t.target_role), ''), '') = ''
  or coalesce(nullif(trim(t.company), ''), '') = ''
  or coalesce(nullif(trim(t.target_company_type), ''), '') = ''
  or coalesce(nullif(trim(t.role), ''), '') = ''
  or coalesce(nullif(trim(t.domain), ''), '') = ''
  or coalesce(nullif(trim(t.college), ''), '') = ''
  or t.college_tier is null
order by t.created_at desc;

-- 2) Apply backfill
update threads t
set
  target_role  = coalesce(
    (
      select nullif(trim(r.title), '')
      from roles r
      where r.user_id = t.pioneer_id
        and r.status::text = 'current'
      order by r.updated_at desc nulls last, r.start_date desc nulls last
      limit 1
    ),
    nullif(trim(t.target_role), '')
  ),
  company      = coalesce(
    (
      select nullif(trim(r.company), '')
      from roles r
      where r.user_id = t.pioneer_id
        and r.status::text = 'current'
      order by r.updated_at desc nulls last, r.start_date desc nulls last
      limit 1
    ),
    nullif(trim(t.company), '')
  ),
  target_company_type = coalesce(
    (
      select nullif(trim(r.company_type), '')
      from roles r
      where r.user_id = t.pioneer_id
        and r.status::text = 'current'
      order by r.updated_at desc nulls last, r.start_date desc nulls last
      limit 1
    ),
    nullif(trim(t.target_company_type), '')
  ),
  role         = coalesce(
    (
      select nullif(trim(r.title), '')
      from roles r
      where r.user_id = t.pioneer_id
        and r.status::text = 'current'
      order by r.updated_at desc nulls last, r.start_date desc nulls last
      limit 1
    ),
    nullif(trim(t.role), '')
  ),
  domain       = coalesce(
    (
      select nullif(trim(r.domain), '')
      from roles r
      where r.user_id = t.pioneer_id
        and r.status::text = 'current'
      order by r.updated_at desc nulls last, r.start_date desc nulls last
      limit 1
    ),
    nullif(trim(t.domain), '')
  ),
  college      = coalesce(nullif(trim(u.college), ''), nullif(trim(t.college), '')),
  college_tier = coalesce(u.college_tier, t.college_tier)
from users u
where t.pioneer_id = u.id
  and (
    (
      select nullif(trim(r.title), '')
      from roles r
      where r.user_id = t.pioneer_id
        and r.status::text = 'current'
      order by r.updated_at desc nulls last, r.start_date desc nulls last
      limit 1
    ) is distinct from nullif(trim(t.target_role), '')
    or (
      select nullif(trim(r.company), '')
      from roles r
      where r.user_id = t.pioneer_id
        and r.status::text = 'current'
      order by r.updated_at desc nulls last, r.start_date desc nulls last
      limit 1
    ) is distinct from nullif(trim(t.company), '')
    or (
      select nullif(trim(r.company_type), '')
      from roles r
      where r.user_id = t.pioneer_id
        and r.status::text = 'current'
      order by r.updated_at desc nulls last, r.start_date desc nulls last
      limit 1
    ) is distinct from nullif(trim(t.target_company_type), '')
    or (
      select nullif(trim(r.title), '')
      from roles r
      where r.user_id = t.pioneer_id
        and r.status::text = 'current'
      order by r.updated_at desc nulls last, r.start_date desc nulls last
      limit 1
    ) is distinct from nullif(trim(t.role), '')
    or (
      select nullif(trim(r.domain), '')
      from roles r
      where r.user_id = t.pioneer_id
        and r.status::text = 'current'
      order by r.updated_at desc nulls last, r.start_date desc nulls last
      limit 1
    ) is distinct from nullif(trim(t.domain), '')
    or coalesce(nullif(trim(u.college), ''), nullif(trim(t.college), '')) is distinct from nullif(trim(t.college), '')
    or coalesce(u.college_tier, t.college_tier) is distinct from t.college_tier
  );

-- 3) Check how many still incomplete
select count(*) as incomplete_threads
from threads t
where
  coalesce(nullif(trim(t.target_role), ''), '') = ''
  or coalesce(nullif(trim(t.company), ''), '') = ''
  or coalesce(nullif(trim(t.target_company_type), ''), '') = ''
  or coalesce(nullif(trim(t.role), ''), '') = ''
  or coalesce(nullif(trim(t.domain), ''), '') = ''
  or coalesce(nullif(trim(t.college), ''), '') = ''
  or t.college_tier is null;