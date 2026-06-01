begin;

create index idx_threads_visibility_published
on threads (published_at desc)
where status = 'published' and is_visible = true;

-- user context embedding
create or replace function fn_build_user_context_payload(p_user_id uuid)
returns jsonb language sql stable as $$
  select jsonb_build_object(
    'user_id', u.id,
    'domain', u.domain,
    'college_tier', u.college_tier,
    'city', u.city,
    'roles', (
      select coalesce(
        jsonb_agg(role_title order by priority desc),
        '[]'::jsonb
      )
      from (
        select r.title as role_title, 1 as priority
        from roles r
        where r.user_id = u.id
          and r.status = 'current'
        union all
        select r.title as role_title, 0 as priority
        from roles r
        where r.user_id = u.id
          and r.status = 'past'
      )
      limit 3
    ),
    'skills', (
      select coalesce(jsonb_agg(s.name), '[]'::jsonb)
      from user_skillsets us
      join skillsets s on s.id = us.skillset_id
      where us.user_id = u.id
    )
  )
  from users u
  where u.id = p_user_id;
$$;
create or replace function fn_update_user_context_embedding(p_user_id uuid)
returns void language plpgsql as $$
declare
  v_payload jsonb;
  v_text text;
  v_embedding vector(768);
begin
  select fn_build_user_context_payload(p_user_id)
  into v_payload;
  v_text := v_payload::text;
  if v_text is null then
    return;
  end if;
  update users
  set context_embedding = l2_normalize(v_embedding)
  where id = p_user_id;
end;
$$;

create or replace function fn_trg_user_context_changed()
returns trigger language plpgsql as $$
begin
  perform fn_update_user_context_embedding(
    coalesce(new.id, old.id)
  );
  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_user_skills_changed on user_skillsets;
create trigger trg_user_skills_changed
after insert or update or delete
on user_skillsets
for each row
execute function fn_trg_user_context_changed();

drop trigger if exists trg_user_roles_changed on roles;
create trigger trg_user_roles_changed
after insert or update or delete
on roles
for each row
execute function fn_trg_user_context_changed();

drop trigger if exists trg_user_profile_changed on users;
create trigger trg_user_profile_changed
after update of domain, college_tier, city
on users
for each row
execute function fn_trg_user_context_changed();

create or replace function match_threads_for_learner(
  p_learner_id uuid,
  p_limit int default 20,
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
  similarity float,
  final_score float,
  embedding_source text
)
language plpgsql stable as $$
declare
  v_context_embedding vector(768);
  v_max_score numeric;
begin
  select u.context_embedding
  into v_context_embedding
  from users u
  where u.id = p_learner_id;
  if v_context_embedding is null then
    raise exception
      'User % has no context_embedding. Run /api/embed-user first.',
      p_learner_id;
  end if;
  select max(t.thread_score)
  into v_max_score
  from threads t
  where t.status = 'published'
    and t.is_visible = true;
  v_max_score := greatest(coalesce(v_max_score, 1), 1);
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
    (1 - (t.pioneer_info_embedding <=> l2_normalize(v_context_embedding)))::float as similarity,
    ( ( 1 - (t.pioneer_info_embedding <=> l2_normalize(v_context_embedding)) ) * 0.7 +
      (
        case
          when t.thread_overview_embedding is not null
            then (1 - (t.thread_overview_embedding <=> l2_normalize(v_context_embedding)))
          else (1 - (t.summary_embedding <=> l2_normalize(v_context_embedding)))
        end
      ) * 0.3
      + (coalesce(t.freshness, 0) / 100.0) * 0.2
      + (coalesce(t.thread_score, 0) / v_max_score) * 0.2
    )::float as final_score,
    case
      when t.thread_overview_embedding is not null then 'overview'
      else 'summary_pool'
    end as embedding_source
  from threads t
  where t.status = 'published'
    and t.is_visible = true
    and (p_college_tier is null or t.college_tier::text = p_college_tier)
    and (p_domain is null or t.domain = p_domain)
    and (
      t.pioneer_info_embedding is not null
      or t.thread_overview_embedding is not null
      or t.summary_embedding is not null
    )
  order by final_score desc
  limit p_limit;
