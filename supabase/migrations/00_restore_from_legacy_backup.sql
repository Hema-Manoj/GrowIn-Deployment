-- Restore helper for objects captured by 00_backup_affected_objects.sql
-- WARNING: These operations can overwrite live objects. Run in a maintenance
-- window and test on staging before applying in production.

-- Usage:
-- 1) Inspect the stored definitions in legacy_backup.* tables.
-- 2) To restore ALL functions/triggers/indexes/views, run the blocks below.
-- 3) To restore specific objects, run targeted SELECT/EXECUTE statements.

-- NOTE: This file is intentionally verbose and conservative. It contains
-- commented sections for selective restores. Read and uncomment the parts
-- you need; do NOT run blindly in production.

-- ===================================================================
-- Section A: Preview stored objects (run to inspect before restoring)
-- ===================================================================

-- List saved function names and a preview
SELECT id, schema_name, function_name, left(definition, 400) AS preview, saved_at
FROM legacy_backup.function_defs
ORDER BY id DESC;

-- List saved triggers
SELECT id, trigger_name, table_name, left(definition, 400) AS preview, saved_at
FROM legacy_backup.trigger_defs
ORDER BY id DESC;

-- List saved index definitions
SELECT id, index_name, left(definition, 400) AS preview, saved_at
FROM legacy_backup.index_defs
ORDER BY id DESC;

-- List saved materialized views
SELECT id, view_name, left(definition, 400) AS preview, saved_at
FROM legacy_backup.mv_defs
ORDER BY id DESC;

-- List saved table columns metadata for inspection
SELECT table_name, column_name, data_type, is_nullable, column_default
FROM legacy_backup.table_columns
ORDER BY table_name, ordinal_position NULLS LAST;


-- ===================================================================
-- Section B: Restore functions (all)
-- ===================================================================
-- CAUTION: Running this will attempt to execute CREATE OR REPLACE for each
-- captured function. If a function depends on types/other functions that
-- don't exist yet, execution may fail. Prefer running per-function when
-- restoring selectively.

-- To restore all functions (uncomment and run):
-- DO $$
-- DECLARE r record;
-- BEGIN
--   FOR r IN SELECT definition FROM legacy_backup.function_defs ORDER BY id LOOP
--     RAISE NOTICE('Restoring function: %', left(r.definition,80));
--     EXECUTE r.definition;
--   END LOOP;
-- END$$;


-- ===================================================================
-- Section C: Restore triggers
-- ===================================================================
-- NOTE: pg_get_triggerdef returns the full CREATE TRIGGER statement; executing
-- it will recreate the trigger. Be careful with duplicate triggers.

-- To recreate all triggers (uncomment and run):
-- DO $$
-- DECLARE r record;
-- BEGIN
--   FOR r IN SELECT definition FROM legacy_backup.trigger_defs ORDER BY id LOOP
--     RAISE NOTICE('Restoring trigger: %', left(r.definition,80));
--     EXECUTE r.definition;
--   END LOOP;
-- END$$;


-- ===================================================================
-- Section D: Restore indexes
-- ===================================================================
-- Index definitions are stored in legacy_backup.index_defs. Recreating them
-- may fail if an index with the same name already exists. Use DROP INDEX
-- first if you are confident.

-- To recreate saved indexes (uncomment and run):
-- DO $$
-- DECLARE r record;
-- BEGIN
--   FOR r IN SELECT definition FROM legacy_backup.index_defs ORDER BY id LOOP
--     RAISE NOTICE('Creating index: %', left(r.definition,80));
--     EXECUTE r.definition;
--   END LOOP;
-- END$$;


-- ===================================================================
-- Section E: Restore materialized views
-- ===================================================================
-- Materialized view definitions were captured via pg_get_viewdef. To restore
-- them you may need to wrap the definition with CREATE MATERIALIZED VIEW <name> AS <definition>;
-- The stored definition value is the SELECT body; we reconstruct the CREATE statement.

-- To recreate all materialized views (uncomment and run):
-- DO $$
-- DECLARE r record;
--     sql text;
-- BEGIN
--   FOR r IN SELECT view_name, definition FROM legacy_backup.mv_defs ORDER BY id LOOP
--     sql := format('CREATE MATERIALIZED VIEW IF NOT EXISTS %I AS %s', r.view_name, r.definition);
--     RAISE NOTICE('Creating materialized view: %', r.view_name);
--     EXECUTE sql;
--   END LOOP;
-- END$$;


-- ===================================================================
-- Section F: Restore table data (selective)
-- ===================================================================
-- Examples: restore a single table or all backups. Restoring will overwrite
-- the existing public table contents — use TRUNCATE+INSERT or COPY.

-- Restore a single table (example: threads)
-- BEGIN;
-- TRUNCATE TABLE public.threads RESTART IDENTITY CASCADE;
-- INSERT INTO public.threads SELECT * FROM legacy_backup.threads_backup;
-- COMMIT;

-- Restore multiple tables (uncomment and edit as needed):
-- BEGIN;
-- TRUNCATE TABLE public.thread_sections, public.thread_questions, public.thread_skillsets RESTART IDENTITY CASCADE;
-- INSERT INTO public.thread_sections SELECT * FROM legacy_backup.thread_sections_backup;
-- INSERT INTO public.thread_questions SELECT * FROM legacy_backup.thread_questions_backup;
-- INSERT INTO public.thread_skillsets SELECT * FROM legacy_backup.thread_skillsets_backup;
-- COMMIT;


-- ===================================================================
-- Section G: Recreate table columns (metadata-based helper)
-- ===================================================================
-- This section prints CREATE TYPE/ALTER TABLE snippets that you can review
-- and run manually; automatically altering columns can be dangerous.

SELECT format('-- ALTER TABLE %I.%I ADD COLUMN %I %s %s %s;', table_schema, table_name, column_name,
             data_type,
             CASE WHEN is_nullable = 'NO' THEN 'NOT NULL' ELSE 'NULL' END,
             coalesce('DEFAULT ' || column_default, '')) AS alter_stmt
FROM legacy_backup.table_columns
ORDER BY table_name, column_name;


-- ===================================================================
-- End of restore helper
-- ===================================================================
