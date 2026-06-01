-- backfill
-- Mark all existing data stale so Edge Functions pick it up.
-- Recompute sections/qa pools from any existing embeddings.
begin;

-- USERS: mark all context + goal stale
-- Edge Functions will poll fn_users_pending_context and fn_users_pending_goal and reembed everyone
update users
set context_embedding_stale = true;

update users
set goal_embedding_stale = true
where target_role is not null;

-- THREADS: mark all published threads identity_stale
-- Edge Function embed-pioneer-identity will pick them up via fn_threads_pending_identity
update threads
set identity_stale = true
where status = 'published';

-- THREAD PREVIEW: generate from first section content
-- Display-only truncated string, no embedding needed Set for all published threads that have sections
update threads t
set thread_preview = left(
  (
    select ts.content
    from thread_sections ts
    where ts.thread_id = t.id
      and ts.content is not null
    order by ts.order_index
    limit 1
  ),
  280
)
where t.status = 'published'
  and t.thread_preview is null;

-- SECTIONS POOL: recompute sections_embedding from existing thread_sections.embedding values where they exist
do $$
declare
  r record;
  v_count int := 0;
begin
  for r in
    select distinct ts.thread_id
    from thread_sections ts
    join threads t on t.id = ts.thread_id
    where ts.embedding is not null
      and t.status = 'published'
  loop
    perform fn_update_sections_pool(r.thread_id);
    v_count := v_count + 1;
  end loop;
  raise notice 'sections pool recomputed for % threads', v_count;
end;
$$;

-- QA POOL: recompute qa_embedding from existing thread_questions.answer_embedding values where they exist
do $$
declare
  r record;
  v_count int := 0;
begin
  for r in
    select distinct tq.thread_id
    from thread_questions tq
    join threads t on t.id = tq.thread_id
    where tq.answer_embedding is not null
      and tq.pioneer_answer is not null
      and t.status = 'published'
  loop
    perform fn_update_qa_pool(r.thread_id);
    v_count := v_count + 1;
  end loop;
  raise notice 'qa pool recomputed for % threads', v_count;
end;
$$;

-- NULL OUT section embeddings where content has changed since the embedding was written (conservative: null all
-- section embeddings so Edge Fn reembeds cleanly with new type-prefix payload format)

update thread_sections
set embedding = null
where embedding is not null;

-- After nulling, rerun pool cleanup so sections_embedding is also nulled (no inputs → null pool)
do $$
declare
  r record;
begin
  for r in
    select distinct thread_id
    from thread_sections
  loop
    perform fn_update_sections_pool(r.thread_id);
  end loop;
end;
$$;

-- NULL OUT answer embeddings to force reembed with new nlp payload format
update thread_questions
set
  answer_embedding   = null,
  answer_embedded_at = null
where answer_embedding is not null
  and pioneer_answer is not null;

-- recompute qa pools (will all become null since embeddings nulled)
do $$
declare
  r record;
begin
  for r in
    select distinct thread_id
    from thread_questions
    where pioneer_answer is not null
  loop
    perform fn_update_qa_pool(r.thread_id);
  end loop;
end;
$$;

-- FRESHNESS: update all published threads
select fn_update_all_freshness();

-- THREAD SCORES: recompute for all published threads
do $$
declare
  r record;
  v_count int := 0;
begin
  for r in
    select id from threads where status = 'published'
  loop
    perform fn_compute_thread_score(r.id);
    v_count := v_count + 1;
  end loop;
  raise notice 'thread scores recomputed for % threads', v_count;
end;
$$;

-- LEADERBOARD: refresh materialized view
refresh materialized view concurrently leaderboard_mv;

analyze threads;
analyze thread_sections;
analyze thread_questions;
analyze users;
analyze user_skillsets;
analyze roles;
analyze pioneer_scores;
analyze notifications;

commit;