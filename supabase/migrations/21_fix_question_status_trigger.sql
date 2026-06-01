begin;

create or replace function fn_on_question_escalated()
returns trigger
language plpgsql
as $$
declare
  v_pioneer_id uuid;
begin
  raise notice '[fn_on_question_escalated] question_id=%, thread_id=%, old_status=%, new_status=%',
    new.id,
    new.thread_id,
    coalesce(old.status::text, '<null>'),
    coalesce(new.status::text, '<null>');

  if new.status::text = 'escalated'
     and coalesce(old.status::text, '') <> 'escalated' then
    raise notice '[fn_on_question_escalated] matched escalation branch for question_id=%', new.id;
    select pioneer_id
    into v_pioneer_id
    from threads
    where id = new.thread_id;
    if v_pioneer_id is not null then
      raise notice '[fn_on_question_escalated] inserting notification for pioneer_id=% question_id=%',
        v_pioneer_id,
        new.id;
      insert into notifications (
        user_id,
        actor_id,
        type,
        reference_id,
        payload,
        created_at
      )
      values (
        v_pioneer_id,
        new.asker_id,
        'question_escalated',
        new.thread_id,
        jsonb_build_object(
          'question_id', new.id,
          'question', new.question
        ),
        now()
      );
    else
      raise notice '[fn_on_question_escalated] no pioneer_id found for thread_id=%', new.thread_id;
    end if;
  end if;
  return new;
end;
$$;

commit;