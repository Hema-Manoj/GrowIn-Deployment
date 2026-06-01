-- Changes: threads cleanup + weighted mean-pool + answer embeddings

-- TABLE ALTERATIONS
drop index if exists idx_thread_sections_embed;
drop index if exists idx_threads_context_embedding;
drop index if exists idx_users_context_embedding;

alter table threads drop column if exists thread_summary;
alter table threads drop column if exists context_embedding;

alter table threads
  add column thread_summary text,
  add column summary_embedding vector(768),
  add column summary_model text,
  add column summary_generated_at timestamptz,
  add column summary_stale boolean not null default true;

alter table thread_questions
  add column if not exists answer_embedding vector(768),
  add column if not exists answer_embedded_at timestamptz;

alter table users
  alter column context_embedding type vector(768)
  using context_embedding::vector(768);

-- INDEXES
create index idx_thread_sections_embed on thread_sections using ivfflat (embedding vector_cosine_ops) with (lists = 100);

create index idx_threads_summary_embedding on threads using ivfflat (summary_embedding vector_cosine_ops) with (lists = 100);
create index idx_threads_pending_embedding on threads (id) where status = 'published' and summary_embedding is null;
create index idx_threads_summary_stale on threads (id, published_at desc) where status = 'published' and summary_stale = true;

create index idx_tq_pending_answer_embed on thread_questions (thread_id) where pioneer_answer is not null and answer_embedding is null;

create index idx_users_context_embedding on users using ivfflat (context_embedding vector_cosine_ops) with (lists = 100);

-- WEIGHTED MEAN-POOL FUNCTION(80:20)
create or replace function fn_update_summary_embedding(p_thread_id uuid)
returns void language plpgsql as $$
declare
  v_section_count int;
  v_answer_count int;
  v_result vector(768);
begin
  select count(*) into v_section_count from thread_sections where thread_id = p_thread_id and embedding is not null;

  select count(*) into v_answer_count from thread_questions where thread_id = p_thread_id and answer_embedding is not null;

  if v_section_count = 0 and v_answer_count = 0 then update threads set summary_embedding = null where id = p_thread_id;
  return;
  end if;

  select sum(weighted_embedding) into v_result
  from (
    select
      case
        when v_answer_count = 0
          then embedding * (1.0 / v_section_count)
          else embedding * (0.8 / v_section_count)
      end as weighted_embedding
    from thread_sections where thread_id = p_thread_id and embedding is not null

    union all

    select
      case
        when v_section_count = 0
          then answer_embedding * (1.0 / v_answer_count)
          else answer_embedding * (0.2 / v_answer_count)
      end as weighted_embedding
    from thread_questions where thread_id = p_thread_id and answer_embedding is not null
  ) weighted_sources;

  update threads
  set
    summary_embedding = l2_normalize(v_result),
    summary_stale = true
  where id = p_thread_id;
end;
$$;

-- TRIGGER: section embedding changes → repool
create or replace function fn_trg_section_embedding_changed()
returns trigger language plpgsql as $$
begin
  perform fn_update_summary_embedding(
    coalesce(new.thread_id, old.thread_id)
  );
  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_section_embedding_changed on thread_sections;

create trigger trg_section_embedding_changed
  after insert or update of embedding or delete on thread_sections
  for each row execute function fn_trg_section_embedding_changed();

-- TRIGGER: answer embedding changes → repool
create or replace function fn_trg_answer_embedding_changed()
returns trigger language plpgsql as $$
begin
  perform fn_update_summary_embedding(
    coalesce(new.thread_id, old.thread_id)
  );
  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_answer_embedding_changed on thread_questions;

create trigger trg_answer_embedding_changed
  after insert or update of answer_embedding or delete on thread_questions
  for each row execute function fn_trg_answer_embedding_changed();

-- TRIGGER: thread published → pool existing sections
create or replace function fn_trg_thread_published_embed()
returns trigger language plpgsql as $$
begin
  if new.status = 'published' and old.status <> 'published' then
    perform fn_update_summary_embedding(new.id);
    update threads set summary_stale = false where id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_thread_published_embed on threads;

create trigger trg_thread_published_embed
  after update of status on threads
  for each row execute function fn_trg_thread_published_embed();

