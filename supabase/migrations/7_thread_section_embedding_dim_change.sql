-- Change in dimensions according to Gemini free tier api requirement
drop index if exists idx_thread_sections_embed;

alter table thread_sections
  alter column embedding type vector(768)
  using null;

alter table threads
add column context_embedding vector(768);

create index idx_thread_sections_embed
  on thread_sections using ivfflat (embedding vector_cosine_ops)
  with (lists = 100);