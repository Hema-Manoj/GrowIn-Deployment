-- ROW-LEVEL SECURITY (Supabase RLS)

alter table users enable row level security;
alter table threads enable row level security;
alter table thread_sections enable row level security;
alter table thread_questions enable row level security;
alter table skillsets enable row level security;
alter table user_skillsets enable row level security;
alter table thread_skillsets enable row level security;
alter table follows enable row level security;
alter table bookmarks enable row level security;
alter table reactions enable row level security;
alter table pioneer_scores enable row level security;
alter table notifications enable row level security;
alter table gap_consensus_cache enable row level security;
alter table resource_recommendations enable row level security;

-- Public read on threads (published only), skillsets, gap_consensus_cache
create policy "public_read_published_threads" on threads
  for select using (is_visible = true and status = 'published');

create policy "public_read_skillsets" on skillsets
for select using (true);

create policy "public_read_gap_cache" on gap_consensus_cache
for select using (expires_at > now());

-- Users can read / update their own row
create policy "users_read_self" on users 
for select using (auth.uid() = id);

create policy "users_update_self" on users 
for update using (auth.uid() = id);

-- Threads: pioneer can do everything; others read published only (covered above)
create policy "pioneer_manage_thread" on threads
for all using (auth.uid() = pioneer_id);

-- thread_sections: visible if parent thread is visible, editable by pioneer
create policy "read_thread_sections" on thread_sections
  for select using (
    exists (
      select 1 from threads t
      where t.id = thread_id and (t.is_visible or t.pioneer_id = auth.uid())
    )
  );
create policy "pioneer_manage_sections" on thread_sections
  for all using (
    exists (select 1 from threads t where t.id = thread_id and t.pioneer_id = auth.uid())
  );

-- thread_questions: asker or pioneer of the thread
create policy "read_questions" on thread_questions
  for select using (
    asker_id = auth.uid() or
    exists (select 1 from threads t where t.id = thread_id and t.pioneer_id = auth.uid())
  );
create policy "insert_question" on thread_questions
  for insert with check (asker_id = auth.uid());

-- Social tables: own rows only
create policy "own_follows" on follows for all using (follower_id = auth.uid());
create policy "own_bookmarks" on bookmarks for all using (user_id = auth.uid());
create policy "own_reactions" on reactions for all using (user_id = auth.uid());

-- user_skillsets / thread_skillsets
create policy "own_user_skillsets" on user_skillsets
  for all using (user_id = auth.uid());
create policy "read_thread_skillsets" on thread_skillsets
  for select using (true);
create policy "pioneer_manage_thread_skillsets" on thread_skillsets
  for all using (
    exists (select 1 from threads t where t.id = thread_id and t.pioneer_id = auth.uid())
  );

-- Scores & notifications: own rows only
create policy "own_scores" on pioneer_scores for select using (user_id = auth.uid());
create policy "own_notifications" on notifications for all using (user_id = auth.uid());

-- resource_recommendations: public read, pioneer-managed
create policy "read_resource_recs" on resource_recommendations
  for select using (true);
create policy "pioneer_manage_resource_recs" on resource_recommendations
  for all using (
    exists (select 1 from threads t where t.id = thread_id and t.pioneer_id = auth.uid())
  );