end;
$$;

-- matching for pioneers(only based on background)
create or replace function fn_match_by_background(
  p_learner_id uuid,
  p_limit int default 20,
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
  background_similarity float
)
language plpgsql stable as $$
declare
  v_context_embedding vector(768);
begin
  set local ivfflat.probes = 10;
  select u.context_embedding
  into v_context_embedding
  from users u
  where u.id = p_learner_id;
  if v_context_embedding is null then
    raise exception 'User % has no context_embedding', p_learner_id;
  end if;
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
    (1 - (t.pioneer_info_embedding <=> l2_normalize(v_context_embedding)))::float
      as background_similarity
  from threads t
  where t.status = 'published'
    and t.is_visible = true
    and t.pioneer_info_embedding is not null
    and (p_college_tier is null or t.college_tier::text = p_college_tier)
    and (p_domain is null or t.domain = p_domain)
  order by background_similarity desc
  limit p_limit;
end;
$$;

-- notifications
alter table notifications add column if not exists actor_id uuid;
alter table notifications add column if not exists reference_id uuid;
alter table notifications add column if not exists type notification_type;
alter table notifications alter column type set not null;

create index if not exists idx_notifications_actor_id on notifications(actor_id);
create index if not exists idx_notifications_reference_id on notifications(reference_id);
create index if not exists idx_notifications_user_created on notifications(user_id, created_at desc);
create index if not exists idx_notifications_user_unread on notifications (user_id, read) where read = false;
create index if not exists idx_notifications_type on notifications (type);
create index if not exists idx_notifications_reference_id on notifications (reference_id);

create or replace function fn_notify_on_reaction()
returns trigger language plpgsql as $$
declare
  v_thread_owner uuid;
begin
  select pioneer_id
  into v_thread_owner
  from threads
  where id = new.thread_id;
  if v_thread_owner is not null and v_thread_owner <> new.user_id then
    insert into notifications (
      user_id,
      actor_id,
      type,
      reference_id,
      payload
    )
    values (
      v_thread_owner,
      new.user_id,
      'reaction_received',
      new.thread_id,
      jsonb_build_object(
        'thread_id', new.thread_id
      )
    );
  end if;
  return new;
end;
$$;
drop trigger if exists trg_notify_on_reaction on reactions;
create trigger trg_notify_on_reaction
after insert on reactions
for each row
execute function fn_notify_on_reaction();

create or replace function fn_notify_on_bookmark()
returns trigger language plpgsql as $$
declare
  v_thread_owner uuid;
