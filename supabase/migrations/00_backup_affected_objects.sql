-- Backup: create a lightweight, in-db backup of affected tables, functions, and indexes
-- Purpose: run this BEFORE applying destructive migrations (cleanup). It creates a
-- `legacy_backup` schema, copies core tables, and stores function/index definitions
-- so they can be re-created later if needed.

-- Usage notes:
-- 1) Run this migration in the target database prior to running the migration sequence.
-- 2) The backup is *in-db* and quick; you can later restore by re-creating objects from
--    the stored definitions or copying data back from the *_backup tables.

BEGIN;

-- Create backup schema
CREATE SCHEMA IF NOT EXISTS legacy_backup;

-- 1) Table copies: snapshot full table contents (fast) for key affected tables
-- Add or remove table names here as desired.
CREATE TABLE IF NOT EXISTS legacy_backup.threads_backup AS TABLE public.threads WITH NO DATA;
INSERT INTO legacy_backup.threads_backup SELECT * FROM public.threads;

CREATE TABLE IF NOT EXISTS legacy_backup.thread_sections_backup AS TABLE public.thread_sections WITH NO DATA;
INSERT INTO legacy_backup.thread_sections_backup SELECT * FROM public.thread_sections;

CREATE TABLE IF NOT EXISTS legacy_backup.thread_skillsets_backup AS TABLE public.thread_skillsets WITH NO DATA;
INSERT INTO legacy_backup.thread_skillsets_backup SELECT * FROM public.thread_skillsets;

CREATE TABLE IF NOT EXISTS legacy_backup.gap_consensus_cache_backup AS TABLE public.gap_consensus_cache WITH NO DATA;
INSERT INTO legacy_backup.gap_consensus_cache_backup SELECT * FROM public.gap_consensus_cache;

CREATE TABLE IF NOT EXISTS legacy_backup.users_backup AS TABLE public.users WITH NO DATA;
INSERT INTO legacy_backup.users_backup SELECT * FROM public.users;

-- 2) Save function definitions (text) for all public functions whose name looks like the ones we will change.
-- This stores the CREATE FUNCTION statements so you can re-run them later if needed.
CREATE TABLE IF NOT EXISTS legacy_backup.function_defs (
  id serial primary key,
  schema_name text,
  function_name text,
  definition text,
  saved_at timestamptz default now()
);
-- Capture ALL public function definitions to be safe (may be large).
INSERT INTO legacy_backup.function_defs (schema_name, function_name, definition)
SELECT n.nspname, p.proname, pg_get_functiondef(p.oid)
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE n.nspname = 'public'
  AND p.prokind IN ('f', 'p');

-- 3) Save index definitions that reference likely affected columns (summary, pioneer, thread_overview, pending indices)
CREATE TABLE IF NOT EXISTS legacy_backup.index_defs (
  id serial primary key,
  index_name text,
  definition text,
  saved_at timestamptz default now()
);

-- Capture all public indexes so we can recreate them if needed.
INSERT INTO legacy_backup.index_defs (index_name, definition)
SELECT c.relname, pg_get_indexdef(i.indexrelid)
FROM pg_index i
JOIN pg_class c ON i.indexrelid = c.oid
JOIN pg_class t ON i.indrelid = t.oid
JOIN pg_namespace n ON t.relnamespace = n.oid
WHERE n.nspname = 'public';

-- 4b) Capture constraints (primary keys, uniques, foreign keys, checks)
CREATE TABLE IF NOT EXISTS legacy_backup.constraint_defs (
  id serial primary key,
  constraint_name text,
  table_name text,
  definition text,
  saved_at timestamptz default now()
);

INSERT INTO legacy_backup.constraint_defs (constraint_name, table_name, definition)
SELECT con.conname, rel.relname, pg_get_constraintdef(con.oid)
FROM pg_constraint con
JOIN pg_class rel ON con.conrelid = rel.oid
JOIN pg_namespace n ON rel.relnamespace = n.oid
WHERE n.nspname = 'public';

