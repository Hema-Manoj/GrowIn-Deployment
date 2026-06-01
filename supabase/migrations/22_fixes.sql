begin;

drop function if exists fn_score_on_pioneer_answer;

alter table roles enable row level security;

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
  actor_id,
  user_id,
  type,
  reference_id,
  payload
)
values (
  v_thread_owner,
  new.asker_id,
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

alter policy "service inserts notifications" on notifications
  with check (true);

alter policy "service inserts scores" on pioneer_scores
  with check (true);

commit;