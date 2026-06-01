-- Roles table added + thread_skillsets table altered

-- ENUMS
create type employment_type as enum (
  'full_time',
  'part_time',
  'internship',
  'contract',
  'freelance',
  'apprenticeship'
);

create type role_status as enum (
  'current',
  'past'
);

-- roles table
create table roles (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid  not null references users(id) on delete cascade,
  title text not null,
  company text not null,
  company_type text,
  domain text,
  location text,
  employment_type employment_type not null default 'full_time',
  status role_status not null default 'past',
  start_date date not null,
  end_date date,
  description text,
  target_next_role text,
  gap_cache_id uuid references gap_consensus_cache(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, title, company, start_date),
  check (end_date is null or end_date > start_date),
  constraint current_role_needs_no_end_date
  check (status <> 'current' or end_date is null)
);
create unique index uidx_roles_one_current_per_user
  on roles (user_id)
  where status = 'current';

create table role_skillsets (
  id uuid primary key default uuid_generate_v4(),
  role_id uuid not null references roles(id) on delete cascade,
  skillset_id uuid not null references skillsets(id) on delete cascade,
  source skillset_source not null default 'self_declared',
  proficiency text,
  created_at timestamptz not null default now(),
  unique (role_id, skillset_id)
);

-- alteration in thread_skillsets table
alter table thread_skillsets
  add column if not exists proficiency text,
  add column if not exists source skillset_source not null default 'ai_extracted';

alter table thread_skillsets
  drop column if exists is_gap;

-- INDEXES

-- roles
create index idx_roles_user_id on roles (user_id);
create index idx_roles_status on roles (status);
create index idx_roles_domain on roles (domain);
create index idx_roles_company on roles (company);
create index idx_roles_gap_cache on roles (gap_cache_id) where gap_cache_id is not null;
create index idx_roles_start_date on roles (start_date desc);

-- role_skillsets
create index idx_role_skillsets_role on role_skillsets (role_id);
create index idx_role_skillsets_skill on role_skillsets (skillset_id);

-- thread_skillsets (new columns)
create index idx_ts_source on thread_skillsets (source);

-- TRIGGER – keep roles.updated_at fresh
create or replace function fn_roles_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger trg_roles_updated_at
  before update on roles
  for each row execute function fn_roles_updated_at();

-- TRIGGER – sync role status when end_date is set
create or replace function fn_roles_sync_status()
returns trigger language plpgsql as $$
begin
  if new.end_date is not null and new.status = 'current' then
    new.status := 'past';
  end if;
  return new;
end;
$$;

create trigger trg_roles_sync_status
  before insert or update of end_date on roles
  for each row execute function fn_roles_sync_status();

-- RLS
alter table roles row level security;
alter table role_skillsets enable row level security;

-- Users manage their own roles and public can read roles of pioneers whose threads are visible
create policy "own_roles_all" on roles
  for all using (user_id = auth.uid());

create policy "read_pioneer_roles" on roles
  for select using (
    exists (
      select 1 from threads t
      where t.pioneer_id = roles.user_id
        and t.is_visible = true
        and t.status = 'published'
    )
  );

-- role_skillsets follow the parent role's visibility
create policy "own_role_skillsets" on role_skillsets
  for all using (
    exists (select 1 from roles r where r.id = role_id and r.user_id = auth.uid())
  );

create policy "read_pioneer_role_skillsets" on role_skillsets
  for select using (
    exists (
      select 1 from roles r
      join threads t on t.pioneer_id = r.user_id
      where r.id = role_id
        and t.is_visible = true
        and t.status = 'published'
    )
  );