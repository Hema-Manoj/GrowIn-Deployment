--1.
begin;
create or replace function fn_build_user_context_payload(p_user_id uuid)
returns jsonb
language sql
stable
as $$
  select jsonb_build_object(
    'domain', u.domain,
    'college', u.college,
    'college_tier', u.college_tier,
    'city', u.city,
    'domain',u.domain,
    'target_role', u.target_role,
    'roles', (
      select coalesce(
        jsonb_agg(role_title order by priority desc),
        '[]'::jsonb
      )
      from (
        select
          r.title as role_title,
          1 as priority
        from roles r
        where
          r.user_id = u.id
          and r.status = 'current'
        union all
        select
          r.title as role_title,
          0 as priority
        from roles r
        where
          r.user_id = u.id
          and r.status = 'past'
      ) 
      limit 3
    ),
    'skills', (
      select coalesce(
        jsonb_agg(s.name),
        '[]'::jsonb
      )
      from user_skillsets us
      join skillsets s
        on s.id = us.skillset_id
      where us.user_id = u.id
    )
  )
  from users u
  where u.id = p_user_id;
$$;
commit;