begin
  select pioneer_id
  into v_thread_owner
  from threads
  where id = new.thread_id;
  if v_thread_owner is not null and v_thread_owner <> new.user_id then
    insert into notifications (
      user_id,
      actor_id,
      type,
      reference_id,
      payload
    )
    values (
      v_thread_owner,
      new.user_id,
      'bookmark_added',
      new.thread_id,
      jsonb_build_object(
        'thread_id', new.thread_id
      )
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_notify_on_bookmark on bookmarks;
create trigger trg_notify_on_bookmark
after insert on bookmarks
for each row
execute function fn_notify_on_bookmark();
create or replace function fn_notify_on_follow()
returns trigger language plpgsql as $$
begin
  insert into notifications (
    user_id,
    actor_id,
    type,
    reference_id,
    payload
  )
  values (
    new.pioneer_id,
    new.follower_id,
    'followed_you',
    new.pioneer_id,
    jsonb_build_object(
      'follower_id', new.follower_id
    )
  );
  return new;
end;
$$;
drop trigger if exists trg_notify_on_follow on follows;
create trigger trg_notify_on_follow
after insert on follows
for each row
execute function fn_notify_on_follow();

create or replace function fn_notify_on_answer()
returns trigger language plpgsql as $$
declare
  v_thread_owner uuid;
begin
  if new.pioneer_answer is not null and old.pioneer_answer is null then
    select pioneer_id
    into v_thread_owner
    from threads
    where id = new.thread_id;
    if v_thread_owner is not null then
      insert into notifications (
        user_id,
        actor_id,
        type,
        reference_id,
        payload
      )
      values (
        v_thread_owner,
        new.user_id,
        'pioneer_answered',
        new.thread_id,
        jsonb_build_object(
          'question_id', new.id,
          'thread_id', new.thread_id
        )
      );
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_notify_on_answer on thread_questions;
create trigger trg_notify_on_answer
after update of pioneer_answer on thread_questions
for each row
execute function fn_notify_on_answer();

create or replace function fn_mark_notifications_read(p_user_id uuid)
returns void language plpgsql as $$
begin
  update notifications
  set read = true
  where user_id = p_user_id
    and read = false;
end;
$$;

-- RLS
alter table threads enable row level security;
alter table thread_skillsets enable row level security;
alter table thread_sections enable row level security;
alter table thread_questions enable row level security;
alter table reactions enable row level security;
alter table bookmarks enable row level security;
alter table follows enable row level security;
alter table notifications enable row level security;
alter table users enable row level security;

create policy "public can read published threads"
on threads
for select
using (status = 'published' and is_visible = true);

create policy "pioneer can insert threads"
on threads
for insert
with check (auth.uid() = pioneer_id);

create policy "pioneer can update own threads"
on threads
for update
using (auth.uid() = pioneer_id);

create policy "public read sections"
on thread_sections
for select
using (true);

create policy "owner insert sections"
on thread_sections
for insert
with check (
  exists (
    select 1 from threads t
    where t.id = thread_sections.thread_id
    and t.pioneer_id = auth.uid()
  )
);

create policy "owner update sections"
on thread_sections
for update
using (
  exists (
    select 1 from threads t
    where t.id = thread_sections.thread_id
    and t.pioneer_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from threads t
    where t.id = thread_sections.thread_id
    and t.pioneer_id = auth.uid()
  )
);

create policy "owner delete sections"
on thread_sections
for delete
using (
  exists (
    select 1 from threads t
    where t.id = thread_sections.thread_id
    and t.pioneer_id = auth.uid()
  )
);

create policy "public read questions"
on thread_questions
for select
using (true);

create policy "authenticated users can ask"
on thread_questions
for insert
with check (auth.uid() = asker_id);

create policy "user can update own question"
on thread_questions
for update
using (auth.uid() = asker_id);

create policy "read reactions"
on reactions
for select
using (true);

create policy "insert own reaction"
on reactions
for insert
with check (auth.uid() = user_id);

create policy "delete own reaction"
on reactions
for delete
using (auth.uid() = user_id);

create policy "read follows"
on follows
for select
using (true);

create policy "follow others"
on follows
for insert
with check (auth.uid() = follower_id);

create policy "unfollow own"
on follows
for delete
using (auth.uid() = follower_id);

create policy "user can read own notifications"
on notifications
for select
using (auth.uid() = user_id);

create policy "service can insert notifications"
on notifications
for insert
with check (auth.role() = 'service_role');

create policy "public read profiles"
on users
for select
using (true);

create policy "user updates own profile"
on users
for update
using (auth.uid() = id);

create policy "user can update own notifications"
on notifications
for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "public read skillsets"
on thread_skillsets
for select
using (true);

create policy "pioneer owns skillsets"
on thread_skillsets
for all
using (
  exists (
    select 1 from threads t
    where t.id = thread_skillsets.thread_id
    and t.pioneer_id = auth.uid()
  )
);

create policy "users can read own context embedding"
on users
for select
using (auth.uid() = id);

-- grants
grant execute on function match_threads_for_learner(uuid, int, text, text)
to authenticated;

grant execute on function fn_match_by_background(uuid, int, text, text)
to authenticated;

grant execute on function fn_mark_notifications_read(uuid)
to authenticated;

grant execute on function fn_set_user_context_embedding(uuid, vector)
to service_role;

commit;