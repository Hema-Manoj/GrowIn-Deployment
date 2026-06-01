-- Migration 47: Onboarding field cleanup
--
-- CHANGE 1: Remove the avatar_url column from the users table.
--   The field was previously collected during onboarding but is no longer
--   exposed to users. Profile avatars will be managed separately (e.g. via
--   auth provider / storage upload), not via a user-entered URL.
--
-- CHANGE 2: Change the default of recruiter_visible from false to true.
--   New profiles created without an explicit value will now default to
--   visible = true, matching the new automatic behaviour.
--   Existing rows are NOT modified (no mass UPDATE).

-- Drop avatar_url from users
ALTER TABLE users DROP COLUMN IF EXISTS avatar_url;

-- Make recruiter_visible default to true for all future INSERTs
ALTER TABLE users ALTER COLUMN recruiter_visible SET DEFAULT true;
