-- fn_build_user_context_payload joins role_skillsets to get skills per role. 
-- When role_skillsets change the context payload changes but context_embedding_stale was never set.
begin;

create or replace function fn_trg_role_skillsets_changed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
begin
  select user_id into v_user_id
  from roles
  where id = coalesce(new.role_id, old.role_id);

  if v_user_id is null then
    return coalesce(new, old);
  end if;

  update users
  set context_embedding_stale = true
  where id = v_user_id;

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_role_skillsets_changed on role_skillsets;
create trigger trg_role_skillsets_changed
  after insert or update or delete
  on role_skillsets
  for each row
  execute function fn_trg_role_skillsets_changed();

grant execute on function fn_trg_role_skillsets_changed()
  to service_role;

commit;