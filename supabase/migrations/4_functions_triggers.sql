-- FUNCTIONS & TRIGGERS

-- 1. Auto-update threads.search_vector on insert / update
create or replace function fn_threads_search_vector()
returns trigger language plpgsql as $$
begin
  new.search_vector :=
    setweight(to_tsvector('english', coalesce(new.title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(new.target_role, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(new.domain, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(new.college, '')), 'C');
  return new;
end;
$$;

create trigger trg_threads_search_vector
  before insert or update of title, target_role, domain, college
  on threads
  for each row execute function fn_threads_search_vector();

-- 2. Set threads.published_at when status flips to 'published'
create or replace function fn_threads_set_published_at()
returns trigger language plpgsql as $$
begin
  if new.status = 'published' and old.status <> 'published' then
    new.published_at := now();
    new.is_visible := true;
  end if;
  return new;
end;
$$;

create trigger trg_threads_published_at
  before update of status on threads
  for each row execute function fn_threads_set_published_at();

-- 3. Maintain users.pioneer_score as a running total
create or replace function fn_update_pioneer_score()
returns trigger language plpgsql as $$
begin
  update users
  set pioneer_score = pioneer_score + new.delta
  where  id = new.user_id;
  return new;
end;
$$;

create trigger trg_update_pioneer_score
  after insert on pioneer_scores
  for each row execute function fn_update_pioneer_score();

-- 4. Award pioneer_score points for common events
create or replace function fn_score_on_reaction()
returns trigger language plpgsql as $$
declare
  v_pioneer_id uuid;
begin
  select pioneer_id into v_pioneer_id from threads where id = new.thread_id;
  if v_pioneer_id is not null and v_pioneer_id <> new.user_id then
    insert into pioneer_scores (user_id, event_type, delta, reference_id)
    values (v_pioneer_id, 'reaction_received', 2, new.id);
  end if;
  return new;
end;
$$;

create trigger trg_score_on_reaction
  after insert on reactions
  for each row execute function fn_score_on_reaction();

-- Bookmarks → award pioneer of that thread
create or replace function fn_score_on_bookmark()
returns trigger language plpgsql as $$
declare
  v_pioneer_id uuid;
begin
  select pioneer_id into v_pioneer_id from threads where id = new.thread_id;
  if v_pioneer_id is not null and v_pioneer_id <> new.user_id then
    insert into pioneer_scores (user_id, event_type, delta, reference_id)
    values (v_pioneer_id, 'thread_bookmarked', 3, new.id);
  end if;
  return new;
end;
$$;

create trigger trg_score_on_bookmark
  after insert on bookmarks
  for each row execute function fn_score_on_bookmark();

-- Follows → award the pioneer being followed
create or replace function fn_score_on_follow()
returns trigger language plpgsql as $$
begin
  insert into pioneer_scores (user_id, event_type, delta, reference_id)
  values (new.pioneer_id, 'follower_gained', 5, new.id);
  return new;
end;
$$;

create trigger trg_score_on_follow
  after insert on follows
  for each row execute function fn_score_on_follow();

-- Thread published → award the pioneer
create or replace function fn_score_on_thread_published()
returns trigger language plpgsql as $$
begin
  if new.status = 'published' and old.status <> 'published' then
    insert into pioneer_scores (user_id, event_type, delta, reference_id)
    values (new.pioneer_id, 'thread_published', 20, new.id);
  end if;
  return new;
end;
$$;

create trigger trg_score_on_thread_published
  after update of status on threads
  for each row execute function fn_score_on_thread_published();

-- Pioneer personally answers a question → award points
create or replace function fn_score_on_pioneer_answer()
returns trigger language plpgsql as $$
declare
  v_pioneer_id uuid;
begin
  if new.pioneer_answer is not null and old.pioneer_answer is null then
    select t.pioneer_id into v_pioneer_id
    from threads t where t.id = new.thread_id;
    if v_pioneer_id is not null then
      insert into pioneer_scores (user_id, event_type, delta, reference_id)
      values (v_pioneer_id, 'question_answered', 8, new.id);
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_score_on_pioneer_answer
  after update of pioneer_answer on thread_questions
  for each row execute function fn_score_on_pioneer_answer();

-- 5. Auto-create notifications for key social events

-- New follower
create or replace function fn_notify_new_follower()
returns trigger language plpgsql as $$
begin
  insert into notifications (user_id, type, payload)
  values (
    new.pioneer_id,
    'new_follower',
    jsonb_build_object('follower_id', new.follower_id)
  );
  return new;
end;
$$;

create trigger trg_notify_new_follower
  after insert on follows
  for each row execute function fn_notify_new_follower();

-- New question on a thread
create or replace function fn_notify_new_question()
returns trigger language plpgsql as $$
declare
  v_pioneer_id uuid;
begin
  select pioneer_id into v_pioneer_id from threads where id = new.thread_id;
  insert into notifications (user_id, type, payload)
  values (
    v_pioneer_id,
    'new_question',
    jsonb_build_object('question_id', new.id, 'thread_id', new.thread_id, 'asker_id', new.asker_id)
  );
  return new;
end;
$$;

create trigger trg_notify_new_question
  after insert on thread_questions
  for each row execute function fn_notify_new_question();

-- Pioneer answered a question → notify the asker
create or replace function fn_notify_question_answered()
returns trigger language plpgsql as $$
begin
  if new.pioneer_answer is not null and old.pioneer_answer is null then
    insert into notifications (user_id, type, payload)
    values (
      new.asker_id,
      'question_answered',
      jsonb_build_object('question_id', new.id, 'thread_id', new.thread_id)
    );
  end if;
  return new;
end;
$$;

create trigger trg_notify_question_answered
  after update of pioneer_answer on thread_questions
  for each row execute function fn_notify_question_answered();
