begin;

drop function if exists fn_build_user_context_payload(uuid);
drop function if exists fn_build_user_goal_payload(uuid);
drop function if exists fn_users_pending_context(int);
drop function if exists fn_users_pending_goal(int);

-- USER CONTEXT PAYLOAD
--   college, college_tier, city → users
--   domain                      → learner_profiles
--   roles + role_skillsets      → roles (excl. Aspiring) + role_skillsets
--   skills                      → user_skillsets WHERE persona='learner'
create or replace function fn_build_user_context_payload(p_user_id uuid)
returns text
language plpgsql stable
security definer
set search_path = public
as $$
declare
  v_user    record;
  v_lp      record;
  v_roles   jsonb;
  v_skills  text;
  v_payload text;
begin
  select id, college, college_tier::text, city
  into v_user
  from users
  where id = p_user_id;

  if not found then return null; end if;

  -- domain
  select domain
  into v_lp
  from learner_profiles
  where user_id = p_user_id;

  -- top 3 roles: company!=(Aspiring)
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'title',           r.title,
        'seniority',       coalesce(r.seniority, 'unknown'),
        'company_type',    coalesce(r.company_type, 'a company'),
        'employment_type', r.employment_type::text,
        'status',          r.status::text,
        'skills', (
          select coalesce(jsonb_agg(s.name), '[]'::jsonb)
          from role_skillsets rs
          join skillsets s on s.id = rs.skillset_id
          where rs.role_id = r.id
        )
      )
      order by
        case when r.status = 'current' then 0 else 1 end,
        r.start_date desc
    ),
    '[]'::jsonb
  )
  into v_roles
  from (
    select * from roles
    where user_id = p_user_id
      and coalesce(company, '') <> '(Aspiring)'
    order by
      case when status = 'current' then 0 else 1 end,
      start_date desc
    limit 3
  ) r;

  -- learner skills only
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
    (
      select coalesce(
        string_agg(
          format(
            '- %s %s at %s (%s)%s',
            coalesce(r->>'seniority', ''),
            r->>'title',
            coalesce(r->>'company_type', 'a company'),
            r->>'employment_type',
            case when r->>'status' = 'current' then ' [current]' else '' end
          ),
          E'\n'
        ),
        'no roles listed'
      )
      from jsonb_array_elements(v_roles) as r
    ),
    v_skills
  );

  return v_payload;
end;
$$;

-- USER GOAL PAYLOAD
-- target_role, domain → learner_profiles
create or replace function fn_build_user_goal_payload(p_user_id uuid)
returns text
language plpgsql stable
security definer
set search_path = public
as $$
declare
  v_lp record;
begin
  select target_role, domain
  into v_lp
  from learner_profiles
  where user_id = p_user_id;

  if not found then return null; end if;
  if v_lp.target_role is null then return null; end if;

  return format(
    'Career goal: become a %s in %s',
    v_lp.target_role,
    coalesce(v_lp.domain, 'an unspecified domain')
  );
end;
$$;

