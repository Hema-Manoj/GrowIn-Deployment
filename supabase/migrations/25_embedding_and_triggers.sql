begin;

-- USER BACKGROUND STALE
-- Fires when college, college_tier, city change on users or when roles / user_skillsets are inserted/updated/deleted
create or replace function fn_trg_user_background_changed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update users
  set context_embedding_stale = true
  where id = coalesce(new.id, old.id, new.user_id, old.user_id);
  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_user_profile_changed on users;
create trigger trg_user_profile_changed
  after update of college, college_tier, city
  on users
  for each row
  when (
    old.college       is distinct from new.college or
    old.college_tier  is distinct from new.college_tier or
    old.city          is distinct from new.city
  )
  execute function fn_trg_user_background_changed();

drop trigger if exists trg_user_roles_changed on roles;
create trigger trg_user_roles_changed
  after insert or update or delete
  on roles
  for each row
  execute function fn_trg_user_background_changed();

drop trigger if exists trg_user_skills_changed on user_skillsets;
create trigger trg_user_skills_changed
  after insert or update or delete
  on user_skillsets
  for each row
  execute function fn_trg_user_background_changed();

-- USER GOAL STALE
-- Fires when target_role or domain change on users
create or replace function fn_trg_user_aspiration_changed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update users
  set goal_embedding_stale = true
  where id = new.id;
  return new;
end;
$$;

drop trigger if exists trg_user_aspiration_changed on users;
create trigger trg_user_aspiration_changed
  after update of target_role, domain
  on users
  for each row
  when (
    old.target_role is distinct from new.target_role or
    old.domain      is distinct from new.domain
  )
  execute function fn_trg_user_aspiration_changed();

-- THREAD IDENTITY STALE
-- Fires once when thread status → 'published' identity_stale already defaults to true on insert
create or replace function fn_trg_mark_identity_stale()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'published' and old.status <> 'published' then
    update threads
    set identity_stale = true
    where id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_thread_published_identity on threads;
create trigger trg_thread_published_identity
  after update of status
  on threads
  for each row
  execute function fn_trg_mark_identity_stale();

-- SECTION CONTENT → null embedding (signals Edge Fn to re-embed)
create or replace function fn_trg_section_content_changed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.content is distinct from old.content then
    new.embedding := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_section_content_changed on thread_sections;
create trigger trg_section_content_changed
  before update of content
  on thread_sections
  for each row
  execute function fn_trg_section_content_changed();

-- SECTION EMBEDDING WRITTEN → recompute sections pool
create or replace function fn_trg_section_embed_pool()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform fn_update_sections_pool(
    coalesce(new.thread_id, old.thread_id)
  );
  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_section_embed_pool on thread_sections;
create trigger trg_section_embed_pool
  after insert or update of embedding or delete
  on thread_sections
  for each row
  execute function fn_trg_section_embed_pool();

-- ANSWER CONTENT → null embedding (signals Edge Fn to re-embed)
create or replace function fn_trg_answer_content_changed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.pioneer_answer is distinct from old.pioneer_answer then
    new.answer_embedding    := null;
    new.answer_embedded_at  := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_answer_content_changed on thread_questions;
create trigger trg_answer_content_changed
  before update of pioneer_answer
  on thread_questions
  for each row
  execute function fn_trg_answer_content_changed();

-- ANSWER EMBEDDING WRITTEN → recompute QA pool
create or replace function fn_trg_answer_embed_pool()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform fn_update_qa_pool(
    coalesce(new.thread_id, old.thread_id)
  );
  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_answer_embed_pool on thread_questions;
create trigger trg_answer_embed_pool
  after insert or update of answer_embedding or delete
  on thread_questions
  for each row
  execute function fn_trg_answer_embed_pool();

-- QUESTION CREATED → null answer embedding (defensive)
-- fn_on_question_created already exists and handles summary_stale update it to also handle the new qa pool
create or replace function fn_on_question_created()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.answer_embedding   := null;
  new.answer_embedded_at := null;
  return new;
end;
$$;

drop trigger if exists trg_question_created on thread_questions;
create trigger trg_question_created
  before insert
  on thread_questions
  for each row
  execute function fn_on_question_created();

commit;