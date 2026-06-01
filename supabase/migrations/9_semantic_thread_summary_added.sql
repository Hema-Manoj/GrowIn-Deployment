-- Add threads.thread_overview_embedding
alter table threads
  add column if not exists thread_overview_embedding vector(768);

create index idx_threads_thread_overview_embedding
  on threads using ivfflat (thread_overview_embedding vector_cosine_ops)
  with (lists = 100)
  where thread_overview_embedding is not null;

create index idx_threads_pending_overview_embedding
  on threads (status, published_at desc)
  where thread_overview_embedding is null
    and summary_embedding is not null;

create or replace function fn_set_thread_overview_embedding(
  p_thread_id uuid,
  p_embedding vector(768)
)
returns void language plpgsql as $$
begin
  update threads
  set thread_overview_embedding = l2_normalize(p_embedding)
  where id = p_thread_id;
end;
$$;

create or replace function fn_update_summary_embedding(p_thread_id uuid)
returns void language plpgsql as $$
declare
  v_section_count int;
  v_answer_count int;
  v_raw_embedding vector(768);
begin
  select count(*) into v_section_count
  from thread_sections
  where thread_id = p_thread_id and embedding is not null;

  select count(*) into v_answer_count
  from thread_questions
  where thread_id = p_thread_id and answer_embedding is not null;

  if v_section_count = 0 and v_answer_count = 0 then
    update threads set summary_embedding = null where id = p_thread_id;
    return;
  end if;

  select sum(weighted_embedding) into v_raw_embedding
  from (
    select
      case
        when v_answer_count = 0
          then embedding * (1.0 / v_section_count)
          else embedding * (0.8 / v_section_count)
      end as weighted_embedding
    from thread_sections
    where thread_id = p_thread_id and embedding is not null

    union all

    select
      case
        when v_section_count = 0
          then answer_embedding * (1.0 / v_answer_count)
          else answer_embedding * (0.2 / v_answer_count)
      end as weighted_embedding
    from thread_questions
    where thread_id = p_thread_id and answer_embedding is not null
  ) weighted_sources;

  update threads
  set
    summary_embedding = l2_normalize(v_raw_embedding),
    summary_stale = true
  where id = p_thread_id;
end;
$$;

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
      or thread_overview_embedding is null
    )
  order by published_at desc
  limit p_limit;
$$;