-- 5) Save trigger definitions for public triggers that match our naming patterns
CREATE TABLE IF NOT EXISTS legacy_backup.trigger_defs (
  id serial primary key,
  trigger_name text,
  table_name text,
  definition text,
  saved_at timestamptz default now()
);

INSERT INTO legacy_backup.trigger_defs (trigger_name, table_name, definition)
SELECT tg.tgname, rel.relname, pg_get_triggerdef(tg.oid)
FROM pg_trigger tg
JOIN pg_class rel ON tg.tgrelid = rel.oid
JOIN pg_namespace nsp ON rel.relnamespace = nsp.oid
WHERE nsp.nspname = 'public'
  AND tg.tgname LIKE 'trg_%';

-- 6) Save materialized view definitions (e.g., leaderboard_mv)
CREATE TABLE IF NOT EXISTS legacy_backup.mv_defs (
  id serial primary key,
  view_name text,
  definition text,
  saved_at timestamptz default now()
);

INSERT INTO legacy_backup.mv_defs (view_name, definition)
SELECT matviewname, definition
FROM (
  SELECT matviewname, pg_get_viewdef(matviewname::regclass) AS definition
  FROM pg_matviews
  WHERE schemaname = 'public'
) t;

-- 7) Save table column metadata for affected tables so we can inspect/restore columns
CREATE TABLE IF NOT EXISTS legacy_backup.table_columns (
  id serial primary key,
  table_schema text,
  table_name text,
  column_name text,
  data_type text,
  is_nullable text,
  column_default text,
  saved_at timestamptz default now()
);

INSERT INTO legacy_backup.table_columns (table_schema, table_name, column_name, data_type, is_nullable, column_default)
SELECT table_schema, table_name, column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN (
    'threads','thread_sections','answers','thread_skillsets','thread_questions',
    'thread_skillsets','role_skillsets','roles','user_skillsets','users','skillsets',
    'gap_consensus_cache','notifications','pioneer_scores','resource_recommendations','bookmarks'
  );

-- 8) Create additional table backups for tables touched by migrations 22-30
CREATE TABLE IF NOT EXISTS legacy_backup.thread_questions_backup AS TABLE public.thread_questions WITH NO DATA;
INSERT INTO legacy_backup.thread_questions_backup SELECT * FROM public.thread_questions;

CREATE TABLE IF NOT EXISTS legacy_backup.roles_backup AS TABLE public.roles WITH NO DATA;
INSERT INTO legacy_backup.roles_backup SELECT * FROM public.roles;

CREATE TABLE IF NOT EXISTS legacy_backup.role_skillsets_backup AS TABLE public.role_skillsets WITH NO DATA;
INSERT INTO legacy_backup.role_skillsets_backup SELECT * FROM public.role_skillsets;

CREATE TABLE IF NOT EXISTS legacy_backup.user_skillsets_backup AS TABLE public.user_skillsets WITH NO DATA;
INSERT INTO legacy_backup.user_skillsets_backup SELECT * FROM public.user_skillsets;

CREATE TABLE IF NOT EXISTS legacy_backup.skillsets_backup AS TABLE public.skillsets WITH NO DATA;
INSERT INTO legacy_backup.skillsets_backup SELECT * FROM public.skillsets;

CREATE TABLE IF NOT EXISTS legacy_backup.notifications_backup AS TABLE public.notifications WITH NO DATA;
INSERT INTO legacy_backup.notifications_backup SELECT * FROM public.notifications;

CREATE TABLE IF NOT EXISTS legacy_backup.pioneer_scores_backup AS TABLE public.pioneer_scores WITH NO DATA;
INSERT INTO legacy_backup.pioneer_scores_backup SELECT * FROM public.pioneer_scores;


-- 4) Optional: create simple indexes on backup tables for faster restore/inspection
CREATE INDEX IF NOT EXISTS idx_legacy_threads_backup_id ON legacy_backup.threads_backup (id);
CREATE INDEX IF NOT EXISTS idx_legacy_thread_sections_backup_thread_id ON legacy_backup.thread_sections_backup (thread_id);

COMMIT;

