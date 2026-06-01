-- 1. Begin transaction block
begin;

-- 2. Create pioneer_profiles table linked 1:1 to users.id
create table if not exists pioneer_profiles (
  user_id uuid primary key references users(id) on delete cascade,
  domain text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Populate pioneer_profiles with existing pioneer users
insert into pioneer_profiles (user_id, domain)
select id, domain from users where role = 'pioneer'
on conflict (user_id) do nothing;

-- 3. Create learner_profiles table linked 1:1 to users.id
create table if not exists learner_profiles (
  user_id uuid primary key references users(id) on delete cascade,
  domain text,
  target_role text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Populate learner_profiles with existing learner users
insert into learner_profiles (user_id, domain, target_role)
select id, domain, target_role from users where role = 'learner'
on conflict (user_id) do nothing;

-- 4. Add persona column to user_skillsets to isolate skills
alter table user_skillsets add column if not exists persona user_role not null default 'learner';

-- Update persona in existing user_skillsets based on user's current role
update user_skillsets us
set persona = u.role
from users u
where us.user_id = u.id;

-- Split the unique constraint on user_skillsets to allow the same skill under different personas
alter table user_skillsets drop constraint if exists user_skillsets_user_id_skillset_id_key;
alter table user_skillsets drop constraint if exists uidx_user_skillsets_user_id_skillset_id_persona;
alter table user_skillsets add constraint uidx_user_skillsets_user_id_skillset_id_persona unique (user_id, skillset_id, persona);

-- 5. Split single current-role index on roles table to support simultaneous pioneer and learner current roles
drop index if exists uidx_roles_one_current_per_user;

create unique index if not exists uidx_roles_pioneer_current on roles (user_id)
  where status = 'current' and company <> '(Aspiring)';

create unique index if not exists uidx_roles_learner_current on roles (user_id)
  where status = 'current' and company = '(Aspiring)';

-- 6. Enable RLS on new tables
alter table pioneer_profiles enable row level security;
alter table learner_profiles enable row level security;

drop policy if exists "own_pioneer_profile_all" on pioneer_profiles;
create policy "own_pioneer_profile_all" on pioneer_profiles for all using (user_id = auth.uid());

drop policy if exists "own_learner_profile_all" on learner_profiles;
create policy "own_learner_profile_all" on learner_profiles for all using (user_id = auth.uid());

drop policy if exists "read_pioneer_profiles_public" on pioneer_profiles;
create policy "read_pioneer_profiles_public" on pioneer_profiles for select using (true);

drop policy if exists "read_learner_profiles_public" on learner_profiles;
create policy "read_learner_profiles_public" on learner_profiles for select using (true);

-- Commit transaction
commit;
