-- Migration 20: Pioneer Score event triggers (consolidated)
-- Scoring scheme:
--   reaction_received  → +10 pts
--   thread_published   → +100 pts
--   thread_bookmarked  → +20 pts
--   question_answered  → +30 pts
--   follower_gained    → +20 pts

begin;

-- ── 1. THREAD PUBLISHED ──────────────────────────────────────────────────────
create or replace function fn_score_on_thread_published()
returns trigger language plpgsql as $$
begin
  if new.status = 'published' and old.status <> 'published' then
    insert into pioneer_scores (user_id, event_type, delta, reference_id)
    values (new.pioneer_id, 'thread_published', 100, new.id)
    on conflict (user_id, event_type, reference_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_score_on_thread_published on threads;
create trigger trg_score_on_thread_published
  after update of status on threads
  for each row
  when (old.status is distinct from new.status)
  execute function fn_score_on_thread_published();


-- ── 2. QUESTION ANSWERED ─────────────────────────────────────────────────────
create or replace function fn_score_on_pioneer_answer()
returns trigger language plpgsql as $$
declare
  v_pioneer_id uuid;
begin
  if new.pioneer_answer is not null and old.pioneer_answer is null then
    select pioneer_id into v_pioneer_id
    from threads where id = new.thread_id;

    if v_pioneer_id is not null then
      insert into pioneer_scores (user_id, event_type, delta, reference_id)
      values (v_pioneer_id, 'question_answered', 30, new.id)
      on conflict (user_id, event_type, reference_id) do nothing;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_score_on_pioneer_answer on thread_questions;
create trigger trg_score_on_pioneer_answer
  after update of pioneer_answer on thread_questions
  for each row
  when (old.pioneer_answer is distinct from new.pioneer_answer)
  execute function fn_score_on_pioneer_answer();


-- ── 3. REACTION RECEIVED ─────────────────────────────────────────────────────
create or replace function fn_score_on_reaction()
returns trigger language plpgsql as $$
declare
  v_pioneer_id uuid;
begin
  select pioneer_id into v_pioneer_id
  from threads where id = new.thread_id;

  if v_pioneer_id is not null and v_pioneer_id <> new.user_id then
    insert into pioneer_scores (user_id, event_type, delta, reference_id)
    values (v_pioneer_id, 'reaction_received', 10, new.id)
    on conflict (user_id, event_type, reference_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_score_on_reaction on reactions;
create trigger trg_score_on_reaction
  after insert on reactions
  for each row
  execute function fn_score_on_reaction();


-- ── 4. THREAD BOOKMARKED ─────────────────────────────────────────────────────
create or replace function fn_score_on_bookmark()
returns trigger language plpgsql as $$
declare
  v_pioneer_id uuid;
begin
  select pioneer_id into v_pioneer_id
  from threads where id = new.thread_id;

  if v_pioneer_id is not null and v_pioneer_id <> new.user_id then
    insert into pioneer_scores (user_id, event_type, delta, reference_id)
    values (v_pioneer_id, 'thread_bookmarked', 20, new.id)
    on conflict (user_id, event_type, reference_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_score_on_bookmark on bookmarks;
create trigger trg_score_on_bookmark
  after insert on bookmarks
  for each row
  execute function fn_score_on_bookmark();


-- ── 5. FOLLOWER GAINED ───────────────────────────────────────────────────────
create or replace function fn_score_on_follow()
returns trigger language plpgsql as $$
begin
  insert into pioneer_scores (user_id, event_type, delta, reference_id)
  values (new.pioneer_id, 'follower_gained', 20, new.id)
  on conflict (user_id, event_type, reference_id) do nothing;
  return new;
end;
$$;

drop trigger if exists trg_score_on_follow on follows;
create trigger trg_score_on_follow
  after insert on follows
  for each row
  execute function fn_score_on_follow();


-- ── 6. RECOMPUTE users.pioneer_score from ledger ─────────────────────────────
create or replace function fn_recompute_pioneer_score(p_user_id uuid)
returns void language plpgsql as $$
begin
  update users
  set pioneer_score = coalesce(
    (select sum(delta) from pioneer_scores where user_id = p_user_id), 0
  )
  where id = p_user_id;
end;
$$;

create or replace function fn_update_pioneer_score()
returns trigger language plpgsql as $$
begin
  perform fn_recompute_pioneer_score(new.user_id);
  return new;
end;
$$;

drop trigger if exists trg_update_pioneer_score on pioneer_scores;
create trigger trg_update_pioneer_score
  after insert on pioneer_scores
  for each row
  execute function fn_update_pioneer_score();


-- ── 7. REFRESH leaderboard materialized view ─────────────────────────────────
create or replace function fn_refresh_leaderboard_on_score()
returns trigger language plpgsql as $$
begin
  refresh materialized view concurrently leaderboard_mv;
  return new;
end;
$$;

drop trigger if exists trg_refresh_leaderboard_on_score on pioneer_scores;
create trigger trg_refresh_leaderboard_on_score
  after insert on pioneer_scores
  for each row
  execute function fn_refresh_leaderboard_on_score();


-- ── 8. HELPER: full recompute for all pioneers ───────────────────────────────
-- Run once after applying: SELECT fn_recompute_all_pioneer_scores();
create or replace function fn_recompute_all_pioneer_scores()
returns void language plpgsql as $$
begin
  update users u
  set pioneer_score = coalesce(
    (select sum(ps.delta) from pioneer_scores ps where ps.user_id = u.id), 0
  )
  where u.role = 'pioneer';
end;
$$;

grant execute on function fn_recompute_pioneer_score(uuid)  to service_role;
grant execute on function fn_recompute_all_pioneer_scores() to service_role;

commit;
