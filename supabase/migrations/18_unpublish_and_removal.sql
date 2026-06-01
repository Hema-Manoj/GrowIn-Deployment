begin;
-- ensure new score_event_type values exist
do $$
begin
  if not exists (
    select 1 from pg_type t
    join pg_enum e on t.oid = e.enumtypid
    where t.typname = 'score_event_type' and e.enumlabel = 'reaction_removed'
  ) then
    alter type score_event_type add value 'reaction_removed';
  end if;
  if not exists (
    select 1 from pg_type t
    join pg_enum e on t.oid = e.enumtypid
    where t.typname = 'score_event_type' and e.enumlabel = 'thread_unpublished'
  ) then
    alter type score_event_type add value 'thread_unpublished';
  end if;
  if not exists (
    select 1 from pg_type t
    join pg_enum e on t.oid = e.enumtypid
    where t.typname = 'score_event_type' and e.enumlabel = 'follower_lost'
  ) then
    alter type score_event_type add value 'follower_lost';
  end if;
end;
$$;

-- unpublishing
create or replace function fn_score_on_thread_unpublished()
returns trigger language plpgsql as $$
begin
  if new.status = 'draft' and old.status = 'published' then
    insert into pioneer_scores (user_id, event_type, delta, reference_id)
    values (new.pioneer_id, 'thread_unpublished', -100, new.id);
  end if;
  return new;
end;
$$;

create or replace function fn_trg_thread_unpublished_score()
returns trigger language plpgsql as $$
begin
  if new.status = 'draft' and old.status = 'published' then
    perform fn_compute_thread_score(new.id);
  end if;
  return new;
end;
$$;

drop trigger if exists trg_thread_unpublished_score on threads;
create trigger trg_thread_unpublished_score
  after update of status on threads
  for each row execute function fn_trg_thread_unpublished_score();

-- reaction removal
create or replace function fn_score_on_reaction_removal()
returns trigger language plpgsql as $$
declare
  v_pioneer_id uuid;
begin
  select pioneer_id into v_pioneer_id
  from threads where id = old.thread_id;

  if v_pioneer_id is not null and v_pioneer_id <> old.user_id then
    insert into pioneer_scores (user_id, event_type, delta, reference_id)
    values (v_pioneer_id, 'reaction_removed', -10, old.id);
  end if;
  perform fn_compute_thread_score(old.thread_id);
  return old;
end;
$$;

drop trigger if exists trg_score_on_reaction_delete on reactions;
create trigger trg_score_on_reaction_delete
  after delete on reactions
  for each row execute function fn_score_on_reaction_removal();

-- unfollow: record negative ledger event 'follower_lost'
create or replace function fn_score_on_unfollow()
returns trigger language plpgsql as $$
begin
  insert into pioneer_scores (user_id, event_type, delta, reference_id)
  values (old.pioneer_id, 'follower_lost', -20, old.id);
  return old;
end;
$$;
drop trigger if exists trg_score_on_unfollow on follows;
create trigger trg_score_on_unfollow
  after delete on follows
  for each row execute function fn_score_on_unfollow();

commit;
