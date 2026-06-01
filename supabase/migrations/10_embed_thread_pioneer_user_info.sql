begin;

create extension if not exists pg_cron;

drop trigger if exists trg_threads_search_vector on threads;
drop trigger if exists trg_roles_sync_status on roles;

create or replace function fn_threads_search_vector()
returns trigger language plpgsql as $$
begin
  new.search_vector :=
    setweight(to_tsvector('english', coalesce(new.title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(new.target_role, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(new.domain, '')), 'B') ||
    setweight(to_tsvector('english',coalesce(new.thread_summary,'')),'B')||
    setweight(to_tsvector('english', coalesce(new.college, '')), 'C');
  return new;
end;
$$;

create trigger trg_threads_search_vector
  before insert or update of title, target_role, domain, college,thread_summary
  on threads
  for each row execute function fn_threads_search_vector();

-- what if end date isnt reached yet?
create or replace function fn_roles_sync_status()
returns trigger
language plpgsql
as $$
begin
  if new.end_date is not null
     and new.end_date < current_date
     and new.status = 'current'
  then
    new.status := 'past';
  end if;
  return new;
end;
$$;

create trigger trg_roles_sync_status
  before insert or update of end_date on roles
  for each row execute function fn_roles_sync_status();

--(fixed)
create or replace function fn_trg_section_embedding_changed()
returns trigger
language plpgsql
as $$
begin
  update threads
  set summary_stale = true
  where id = coalesce(new.thread_id, old.thread_id);

  return coalesce(new, old);
end;
$$;
drop trigger if exists trg_section_embedding_changed on thread_sections;

create trigger trg_section_embedding_changed_update
after update of embedding
on thread_sections
for each row
execute function fn_trg_section_embedding_changed();

--fixed
create or replace function fn_trg_answer_embedding_changed()
returns trigger
language plpgsql
as $$
begin
  update threads
  set summary_stale = true
  where id = coalesce(new.thread_id, old.thread_id);

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_answer_embedding_changed on thread_questions;

create trigger trg_answer_embedding_changed
after update of answer_embedding
on thread_questions
for each row
execute function fn_trg_answer_embedding_changed();

-- add columns to threads
alter table threads add column if not exists pioneer_snapshot_embedding vector(768);
alter table thread_skillsets add column if not exists embedding vector(768);
alter table threads add column if not exists snapshot_embedded_at timestamptz;
alter table threads add column if not exists company text;
alter table threads add column if not exists role text;
alter table threads add column if not exists thread_score numeric(10, 2) not null default 0;
alter table threads add column if not exists freshness numeric(5, 2) not null default 100;
alter table threads add column if not exists pioneer_info_embedding vector(768);

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_name = 'threads' and column_name = 'freshness_score'
  ) then
    update threads
    set freshness = least(100, greatest(0, freshness_score::numeric))
    where freshness_score is not null;

    alter table threads drop column freshness_score;
  end if;
end;
$$;

-- INDEXES
drop index if exists idx_users_context_embedding;

create index idx_threads_pioneer_snapshot_embedding
  on threads using ivfflat (pioneer_snapshot_embedding vector_cosine_ops)
  with (lists = 100);

create index idx_thread_skillsets_embedding
  on thread_skillsets using ivfflat (embedding vector_cosine_ops)
  with (lists = 100);

create index idx_thread_skillsets_pending_embed
  on thread_skillsets (thread_id)
  where embedding is null;

create index if not exists idx_threads_pending_snapshot
  on threads (published_at desc)
  where status = 'published'
    and pioneer_snapshot_embedding is null;

create index idx_threads_thread_score
  on threads (thread_score desc, freshness desc)
  where status = 'published' and is_visible = true;

create index idx_threads_freshness_update
  on threads (published_at asc)
  where status = 'published';

create index idx_threads_pioneer_info_embedding
  on threads using ivfflat (pioneer_info_embedding vector_cosine_ops)
  with (lists = 100);

create index idx_threads_company
  on threads (company)
  where company is not null;

create index idx_users_context_embedding
  on users using ivfflat (context_embedding vector_cosine_ops)
  with (lists = 100);

-- THREAD SCORE FUNCTION
create or replace function fn_compute_thread_score(p_thread_id uuid)
returns void language plpgsql as $$
declare
  v_reaction_count int;
  v_bookmark_count int;
  v_answer_count int;
begin
  select count(*) into v_reaction_count
  from reactions
  where thread_id = p_thread_id;

  select count(*) into v_bookmark_count
  from bookmarks
  where thread_id = p_thread_id;

  select count(*) into v_answer_count
  from thread_questions
  where thread_id = p_thread_id
    and pioneer_answer is not null;

  update threads
  set thread_score =
    (coalesce(v_reaction_count, 0) * 10) +
    (coalesce(v_bookmark_count, 0) * 20) +
    (coalesce(v_answer_count, 0) * 30)
  where id = p_thread_id;
end;
$$;

create or replace function fn_compute_freshness(p_created_at timestamptz)
returns numeric language sql stable as $$
  select case
    when p_created_at is null then 0
    when extract(epoch from (now() - p_created_at)) / 2592000.0 < 3  then 100
    when extract(epoch from (now() - p_created_at)) / 2592000.0 < 6  then  85
    when extract(epoch from (now() - p_created_at)) / 2592000.0 < 9  then  70
    when extract(epoch from (now() - p_created_at)) / 2592000.0 < 12 then  55
    when extract(epoch from (now() - p_created_at)) / 2592000.0 < 18 then  40
    when extract(epoch from (now() - p_created_at)) / 2592000.0 < 24 then  25
    when extract(epoch from (now() - p_created_at)) / 2592000.0 < 36 then  10
    else 0
  end::numeric;
$$;

create or replace function fn_update_all_freshness()
returns void language plpgsql as $$
begin
  update threads
  set freshness = fn_compute_freshness(published_at)
  where status = 'published';
end;
$$;

-- CORRECTED PIONEER SCORE EVENT DELTAS
create or replace function fn_score_on_thread_published()
returns trigger language plpgsql as $$
begin
  if new.status = 'published' and old.status <> 'published' then
    insert into pioneer_scores (user_id, event_type, delta, reference_id)
    values (new.pioneer_id, 'thread_published', 100, new.id);
  end if;
  return new;
end;
$$;

create or replace function fn_score_on_reaction()
returns trigger language plpgsql as $$
declare
  v_pioneer_id uuid;
begin
  select pioneer_id into v_pioneer_id
  from threads where id = new.thread_id;

  if v_pioneer_id is not null and v_pioneer_id <> new.user_id then
    insert into pioneer_scores (user_id, event_type, delta, reference_id)
    values (v_pioneer_id, 'reaction_received', 10, new.id);
  end if;

  perform fn_compute_thread_score(new.thread_id);
  return new;
end;
$$;

create or replace function fn_score_on_bookmark()
returns trigger language plpgsql as $$
declare
  v_pioneer_id uuid;
begin
  select pioneer_id into v_pioneer_id
  from threads where id = new.thread_id;

  if v_pioneer_id is not null and v_pioneer_id <> new.user_id then
    insert into pioneer_scores (user_id, event_type, delta, reference_id)
    values (v_pioneer_id, 'thread_bookmarked', 20, new.id);
  end if;

  perform fn_compute_thread_score(new.thread_id);
  return new;
end;
$$;

create or replace function fn_score_on_follow()
returns trigger language plpgsql as $$
begin
  insert into pioneer_scores (user_id, event_type, delta, reference_id)
  values (new.pioneer_id, 'follower_gained', 20, new.id);
  return new;
end;
$$;

create or replace function fn_score_on_pioneer_answer()
returns trigger language plpgsql as $$
declare
  v_pioneer_id uuid;
begin
  if new.pioneer_answer is not null and old.pioneer_answer is null then
    select t.pioneer_id into v_pioneer_id
    from threads t where t.id = new.thread_id;

    if v_pioneer_id is not null then
      insert into pioneer_scores (user_id, event_type, delta, reference_id)
      values (v_pioneer_id, 'question_answered', 30, new.id);
    end if;
  end if;
  return new;
end;
$$;

create or replace function fn_trg_thread_published_score()
returns trigger language plpgsql as $$
begin
  if new.status = 'published' and old.status <> 'published' then
    update threads
    set freshness = fn_compute_freshness(new.created_at)
    where id = new.id;
    perform fn_compute_thread_score(new.id);
  end if;
  return new;
end;
$$;
drop trigger if exists trg_thread_published_score on threads;
create trigger trg_thread_published_score
  after update of status on threads
  for each row execute function fn_trg_thread_published_score();

create or replace function fn_set_pioneer_info_embedding(
  p_thread_id uuid,
  p_embedding  vector(768)
)
returns void language plpgsql as $$
begin
  update threads
  set pioneer_info_embedding = l2_normalize(p_embedding)
  where id = p_thread_id;
end;
$$;

create or replace function fn_set_user_context_embedding(
  p_user_id uuid,
  p_embedding vector(768)
)
returns void language plpgsql as $$
begin
  update users
  set context_embedding = l2_normalize(p_embedding)
  where id = p_user_id;
end;
$$;

--fixed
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

create or replace function fn_trg_protect_snapshot_embedding()
returns trigger language plpgsql as $$
begin
  if old.pioneer_snapshot_embedding is not null
    and new.pioneer_snapshot_embedding is distinct from old.pioneer_snapshot_embedding
  then
    new.pioneer_snapshot_embedding := old.pioneer_snapshot_embedding;
    new.snapshot_embedded_at := old.snapshot_embedded_at;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_protect_snapshot_embedding on threads;
create trigger trg_protect_snapshot_embedding
  before update of pioneer_snapshot_embedding on threads
  for each row execute function fn_trg_protect_snapshot_embedding();

create or replace function fn_set_pioneer_snapshot_embedding(
  p_thread_id uuid,
  p_embedding vector(768)
)
returns void language plpgsql as $$
begin
  update threads
  set
    pioneer_snapshot_embedding = l2_normalize(p_embedding),
    snapshot_embedded_at= now()
  where id = p_thread_id;
end;
$$;

create or replace function fn_set_thread_skillset_embedding(
  p_thread_skillset_id uuid,
  p_embedding vector(768)
)
returns void language plpgsql as $$
begin
  update thread_skillsets
  set embedding = l2_normalize(p_embedding)
  where id = p_thread_skillset_id;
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
  v_snapshot_weight numeric;
  v_skill_weight numeric;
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

  if v_has_snapshot and v_skill_count > 0 then
    v_snapshot_weight := 0.70;
    v_skill_weight := 0.30;
  elsif v_has_snapshot then
    v_snapshot_weight := 1.0;
    v_skill_weight := 0.0;
  else
    v_snapshot_weight := 0.0;
    v_skill_weight := 1.0;
  end if;

  if v_skill_count > 0 then
    select avg(embedding) into v_skills_mean
    from thread_skillsets
    where thread_id = p_thread_id
      and embedding is not null;
  end if;

  if v_has_snapshot and v_skill_count > 0 then
    v_raw_embedding := (v_snapshot_vec * v_snapshot_weight) + (v_skills_mean  * v_skill_weight);
  elsif v_has_snapshot then
  v_raw_embedding := v_snapshot_vec;
  else
    v_raw_embedding := v_skills_mean;
  end if;

  if v_raw_embedding is null then return; 
  end if;

  update threads
  set pioneer_info_embedding = l2_normalize(v_raw_embedding)
  where id = p_thread_id;
end;
$$;

create or replace function fn_trg_thread_skillset_embed_changed()
returns trigger language plpgsql as $$
begin
  perform fn_update_pioneer_info_embedding(
    coalesce(new.thread_id, old.thread_id)
  );
  return coalesce(new, old);
end;
$$;
drop trigger if exists trg_thread_skillset_embed_changed on thread_skillsets;
create trigger trg_thread_skillset_embed_changed
  after insert or update of embedding or delete
  on thread_skillsets
  for each row execute function fn_trg_thread_skillset_embed_changed();

create or replace function fn_trg_snapshot_written()
returns trigger language plpgsql as $$
begin
  if new.snapshot_embedded_at is not null
    and old.snapshot_embedded_at is null
  then
    perform fn_update_pioneer_info_embedding(new.id);
  end if;
  return new;
end;
$$;
drop trigger if exists trg_snapshot_written on threads;
create trigger trg_snapshot_written
  after update of snapshot_embedded_at on threads
  for each row execute function fn_trg_snapshot_written();

--CRON SCHEDULE
select cron.schedule(
  'monthly-freshness-update',
  '0 0 1 * *',
  'SELECT fn_update_all_freshness();'
);

--GRANTS
grant execute on function fn_compute_freshness(timestamptz) to authenticated;
grant execute on function fn_set_pioneer_snapshot_embedding(uuid, vector) to service_role;
grant execute on function fn_set_thread_skillset_embedding(uuid, vector) to service_role;
grant execute on function fn_update_pioneer_info_embedding(uuid) to service_role;

--BACKFILL
select fn_update_all_freshness();
do $$
declare r record;
begin
  for r in
    select id from threads where status = 'published'
  loop
    perform fn_compute_thread_score(r.id);
  end loop;
end;
$$;

commit;