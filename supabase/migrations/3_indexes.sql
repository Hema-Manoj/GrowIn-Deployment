-- INDEXES

-- users
create index idx_users_college_tier on users (college_tier);
create index idx_users_domain on users (domain);
create index idx_users_target_role on users (target_role);
create index idx_users_pioneer_score on users (pioneer_score desc);
create index idx_users_context_embedding on users using ivfflat (context_embedding vector_cosine_ops) with (lists = 100);

-- threads
create index idx_threads_pioneer_id on threads (pioneer_id);
create index idx_threads_college_tier on threads (college_tier);
create index idx_threads_domain on threads (domain);
create index idx_threads_target_role on threads (target_role);
create index idx_threads_published_at on threads (published_at desc);
create index idx_threads_search_vector on threads using gin (search_vector);

-- thread_sections
create index idx_thread_sections_thread on thread_sections (thread_id, order_index);
create index idx_thread_sections_embed on thread_sections using ivfflat (embedding vector_cosine_ops) with (lists = 100);

-- thread_questions
create index idx_tq_thread_id on thread_questions (thread_id);
create index idx_tq_asker_id on thread_questions (asker_id);
create index idx_tq_status on thread_questions (status);

-- skillsets
create index idx_skillsets_name_trgm on skillsets using gin (name gin_trgm_ops);

-- user_skillsets
create index idx_user_skillsets_user on user_skillsets (user_id);
create index idx_user_skillsets_skill on user_skillsets (skillset_id);

-- thread_skillsets
create index idx_thread_skillsets_thread on thread_skillsets (thread_id);
create index idx_thread_skillsets_skill on thread_skillsets (skillset_id);
create index idx_thread_skillsets_gap on thread_skillsets (skillset_id) where is_gap = true;

-- follows
create index idx_follows_follower on follows (follower_id);
create index idx_follows_pioneer on follows (pioneer_id);

-- bookmarks
create index idx_bookmarks_user on bookmarks (user_id);
create index idx_bookmarks_thread on bookmarks (thread_id);

-- reactions
create index idx_reactions_thread on reactions (thread_id);

-- pioneer_scores
create index idx_pioneer_scores_user on pioneer_scores (user_id, created_at desc);

-- notifications
create index idx_notifications_user_unread on notifications (user_id, read) where read = false;

-- resource_recommendations
create index idx_resource_rec_thread on resource_recommendations (thread_id);
create index idx_resource_rec_skillset on resource_recommendations (skillset_id);

-- gap_consensus_cache
create index idx_gap_cache_expires on gap_consensus_cache (expires_at);