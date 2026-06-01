begin;

-- Fix payload builders to use columns that actually exist on roles.
-- The old migration referenced roles.seniority, which is not present in the schema.

create or replace function fn_build_user_context_payload(p_user_id uuid)
returns text
language plpgsql stable
security definer
set search_path = public
as $$
declare
  v_user    record;
  v_lp      record;
  v_roles   text;
  v_skills  text;
  v_payload text;
begin
  select id, college, college_tier::text, city
  into v_user
  from users
  where id = p_user_id;

  if not found then return null; end if;

  select domain
  into v_lp
  from learner_profiles
  where user_id = p_user_id;

  select coalesce(
    string_agg(
      format(
        '- %s at %s (%s)%s%s',
        coalesce(r.title, 'unknown role'),
        coalesce(r.company_type, 'a company'),
        coalesce(r.employment_type::text, 'unknown employment'),
        case when r.status = 'current' then ' [current]' else '' end,
        case
          when coalesce(r.description, '') <> ''
          then ' - ' || r.description
          else ''
        end
      ),
      E'\n'
      order by case when r.status = 'current' then 0 else 1 end, r.start_date desc
    ),
    'no roles listed'
  )
  into v_roles
  from (
    select
      id,
      title,
      company_type,
      employment_type,
      status,
      description,
      start_date
    from roles
    where user_id = p_user_id
      and coalesce(company, '') <> '(Aspiring)'
    order by
      case when status = 'current' then 0 else 1 end,
      start_date desc
    limit 3
  ) r;

  select coalesce(
    string_agg(s.name, ', ' order by s.name),
    'none listed'
  )
  into v_skills
  from user_skillsets us
  join skillsets s on s.id = us.skillset_id
  where us.user_id = p_user_id
    and us.persona = 'learner';

  v_payload := format(
    'Learner background:
College: %s (%s), %s
Domain: %s

Roles (most recent first):
%s

Current skills: %s',
    coalesce(v_user.college, 'unknown college'),
    coalesce(v_user.college_tier, 'unknown tier'),
    coalesce(v_user.city, 'unknown city'),
    coalesce(v_lp.domain, 'unspecified domain'),
    v_roles,
    v_skills
  );

  return v_payload;
end;
$$;

create or replace function fn_build_pioneer_identity_payload(p_thread_id uuid)
returns text
language plpgsql stable
security definer
set search_path = public
as $$
declare
  v_thread  record;
  v_pioneer record;
  v_pp      record;
  v_skills  text;
  v_roles   text;
  v_payload text;
begin
  select
    t.id,
    t.target_role,
    t.company         as target_company,
    t.role            as target_company_type,
    t.timeline_months,
    t.domain,
    t.college_tier::text as college_tier,
    t.pioneer_id
  into v_thread
  from threads t
  where t.id = p_thread_id;

  if not found then return null; end if;

  select u.college, u.college_tier::text as college_tier, u.city
  into v_pioneer
  from users u
  where u.id = v_thread.pioneer_id;

  select domain
  into v_pp
  from pioneer_profiles
  where user_id = v_thread.pioneer_id;

  select coalesce(
    string_agg(s.name, ', ' order by s.name),
    'none listed'
  )
  into v_skills
  from (
    select sk.name
    from thread_skillsets ts
    join skillsets sk on sk.id = ts.skillset_id
    where ts.thread_id = p_thread_id
    limit 5
  ) s;

  select coalesce(
    string_agg(
      format(
        '- %s at %s%s',
        coalesce(r.title, 'unknown role'),
        coalesce(r.company_type, 'a company'),
        case
          when coalesce(r.description, '') <> ''
          then ' - ' || r.description
          else ''
        end
      ),
      E'\n'
      order by r.start_date desc
    ),
    'no prior roles listed'
  )
  into v_roles
  from (
    select title, company_type, description, start_date
    from roles
    where user_id = v_thread.pioneer_id
      and status  = 'past'
      and coalesce(company, '') <> '(Aspiring)'
    order by start_date desc
    limit 3
  ) r;

  v_payload := format(
    'Pioneer profile for a thread on becoming %s at %s in %s:
College: %s (%s), %s
Domain: %s
Timeline: %s months to achieve goal

Past roles:
%s

Skills covered in this thread: %s',
    coalesce(v_thread.target_role,       'an unspecified role'),
    coalesce(v_thread.target_company,    'a company'),
    coalesce(v_thread.domain,            'an unspecified domain'),
    coalesce(v_pioneer.college,          'unknown college'),
    coalesce(v_pioneer.college_tier,     'unknown tier'),
    coalesce(v_pioneer.city,             'unknown city'),
    coalesce(v_pp.domain,                'unspecified domain'),
    coalesce(v_thread.timeline_months::text, 'unknown'),
    v_roles,
    v_skills
  );

  return v_payload;
end;
$$;

commit;
