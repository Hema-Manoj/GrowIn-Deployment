-- Migration 46: Fix fn_on_pioneer_answer trigger
-- The original function references threads.summary_stale which does not exist
-- in the live database. This removes that broken line while preserving the
-- notification and pioneer_score logic.

create or replace function fn_on_pioneer_answer()
returns trigger
language plpgsql
as $$
declare
  v_asker_id uuid;
  v_pioneer_id uuid;
begin
  if new.pioneer_answer is not null
     and old.pioneer_answer is null then

    -- NOTE: summary_stale column does not exist; skip that update.

    v_asker_id := new.asker_id;

    select pioneer_id
    into v_pioneer_id
    from threads
    where id = new.thread_id;

    -- Notify the learner that the pioneer answered
    if v_asker_id is not null then
      insert into notifications (
        user_id,
        actor_id,
        type,
        reference_id,
        payload,
        created_at
      )
      values (
        v_asker_id,
        v_pioneer_id,
        'pioneer_answered',
        new.thread_id,
        jsonb_build_object(
          'question_id', new.id,
          'thread_id', new.thread_id
        ),
        now()
      );
    end if;

    -- Award the pioneer score for answering
    if v_pioneer_id is not null then
      insert into pioneer_scores (
        user_id,
        event_type,
        delta,
        reference_id,
        created_at
      )
      values (
        v_pioneer_id,
        'question_answered',
        30,
        new.id,
        now()
      );
    end if;

  end if;
  return new;
end;
$$;
