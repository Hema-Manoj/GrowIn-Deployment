begin;

-- ============================================================================
-- Migration 38: Fix role auto-demotion triggers for dual-persona safety
-- ============================================================================
-- This migration fixes THREE critical issues:
--
-- 1. The old fn_roles_sync_status trigger (from migration 10) would convert
--    status from 'current' to 'past' whenever end_date was set AND was in
--    the past. However, this could fire recursively during demotions and
--    cause unexpected status mutations.
--
-- 2. The old fn_roles_demote_previous_current trigger did not exclude the
--    row being updated (missing `id <> new.id`), causing self-demotion
--    during UPDATEs.
--
-- 3. Neither trigger was persona-aware, so a Pioneer INSERT could demote
--    a Learner's current aspiring role and vice versa.
-- ============================================================================

-- STEP 1: Replace fn_roles_sync_status with a SAFER version.
-- This trigger should ONLY auto-demote roles when end_date is explicitly
-- set to a past date. It must NEVER fire for current roles that have
-- end_date = null (which is the normal state for current roles).
create or replace function fn_roles_sync_status()
returns trigger
language plpgsql
as $$
begin
  -- Only auto-demote if ALL of these are true:
  --   1. end_date was changed (not just re-saved with same value)
  --   2. end_date is not null
  --   3. end_date is strictly in the past (< current_date)
  --   4. status is still 'current'
  -- This prevents accidental demotion during trigger chains.
  if new.end_date is not null
     and new.end_date < current_date
     and new.status = 'current'
     and (old is null or old.end_date is distinct from new.end_date)
  then
    new.status := 'past';
  end if;
  return new;
end;
$$;

-- Recreate the trigger
drop trigger if exists trg_roles_sync_status on roles;
create trigger trg_roles_sync_status
  before insert or update of end_date on roles
  for each row execute function fn_roles_sync_status();


-- STEP 2: Create persona-aware demotion trigger.
-- When a new current role is inserted or an existing role is promoted to
-- current, demote all OTHER current roles for the same persona.
--
-- Persona isolation:
--   - Learner roles: company = '(Aspiring)'
--   - Pioneer roles: company <> '(Aspiring)'
--
-- A Pioneer INSERT must NOT demote Learner current roles and vice versa.
-- The demoted rows get end_date = start_date + 1 if start_date >= today
-- (to satisfy the check constraint: end_date > start_date), or current_date
-- if start_date is in the past.

create or replace function fn_roles_demote_previous_current()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'current' then
    if new.company = '(Aspiring)' then
      -- Demote existing Learner current roles (same persona only)
      update roles
      set
        status = 'past',
        end_date = case 
          when start_date >= current_date then start_date + 1 
          else current_date 
        end
      where user_id = new.user_id
        and status = 'current'
        and company = '(Aspiring)'
        and id <> new.id;
    else
      -- Demote existing Pioneer current roles (same persona only)
      update roles
      set
        status = 'past',
        end_date = case 
          when start_date >= current_date then start_date + 1 
          else current_date 
        end
      where user_id = new.user_id
        and status = 'current'
        and company <> '(Aspiring)'
        and id <> new.id;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_roles_demote_previous_current on roles;
create trigger trg_roles_demote_previous_current
before insert or update of status on roles
for each row
execute function fn_roles_demote_previous_current();

commit;