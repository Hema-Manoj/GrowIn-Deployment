begin;

create or replace function fn_score_on_thread_published()
returns trigger language plpgsql as $$
begin
  if new.status = 'published' and old.status <> 'published' then
    delete from pioneer_scores
    where user_id = new.pioneer_id
      and event_type = 'thread_published'
      and reference_id = new.id;

    insert into pioneer_scores (user_id, event_type, delta, reference_id)
    values (new.pioneer_id, 'thread_published', 100, new.id);
  end if;

  return new;
end;
$$;

create or replace function fn_score_on_thread_unpublished()
returns trigger language plpgsql as $$
begin
  if old.status = 'published' and new.status in ('draft', 'archived') then
    delete from pioneer_scores
    where user_id = old.pioneer_id
      and event_type = 'thread_published'
      and reference_id = old.id;

    insert into pioneer_scores (user_id, event_type, delta, reference_id)
    values (new.pioneer_id, 'thread_unpublished', -100, new.id);
  end if;

  return new;
end;
$$;

commit;