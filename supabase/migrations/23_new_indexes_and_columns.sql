begin;

alter table users
  add column if not exists goal_text          text
    check (goal_text is null or char_length(goal_text) between 20 and 300),
  add column if not exists goal_embedding     vector(768),
  add column if not exists goal_embedding_stale boolean not null default true,

alter table threads
  add column if not exists pioneer_identity_embedding vector(768),
  add column if not exists identity_stale             boolean not null default true,
  add column if not exists sections_embedding         vector(768),
  add column if not exists qa_embedding               vector(768),
  add column if not exists thread_preview             text;

create index if not exists idx_users_goal_embedding
  on users using ivfflat (goal_embedding vector_cosine_ops)
  with (lists = 10)
  where goal_embedding is not null;

create index if not exists idx_users_context_embedding_v2
  on users using ivfflat (context_embedding vector_cosine_ops)
  with (lists = 10)
  where context_embedding is not null;

create index if not exists idx_threads_pioneer_identity_embedding
  on threads using ivfflat (pioneer_identity_embedding vector_cosine_ops)
  with (lists = 10)
  where pioneer_identity_embedding is not null;

create index if not exists idx_threads_sections_embedding
  on threads using ivfflat (sections_embedding vector_cosine_ops)
  with (lists = 10)
  where sections_embedding is not null;

create index if not exists idx_threads_qa_embedding
  on threads using ivfflat (qa_embedding vector_cosine_ops)
  with (lists = 10)
  where qa_embedding is not null;

create index if not exists idx_users_goal_stale
  on users (id, updated_at desc)
  where goal_embedding_stale = true;

create index if not exists idx_threads_identity_stale
  on threads (id, published_at desc)
  where identity_stale = true and status = 'published';

create index if not exists idx_thread_sections_pending_embed
  on thread_sections (thread_id)
  where embedding is null;

create index if not exists idx_thread_questions_pending_embed
  on thread_questions (thread_id)
  where answer_embedding is null
    and pioneer_answer is not null;

commit;