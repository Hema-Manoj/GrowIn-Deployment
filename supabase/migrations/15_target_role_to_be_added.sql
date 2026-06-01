begin;

-- add target_role + college to the payload builder
create or replace function fn_build_user_context_payload(p_user_id uuid)
returns jsonb
language sql
stable
as $$
  select jsonb_build_object(
    'user_id', u.id,
    'domain', u.domain,
    'college', u.college,
    'college_tier', u.college_tier,
    'city', u.city,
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

--update trigger columns
drop trigger if exists trg_user_profile_changed on users;
create trigger trg_user_profile_changed
after update of domain, college_tier, college, city, target_role
on users
for each row
execute function fn_trg_user_context_changed();

drop policy if exists "public can read published threads" on threads;

create policy "public can read published threads"
on threads
for select
using (
  status = 'published'
  and is_visible = true
);

drop policy if exists "public read questions" on thread_questions;
drop policy if exists "public can read questions" on thread_questions;
drop policy if exists "authenticated users can ask" on thread_questions;
drop policy if exists "users can ask questions" on thread_questions;
drop policy if exists "user can update own question" on thread_questions;
drop policy if exists "asker or pioneer can update questions" on thread_questions;

create policy "public can read questions"
on thread_questions
for select
using (true);

create policy "users can ask questions"
on thread_questions
for insert
with check (
  auth.uid() = asker_id
);

create policy "asker or pioneer can update questions"
on thread_questions
for update
using (
  auth.uid() = asker_id
  or auth.uid() = (
    select pioneer_id
    from threads
    where threads.id = thread_questions.thread_id
  )
);

drop policy if exists "service can insert notifications" on notifications;
drop policy if exists "system inserts notifications" on notifications;
drop policy if exists "service inserts notifications" on notifications;

drop policy if exists "system inserts scores only" on pioneer_scores;
drop policy if exists "service inserts scores only" on pioneer_scores;
drop policy if exists "service inserts scores" on pioneer_scores;

create policy "service inserts notifications"
on notifications
for insert
with check (
  auth.role() = 'service_role'
);

create policy "service inserts scores"
on pioneer_scores
for insert
with check (
  auth.role() = 'service_role'
);

alter table resource_recommendations
enable row level security;

drop policy if exists "public can read recommendations"
on resource_recommendations;

drop policy if exists "service manages recommendations"
on resource_recommendations;

create policy "public can read recommendations"
on resource_recommendations
for select
using (true);

create policy "service manages recommendations"
on resource_recommendations
for all
using (
  auth.role() = 'service_role'
)
with check (
  auth.role() = 'service_role'
);

grant execute on function fn_update_summary_embedding(uuid)
to service_role;

grant execute on function fn_set_thread_overview_embedding(uuid, vector)
to service_role;

grant execute on function fn_set_pioneer_info_embedding(uuid, vector)
to service_role;

grant execute on function fn_update_pioneer_info_embedding(uuid)
to service_role;

drop trigger if exists trg_user_profile_changed on users;

create trigger trg_user_profile_changed
after update of domain, college_tier, college, city, target_role
on users
for each row
execute function fn_trg_user_context_changed();

analyze threads;
analyze thread_questions;
analyze notifications;
analyze pioneer_scores;
analyze resource_recommendations;

commit;