-- Notification System - Complete Implementation
-- Adds missing notification types and ensures proper storage of thread_id

begin;

-- 1. Update enum with new notification types
-- First, create a new enum type with all required values
create type notification_type_new as enum (
  'follow',
  'thread_like',
  'thread_bookmark',
  'thread_comment',
  'comment_reply',
  'thread_published',
  -- Keep legacy types for backward compatibility
  'new_follower',
  'new_question',
  'question_answered',
  'reaction',
  'bookmark',
  'score_milestone'
);

-- Alter the notifications table to use the new enum
alter table notifications
alter column type type notification_type_new using type::text::notification_type_new;

-- Drop the old enum
drop type notification_type;

-- Rename the new enum to the original name
alter type notification_type_new rename to notification_type;

-- 2. Ensure thread_id is properly stored via reference_id
-- (reference_id column already added in migration 11, but we'll document it here)

-- 3. Add indexes if not present
create index if not exists idx_notifications_user_id on notifications(user_id);
create index if not exists idx_notifications_created_at on notifications(created_at desc);
create index if not exists idx_notifications_is_read on notifications(is_read) where is_read = false;
create index if not exists idx_notifications_user_created_at on notifications(user_id, created_at desc);
create index if not exists idx_notifications_user_unread on notifications(user_id, is_read) where is_read = false;
create index if not exists idx_notifications_type on notifications(type);

-- 4. Helper function to get unread count for a user
create or replace function fn_get_unread_count(p_user_id uuid)
returns int language sql stable as $$
  select count(*)::int
  from notifications
  where user_id = p_user_id
    and is_read = false;
$$;

-- 5. Create notification triggers for new types

-- Trigger for THREAD_LIKE (when someone likes a pioneer's thread)
create or replace function fn_notify_on_thread_like()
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
      'thread_like'::notification_type,
      new.thread_id,
      jsonb_build_object('thread_id', new.thread_id, 'reaction_type', new.type)
    );
  end if;
  return new;
end;
$$;

-- Drop old trigger and create new one
drop trigger if exists trg_notify_on_reaction on reactions;
create trigger trg_notify_on_thread_like
after insert on reactions
for each row
when (new.type = 'like')
execute function fn_notify_on_thread_like();

-- Trigger for THREAD_BOOKMARK
create or replace function fn_notify_on_thread_bookmark()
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
      'thread_bookmark'::notification_type,
      new.thread_id,
      jsonb_build_object('thread_id', new.thread_id)
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_notify_on_bookmark on bookmarks;
create trigger trg_notify_on_thread_bookmark
after insert on bookmarks
for each row
execute function fn_notify_on_thread_bookmark();

-- Trigger for FOLLOW
create or replace function fn_notify_on_follow_new()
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
    'follow'::notification_type,
    new.pioneer_id,
    jsonb_build_object('follower_id', new.follower_id)
  );
  return new;
end;
$$;

drop trigger if exists trg_notify_on_follow on follows;
create trigger trg_notify_on_follow
after insert on follows
for each row
execute function fn_notify_on_follow_new();

-- Trigger for THREAD_PUBLISHED (notify all followers)
create or replace function fn_notify_followers_on_thread_publish()
returns trigger language plpgsql as $$
declare
  v_follower_record record;
begin
  if new.status = 'published' and old.status <> 'published' then
    for v_follower_record in
      select follower_id
      from follows
      where pioneer_id = new.pioneer_id
    loop
      insert into notifications (
        user_id,
        actor_id,
        type,
        reference_id,
        payload
      )
      values (
        v_follower_record.follower_id,
        new.pioneer_id,
        'thread_published'::notification_type,
        new.id,
        jsonb_build_object('thread_id', new.id, 'thread_title', new.title)
      );
    end loop;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_notify_followers_thread_published on threads;
create trigger trg_notify_followers_thread_published
after update on threads
for each row
execute function fn_notify_followers_on_thread_publish();

-- Trigger for THREAD_COMMENT (notify when someone comments on a pioneer's thread)
-- Using thread_questions as the comment mechanism
create or replace function fn_notify_on_thread_comment()
returns trigger language plpgsql as $$
declare
  v_thread_owner uuid;
begin
  select pioneer_id
  into v_thread_owner
  from threads
  where id = new.thread_id;
  
  if v_thread_owner is not null and v_thread_owner <> new.asker_id then
    insert into notifications (
      user_id,
      actor_id,
      type,
      reference_id,
      payload
    )
    values (
      v_thread_owner,
      new.asker_id,
      'thread_comment'::notification_type,
      new.thread_id,
      jsonb_build_object('thread_id', new.thread_id, 'question_id', new.id, 'question', new.question)
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_notify_on_new_question on thread_questions;
create trigger trg_notify_on_thread_comment
after insert on thread_questions
for each row
execute function fn_notify_on_thread_comment();

-- Trigger for COMMENT_REPLY (when someone replies to a learner's question)
create or replace function fn_notify_on_comment_reply()
returns trigger language plpgsql as $$
declare
  v_question_asker uuid;
begin
  if new.pioneer_answer is not null and old.pioneer_answer is null then
    select asker_id
    into v_question_asker
    from thread_questions
    where id = new.id;
    
    if v_question_asker is not null then
      insert into notifications (
        user_id,
        actor_id,
        type,
        reference_id,
        payload
      )
      values (
        v_question_asker,
        new.pioneer_id,
        'comment_reply'::notification_type,
        new.thread_id,
        jsonb_build_object('thread_id', new.thread_id, 'question_id', new.id, 'answer', new.pioneer_answer)
      );
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_notify_on_answer on thread_questions;
create trigger trg_notify_on_comment_reply
after update of pioneer_answer on thread_questions
for each row
execute function fn_notify_on_comment_reply();

-- 6. Ensure RLS policies exist and are correct

-- Enable RLS on notifications table
alter table notifications enable row level security;

-- Drop existing policies if they exist (to avoid conflicts)
drop policy if exists "user can read own notifications" on notifications;
drop policy if exists "service can insert notifications" on notifications;
drop policy if exists "user can update own notifications" on notifications;

-- Create policies
create policy "user_read_own_notifications" on notifications
for select
using (auth.uid() = user_id);

create policy "service_insert_notifications" on notifications
for insert
with check (auth.role() = 'service_role');

create policy "user_update_own_notifications" on notifications
for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

-- 7. Grant execute permissions
grant execute on function fn_get_unread_count(uuid) to authenticated;
grant execute on function fn_mark_notifications_read(uuid) to authenticated;

commit;