-- PIONEER IDENTITY PAYLOAD(publish time snapshot)
--   domain           → pioneer_profiles
--   college, city    → users
--   thread fields    → threads
--   top 5 skills     → thread_skillsets
--   past roles       → roles (excl. Aspiring, top 3)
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

  -- domain from pioneer_profiles
  select domain
  into v_pp
  from pioneer_profiles
  where user_id = v_thread.pioneer_id;

  -- top 5 thread skillsets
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

  -- pioneer's top 3 past real roles (exclude aspiring)
  select coalesce(
    string_agg(
      format(
        '- %s %s at %s',
        coalesce(r.seniority, ''),
        r.title,
        coalesce(r.company_type, 'a company')
      ),
      E'\n'
      order by r.start_date desc
    ),
    'no prior roles listed'
  )
  into v_roles
  from (
    select title, seniority, company_type, start_date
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

-- SECTIONS CONTENT PAYLOAD
-- Concatenates all sections with type prefix + thread skillsets
create or replace function fn_build_sections_payload(p_thread_id uuid)
returns text
language plpgsql stable
security definer
set search_path = public
as $$
declare
  v_thread   record;
  v_sections text;
  v_skills   text;
  v_payload  text;
begin
  select t.title, t.target_role, t.domain
  into v_thread
  from threads t
  where t.id = p_thread_id;

  if not found then return null; end if;

  select coalesce(
    string_agg(
      format('[%s] %s', ts.section_type, ts.content),
      E'\n\n'
      order by ts.order_index
    ),
    ''
  )
  into v_sections
  from thread_sections ts
  where ts.thread_id = p_thread_id
    and ts.content is not null;

  select coalesce(
    string_agg(s.name, ', ' order by s.name),
    'none listed'
  )
  into v_skills
  from thread_skillsets ts
  join skillsets s on s.id = ts.skillset_id
  where ts.thread_id = p_thread_id;

  v_payload := format(
    'Thread about becoming %s in %s:

%s

Skills covered: %s',
    coalesce(v_thread.target_role, 'an unspecified role'),
    coalesce(v_thread.domain,      'an unspecified domain'),
    v_sections,
    v_skills
  );

  return v_payload;
end;
$$;

-- QA CONTENT PAYLOAD
-- Pioneer-answered Q&A pairs as natural language
create or replace function fn_build_qa_payload(p_thread_id uuid)
returns text
language plpgsql stable
security definer
set search_path = public
as $$
declare
  v_thread  record;
  v_qa      text;
  v_payload text;
begin
  select t.target_role, t.domain, t.role as company_type
  into v_thread
  from threads t
  where t.id = p_thread_id;

  if not found then return null; end if;

  select coalesce(
    string_agg(
      format('Q: %s%sA: %s', tq.question, E'\n', tq.pioneer_answer),
      E'\n\n'
      order by tq.pioneer_answered_at
    ),
    ''
  )
  into v_qa
  from thread_questions tq
  where tq.thread_id    = p_thread_id
    and tq.pioneer_answer is not null;

  if v_qa = '' then return null; end if;

  v_payload := format(
    'Questions answered by a %s in %s (%s):

%s',
    coalesce(v_thread.target_role,   'a pioneer'),
    coalesce(v_thread.domain,        'their domain'),
    coalesce(v_thread.company_type,  'a company'),
    v_qa
  );

  return v_payload;
end;
$$;

-- SETTER FUNCTIONS — service_role only
create or replace function fn_set_user_context_embedding(
  p_user_id   uuid,
  p_embedding vector(768)
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update users
  set
    context_embedding       = l2_normalize(p_embedding),
    context_embedding_stale = false
  where id = p_user_id;
end;
$$;

create or replace function fn_set_user_goal_embedding(
  p_user_id   uuid,
  p_embedding vector(768)
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update users
  set
    goal_embedding       = l2_normalize(p_embedding),
    goal_embedding_stale = false
  where id = p_user_id;
end;
$$;

create or replace function fn_set_pioneer_identity_embedding(
  p_thread_id uuid,
  p_embedding vector(768)
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update threads
  set
    pioneer_identity_embedding = l2_normalize(p_embedding),
    identity_stale             = false
  where id = p_thread_id
    and pioneer_identity_embedding is null;
end;
$$;

--- not used for keeping it in case of exceptions
create or replace function fn_reset_pioneer_identity_embedding(
  p_thread_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update threads
  set
    pioneer_identity_embedding = null,
    identity_stale             = true
  where id = p_thread_id;
end;
$$;

-- IN-DB POOL FUNCTIONS
create or replace function fn_update_sections_pool(p_thread_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_result vector(768);
begin
  select avg(embedding)
  into v_result
  from thread_sections
  where thread_id = p_thread_id
    and embedding is not null;

  update threads
  set sections_embedding =
    case when v_result is not null
      then l2_normalize(v_result)
      else null
    end
  where id = p_thread_id;
end;
$$;

create or replace function fn_update_qa_pool(p_thread_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_result vector(768);
begin
  select avg(answer_embedding)
  into v_result
  from thread_questions
  where thread_id      = p_thread_id
    and pioneer_answer   is not null
    and answer_embedding is not null;

  update threads
  set qa_embedding =
    case when v_result is not null
      then l2_normalize(v_result)
      else null
    end
  where id = p_thread_id;
end;
$$;

-- QUEUE FUNCTIONS — polled by Edge Functions

-- context queue: learners with stale context embedding, joins learner_profiles for domain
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
    lp.domain
  from users u
  left join learner_profiles lp on lp.user_id = u.id
  where u.context_embedding_stale = true
    and u.role = 'learner'
  order by u.updated_at desc
  limit p_limit;
$$;

-- goal queue: learners with stale goal embedding, reads target_role + domain from learner_profiles
create or replace function fn_users_pending_goal(p_limit int default 50)
returns table (
  user_id     uuid,
  target_role text,
  domain      text
)
language sql stable
security definer
set search_path = public
as $$
  select
    u.id,
    lp.target_role,
    lp.domain
  from users u
  join learner_profiles lp on lp.user_id = u.id
  where u.goal_embedding_stale = true
    and lp.target_role is not null
  order by u.updated_at desc
  limit p_limit;
$$;

-- identity queue: published threads with stale identity embedding
create or replace function fn_threads_pending_identity(p_limit int default 50)
returns table (
  thread_id    uuid,
  pioneer_id   uuid,
  title        text,
  target_role  text,
  domain       text,
  college_tier college_tier_enum
)
language sql stable
security definer
set search_path = public
as $$
  select id, pioneer_id, title, target_role, domain, college_tier
  from threads
  where status        = 'published'
    and identity_stale = true
  order by published_at desc
  limit p_limit;
$$;

-- section embed queue: published thread sections with null embedding
create or replace function fn_sections_pending_embed(p_limit int default 100)
returns table (
  section_id   uuid,
  thread_id    uuid,
  section_type text,
  content      text
)
language sql stable
security definer
set search_path = public
as $$
  select ts.id, ts.thread_id, ts.section_type::text, ts.content
  from thread_sections ts
  join threads t on t.id = ts.thread_id
  where ts.embedding   is null
    and ts.content     is not null
    and t.status       = 'published'
  order by t.published_at desc
  limit p_limit;
$$;

-- answer embed queue: answered questions with null answer_embedding
create or replace function fn_answers_pending_embed(p_limit int default 100)
returns table (
  question_id    uuid,
  thread_id      uuid,
  question_text  text,
  pioneer_answer text,
  domain         text,
  target_role    text
)
language sql stable
security definer
set search_path = public
as $$
  select
    tq.id,
    tq.thread_id,
    tq.question,
    tq.pioneer_answer,
    t.domain,
    t.target_role
  from thread_questions tq
  join threads t on t.id = tq.thread_id
  where tq.pioneer_answer   is not null
    and tq.answer_embedding is null
  order by tq.pioneer_answered_at desc
  limit p_limit;
$$;

-- GRANTS
grant execute on function fn_build_user_context_payload(uuid)            to service_role, authenticated;
grant execute on function fn_build_user_goal_payload(uuid)               to service_role, authenticated;
grant execute on function fn_build_pioneer_identity_payload(uuid)        to service_role;
grant execute on function fn_build_sections_payload(uuid)                to service_role;
grant execute on function fn_build_qa_payload(uuid)                      to service_role;
grant execute on function fn_set_user_context_embedding(uuid, vector)    to service_role;
grant execute on function fn_set_user_goal_embedding(uuid, vector)       to service_role;
grant execute on function fn_set_pioneer_identity_embedding(uuid, vector) to service_role;
grant execute on function fn_reset_pioneer_identity_embedding(uuid)      to service_role;
grant execute on function fn_update_sections_pool(uuid)                  to service_role;
grant execute on function fn_update_qa_pool(uuid)                        to service_role;
grant execute on function fn_users_pending_context(int)                  to service_role;
grant execute on function fn_users_pending_goal(int)                     to service_role;
grant execute on function fn_threads_pending_identity(int)               to service_role;
grant execute on function fn_sections_pending_embed(int)                 to service_role;
grant execute on function fn_answers_pending_embed(int)                  to service_role;

commit;