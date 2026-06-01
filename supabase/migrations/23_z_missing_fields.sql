begin;

alter table users
 add column if not exists updated_at timestamptz not null default now();

create or replace function fn_users_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_users_updated_at on users;
create trigger trg_users_updated_at
before update on users
for each row
execute function fn_users_updated_at();

commit;