
begin;

-- USERS
-- New columns: goal_text, goal_embedding, goal_embedding_stale
-- context_embedding_stale already existed
-- Policy: users read/update own row (already covers new cols)
-- No change needed to existing users policies —
-- they use auth.uid() = id which covers all columns.
-- explicit policy added so service_role can update embeddings.

alter table users enable row level security;

drop policy if exists "users_read_self"           on users;
drop policy if exists "public read profiles"      on users;
drop policy if exists "users can read own context embedding" on users;

create policy "authenticated_read_users"
  on users for select
  using (auth.role() = 'authenticated');

-- update own profile
drop policy if exists "users_update_self"         on users;
drop policy if exists "user updates own profile"  on users;
create policy "users_update_own_profile"
  on users for update
  using  (auth.uid() = id)
  with check (auth.uid() = id);

-- service_role can update embedding columns
drop policy if exists "service_update_users" on users;
create policy "service_update_users"
  on users for update
  using  (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

-- THREADS
-- New columns: pioneer_identity_embedding, identity_stale, sections_embedding, qa_embedding, thread_preview
-- Existing policies already cover the row via pioneer_id check.
alter table threads enable row level security;

drop policy if exists "public_read_published_threads"         on threads;
drop policy if exists "public can read published threads"     on threads;
drop policy if exists "pioneer_manage_thread"                 on threads;
drop policy if exists "pioneer can insert threads"            on threads;
drop policy if exists "pioneer can update own threads"        on threads;

-- public read: published + visible
create policy "threads_public_read"
  on threads for select
  using (status = 'published' and is_visible = true);

-- pioneer: full management of own threads
create policy "threads_pioneer_insert"
  on threads for insert
  with check (auth.uid() = pioneer_id);

create policy "threads_pioneer_update"
  on threads for update
  using  (auth.uid() = pioneer_id)
  with check (auth.uid() = pioneer_id);

create policy "threads_pioneer_delete"
  on threads for delete
  using (auth.uid() = pioneer_id);

-- service_role: can update embedding columns
drop policy if exists "service_update_threads" on threads;
create policy "service_update_threads"
  on threads for update
  using  (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

-- THREAD SECTIONS
-- Fix: was using(true) which leaked unpublished sections
-- Now mirrors thread visibility
alter table thread_sections enable row level security;

drop policy if exists "read_thread_sections"    on thread_sections;
drop policy if exists "pioneer_manage_sections" on thread_sections;
drop policy if exists "public read sections"    on thread_sections;
drop policy if exists "owner insert sections"   on thread_sections;
drop policy if exists "owner update sections"   on thread_sections;
drop policy if exists "owner delete sections"   on thread_sections;

-- read: only sections of published+visible threads OR pioneer reading their own draft
create policy "thread_sections_read"
  on thread_sections for select
  using (
    exists (
      select 1 from threads t
      where t.id = thread_sections.thread_id
        and (
          (t.status = 'published' and t.is_visible = true)
          or t.pioneer_id = auth.uid()
        )
    )
  );

create policy "thread_sections_pioneer_insert"
  on thread_sections for insert
  with check (
    exists (
      select 1 from threads t
      where t.id = thread_sections.thread_id
        and t.pioneer_id = auth.uid()
    )
  );

create policy "thread_sections_pioneer_update"
  on thread_sections for update
  using (
    exists (
      select 1 from threads t
      where t.id = thread_sections.thread_id
        and t.pioneer_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from threads t
      where t.id = thread_sections.thread_id
        and t.pioneer_id = auth.uid()
    )
  );

create policy "thread_sections_pioneer_delete"
  on thread_sections for delete
  using (
    exists (
      select 1 from threads t
      where t.id = thread_sections.thread_id
        and t.pioneer_id = auth.uid()
    )
  );

-- service_role: can write embeddings
drop policy if exists "service_update_thread_sections" on thread_sections;
create policy "service_update_thread_sections"
  on thread_sections for update
  using  (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

-- THREAD QUESTIONS
-- Consolidate duplicated policies from earlier migrations
alter table thread_questions enable row level security;

drop policy if exists "read_questions"                        on thread_questions;
drop policy if exists "insert_question"                       on thread_questions;
drop policy if exists "public read questions"                 on thread_questions;
drop policy if exists "public can read questions"             on thread_questions;
drop policy if exists "authenticated users can ask"           on thread_questions;
drop policy if exists "users can ask questions"               on thread_questions;
drop policy if exists "user can update own question"          on thread_questions;
drop policy if exists "asker or pioneer can update questions" on thread_questions;

create policy "thread_questions_public_read"
  on thread_questions for select
  using (true);

create policy "thread_questions_insert"
  on thread_questions for insert
  with check (auth.uid() = asker_id);

create policy "thread_questions_update"
  on thread_questions for update
  using (
    auth.uid() = asker_id
    or auth.uid() = (
      select pioneer_id from threads
      where threads.id = thread_questions.thread_id
    )
  );

-- service_role: write answer embeddings
drop policy if exists "service_update_thread_questions" on thread_questions;
create policy "service_update_thread_questions"
  on thread_questions for update
  using  (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

-- THREAD SKILLSETS
alter table thread_skillsets enable row level security;

drop policy if exists "read_thread_skillsets"               on thread_skillsets;
drop policy if exists "pioneer_manage_thread_skillsets"     on thread_skillsets;
drop policy if exists "public read skillsets"               on thread_skillsets;
drop policy if exists "pioneer owns skillsets"              on thread_skillsets;
drop policy if exists "public can read skillsets"           on thread_skillsets;  -- this is skillsets not thread_skillsets but check

create policy "thread_skillsets_public_read"
  on thread_skillsets for select
  using (true);

create policy "thread_skillsets_pioneer_manage"
  on thread_skillsets for all
  using (
    exists (
      select 1 from threads t
      where t.id = thread_skillsets.thread_id
        and t.pioneer_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from threads t
      where t.id = thread_skillsets.thread_id
        and t.pioneer_id = auth.uid()
    )
  );

-- SKILLSETS
alter table skillsets enable row level security;

drop policy if exists "public_read_skillsets"       on skillsets;
drop policy if exists "public can read skillsets"   on skillsets;
drop policy if exists "service manages skillsets"   on skillsets;

create policy "skillsets_public_read"
  on skillsets for select
  using (true);

create policy "skillsets_service_manage"
  on skillsets for all
  using  (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

-- USER SKILLSETS
alter table user_skillsets enable row level security;

drop policy if exists "own_user_skillsets"            on user_skillsets;
drop policy if exists "users manage own skillsets"    on user_skillsets;
drop policy if exists "service manages user skillsets" on user_skillsets;

create policy "user_skillsets_own_manage"
  on user_skillsets for all
  using  (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "user_skillsets_service_manage"
  on user_skillsets for all
  using  (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

-- REACTIONS
alter table reactions enable row level security;

drop policy if exists "own_reactions"      on reactions;
drop policy if exists "read reactions"     on reactions;
drop policy if exists "insert own reaction" on reactions;
drop policy if exists "delete own reaction" on reactions;

create policy "reactions_public_read"
  on reactions for select using (true);

create policy "reactions_insert"
  on reactions for insert
  with check (auth.uid() = user_id);

create policy "reactions_delete"
  on reactions for delete
  using (auth.uid() = user_id);

-- BOOKMARKS
alter table bookmarks enable row level security;

drop policy if exists "own_bookmarks"         on bookmarks;
drop policy if exists "read own bookmarks"    on bookmarks;
drop policy if exists "insert own bookmark"   on bookmarks;
drop policy if exists "delete own bookmark"   on bookmarks;

create policy "bookmarks_own_read"
  on bookmarks for select
  using (auth.uid() = user_id);

create policy "bookmarks_own_insert"
  on bookmarks for insert
  with check (auth.uid() = user_id);

create policy "bookmarks_own_delete"
  on bookmarks for delete
  using (auth.uid() = user_id);

-- FOLLOWS
alter table follows enable row level security;

drop policy if exists "own_follows"    on follows;
drop policy if exists "read follows"   on follows;
drop policy if exists "follow others"  on follows;
drop policy if exists "unfollow own"   on follows;

create policy "follows_public_read"
  on follows for select using (true);

create policy "follows_insert"
  on follows for insert
  with check (auth.uid() = follower_id);

create policy "follows_delete"
  on follows for delete
  using (auth.uid() = follower_id);

-- NOTIFICATIONS
alter table notifications enable row level security;

drop policy if exists "own_notifications"              on notifications;
drop policy if exists "service can insert notifications" on notifications;
drop policy if exists "system inserts notifications"   on notifications;
drop policy if exists "service inserts notifications"  on notifications;
drop policy if exists "user can read own notifications" on notifications;
drop policy if exists "user can update own notifications" on notifications;
drop policy if exists "users can view own notifications" on notifications;
drop policy if exists "users can read own notifications" on notifications;
drop policy if exists "user can update own notifications" on notifications;
drop policy if exists "users can update own notifications" on notifications;

create policy "notifications_own_read"
  on notifications for select
  using (auth.uid() = user_id);

create policy "notifications_own_update"
  on notifications for update
  using  (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- allow all inserts(for now) might need security definer after enough data is fed
create policy "notifications_insert"
  on notifications for insert
  with check (true);

-- PIONEER SCORES
alter table pioneer_scores enable row level security;

drop policy if exists "own_scores"               on pioneer_scores;
drop policy if exists "users can view scores"    on pioneer_scores;
drop policy if exists "system inserts scores only" on pioneer_scores;
drop policy if exists "service inserts scores only" on pioneer_scores;
drop policy if exists "service inserts scores"   on pioneer_scores;

-- public read for leaderboard display
create policy "pioneer_scores_public_read"
  on pioneer_scores for select
  using (true);

-- allow all inserts(for now, change later)
create policy "pioneer_scores_insert"
  on pioneer_scores for insert
  with check (true);

-- ROLES
alter table roles enable row level security;

drop policy if exists "own_roles_all"         on roles;
drop policy if exists "read_pioneer_roles"    on roles;

create policy "roles_own_manage"
  on roles for all
  using  (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "roles_pioneer_public_read"
  on roles for select
  using (
    exists (
      select 1 from threads t
      where t.pioneer_id = roles.user_id
        and t.status = 'published'
        and t.is_visible = true
    )
  );

-- ROLE SKILLSETS
alter table role_skillsets enable row level security;

drop policy if exists "own_role_skillsets"           on role_skillsets;
drop policy if exists "read_pioneer_role_skillsets"  on role_skillsets;

create policy "role_skillsets_own_manage"
  on role_skillsets for all
  using (
    exists (
      select 1 from roles r
      where r.id = role_skillsets.role_id
        and r.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from roles r
      where r.id = role_skillsets.role_id
        and r.user_id = auth.uid()
    )
  );

create policy "role_skillsets_pioneer_read"
  on role_skillsets for select
  using (
    exists (
      select 1 from roles r
      join threads t on t.pioneer_id = r.user_id
      where r.id = role_skillsets.role_id
        and t.status = 'published'
        and t.is_visible = true
    )
  );

-- GAP CONSENSUS CACHE
alter table gap_consensus_cache enable row level security;

drop policy if exists "public_read_gap_cache"       on gap_consensus_cache;
drop policy if exists "read_gap_cache"              on gap_consensus_cache;
drop policy if exists "service_insert_gap_cache"    on gap_consensus_cache;
drop policy if exists "service_update_gap_cache"    on gap_consensus_cache;
drop policy if exists "service_delete_gap_cache"    on gap_consensus_cache;

create policy "gap_cache_authenticated_read"
  on gap_consensus_cache for select
  using (auth.role() = 'authenticated');

create policy "gap_cache_service_manage"
  on gap_consensus_cache for all
  using  (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

-- RESOURCE RECOMMENDATIONS
alter table resource_recommendations enable row level security;

drop policy if exists "read_resource_recs"              on resource_recommendations;
drop policy if exists "pioneer_manage_resource_recs"    on resource_recommendations;
drop policy if exists "public can read recommendations" on resource_recommendations;
drop policy if exists "service manages recommendations" on resource_recommendations;

create policy "resource_recs_public_read"
  on resource_recommendations for select
  using (true);

create policy "resource_recs_service_manage"
  on resource_recommendations for all
  using  (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

commit;