-- TRIGGER: section content changed → invalidate summary text
create or replace function fn_trg_section_content_changed()
returns trigger language plpgsql as $$
begin
  if new.content is distinct from old.content then update threads set summary_stale = true where id = new.thread_id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_section_content_changed on thread_sections;

create trigger trg_section_content_changed
  after update of content on thread_sections
  for each row execute function fn_trg_section_content_changed();

create or replace function fn_trg_answer_content_changed()
returns trigger language plpgsql as $$
begin
  if new.pioneer_answer is distinct from old.pioneer_answer then
    update threads
    set summary_stale = true
    where id = new.thread_id;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_answer_content_changed on thread_questions;

create trigger trg_answer_content_changed
  after update of pioneer_answer on thread_questions
  for each row execute function fn_trg_answer_content_changed();

-- TRIGGER: section deleted
create or replace function fn_trg_section_deleted()
returns trigger language plpgsql as $$
begin
  update threads
  set summary_stale = true
  where id = old.thread_id;

  return old;
end;
$$;

drop trigger if exists trg_section_deleted on thread_sections;

create trigger trg_section_deleted
  after delete on thread_sections
  for each row execute function fn_trg_section_deleted();

-- TRIGGER: answer deleted
create or replace function fn_trg_answer_deleted()
returns trigger language plpgsql as $$
begin
  update threads
  set summary_stale = true
  where id = old.thread_id;

  return old;
end;
$$;

drop trigger if exists trg_answer_deleted on thread_questions;

create trigger trg_answer_deleted
  after delete on thread_questions
  for each row execute function fn_trg_answer_deleted();

-- HELPER: Edge Function payload for thread_summary generation
create or replace function fn_thread_summary_payload(p_thread_id uuid)
returns jsonb language sql stable as $$
  select jsonb_build_object(
    'thread_id', t.id,
    'title', t.title,
    'target_role', t.target_role,
    'domain', t.domain,
    'college_tier', t.college_tier,
    'timeline_months', t.timeline_months,

    'pioneer', jsonb_build_object(
      'id', u.id,
      'college', u.college,
      'college_tier', u.college_tier,
      'domain', u.domain,
      'city', u.city
    ),

    'sections', (
      select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'type', ts.section_type,
            'content', ts.content
          )
          order by ts.order_index
        ),
        '[]'::jsonb
      )
      from thread_sections ts
      where ts.thread_id = t.id
    ),

    'pioneer_answers', (
      select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'question', tq.question,
            'answer', tq.pioneer_answer
          )
          order by tq.pioneer_answered_at
        ),
        '[]'::jsonb
      )
      from thread_questions tq
      where tq.thread_id = t.id
        and tq.pioneer_answer is not null
    ),

    'skillsets', (
      select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'name', s.name,
            'proficiency', tsk.proficiency,
            'source', tsk.source
          )
        ),
        '[]'::jsonb
      )
      from thread_skillsets tsk
      join skillsets s on s.id = tsk.skillset_id
      where tsk.thread_id = t.id
    )
  )
  from threads t
  join users u on u.id = t.pioneer_id
  where t.id = p_thread_id;
$$;

-- HELPER: queue for Edge Function (stale summaries)
create or replace function fn_threads_pending_summary(p_limit int default 50)
returns table (
  thread_id uuid,
  pioneer_id uuid,
  title text,
  summary_model text,
  summary_generated_at timestamptz
) language sql stable as $$
  select id, pioneer_id, title, summary_model, summary_generated_at
  from threads
  where status = 'published'
    and summary_embedding is not null
    and (
      summary_stale = true
      or summary_generated_at is null
      or summary_model is null
    )
  order by published_at desc
  limit p_limit;
$$;

-- BACKFILL
do $$
declare r record;
begin
  for r in
    select distinct t.id
    from threads t
    left join thread_sections ts
      on ts.thread_id = t.id
    left join thread_questions tq
      on tq.thread_id = t.id
    where t.status = 'published'
      and (
        ts.embedding is not null
        or tq.answer_embedding is not null
      )
      and t.summary_embedding is null
  loop
    perform fn_update_summary_embedding(r.id);
  end loop;
end;
$$;