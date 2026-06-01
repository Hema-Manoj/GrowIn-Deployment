--   1. trg_learner_profile_aspiration_changed
--   2. trg_pioneer_profile_changed
begin;

-- 1. goal stale trigger on learner_profiles
create or replace function fn_trg_learner_profile_aspiration_changed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update users
  set goal_embedding_stale = true
  where id = new.user_id;
  return new;
end;
$$;

drop trigger if exists trg_learner_profile_aspiration_changed on learner_profiles;
create trigger trg_learner_profile_aspiration_changed
  after update of target_role, domain
  on learner_profiles
  for each row
  when (
    old.target_role is distinct from new.target_role or
    old.domain      is distinct from new.domain
  )
  execute function fn_trg_learner_profile_aspiration_changed();

drop trigger if exists trg_learner_profile_inserted on learner_profiles;
create trigger trg_learner_profile_inserted
  after insert
  on learner_profiles
  for each row
  execute function fn_trg_learner_profile_aspiration_changed();

-- 2. identity stale trigger on pioneer_profiles
create or replace function fn_trg_pioneer_profile_changed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update threads
  set
    pioneer_identity_embedding = null,
    identity_stale             = true
  where pioneer_id = new.user_id
    and status     = 'published';

  update users
  set context_embedding_stale = true
  where id = new.user_id;

  return new;
end;
$$;

drop trigger if exists trg_pioneer_profile_changed on pioneer_profiles;
create trigger trg_pioneer_profile_changed
  after update of domain
  on pioneer_profiles
  for each row
  when (old.domain is distinct from new.domain)
  execute function fn_trg_pioneer_profile_changed();

drop trigger if exists trg_pioneer_profile_inserted on pioneer_profiles;
create trigger trg_pioneer_profile_inserted
  after insert
  on pioneer_profiles
  for each row
  execute function fn_trg_pioneer_profile_changed();

-- grants
grant execute on function fn_trg_learner_profile_aspiration_changed()
  to service_role;

grant execute on function fn_trg_pioneer_profile_changed()
  to service_role;

commit;