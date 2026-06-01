begin;

-- Fix stale-flag trigger to use the correct key for each table.
-- users rows have id; roles and user_skillsets rows carry user_id.
create or replace function fn_trg_user_background_changed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_table_name = 'users' then
    update users
    set context_embedding_stale = true
    where id = coalesce(new.id, old.id);
  else
    update users
    set context_embedding_stale = true
    where id = coalesce(new.user_id, old.user_id);
  end if;

  return coalesce(new, old);
end;
$$;

commit;
