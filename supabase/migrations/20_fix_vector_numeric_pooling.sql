begin;

create or replace function fn_update_summary_embedding(p_thread_id uuid)
returns void language plpgsql as $$
declare
  v_section_count int;
  v_answer_count int;
  v_section_avg vector(768);
  v_answer_avg vector(768);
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

  select avg(embedding) into v_section_avg
  from thread_sections
  where thread_id = p_thread_id and embedding is not null;

  select avg(answer_embedding) into v_answer_avg
  from thread_questions
  where thread_id = p_thread_id and answer_embedding is not null;

  if v_section_avg is not null and v_answer_avg is not null then
    select avg(vec) into v_raw_embedding
    from (
      select v_section_avg as vec from generate_series(1, 4)
      union all
      select v_answer_avg as vec from generate_series(1, 1)
    ) weighted_sources;
  elsif v_section_avg is not null then
    v_raw_embedding := v_section_avg;
  else
    v_raw_embedding := v_answer_avg;
  end if;

  update threads
  set
    summary_embedding = l2_normalize(v_raw_embedding),
    summary_stale = true
  where id = p_thread_id;
end;
$$;

create or replace function fn_update_pioneer_info_embedding(p_thread_id uuid)
returns void language plpgsql as $$
declare
  v_skill_count int;
  v_has_snapshot boolean;
  v_snapshot_vec vector(768);
  v_skills_mean vector(768);
  v_raw_embedding vector(768);
begin
  select
    (pioneer_snapshot_embedding is not null),
    pioneer_snapshot_embedding
  into v_has_snapshot, v_snapshot_vec
  from threads
  where id = p_thread_id;

  select count(*) into v_skill_count
  from thread_skillsets
  where thread_id = p_thread_id
    and embedding is not null;

  if not v_has_snapshot and v_skill_count = 0 then
    return;
  end if;

  if v_skill_count > 0 then
    select avg(embedding) into v_skills_mean
    from thread_skillsets
    where thread_id = p_thread_id
      and embedding is not null;
  end if;

  if v_has_snapshot and v_skill_count > 0 then
    select avg(vec) into v_raw_embedding
    from (
      select v_snapshot_vec as vec from generate_series(1, 7)
      union all
      select v_skills_mean as vec from generate_series(1, 3)
    ) weighted_sources;
  elsif v_has_snapshot then
    v_raw_embedding := v_snapshot_vec;
  else
    v_raw_embedding := v_skills_mean;
  end if;

  if v_raw_embedding is null then
    return;
  end if;

  update threads
  set pioneer_info_embedding = l2_normalize(v_raw_embedding)
  where id = p_thread_id;
end;
$$;

commit;