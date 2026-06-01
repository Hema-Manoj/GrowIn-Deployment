begin;

alter type question_status add value if not exists 'escalated';
alter type question_status add value if not exists 'answered';

alter type notification_type add value if not exists 'reaction_received';
alter type notification_type add value if not exists 'bookmark_added';
alter type notification_type add value if not exists 'followed_you';
alter type notification_type add value if not exists 'question_escalated';
alter type notification_type add value if not exists 'pioneer_answered';

alter table thread_questions
add column if not exists updated_at timestamptz not null default now();

drop index if exists idx_thread_skillsets_gap;

drop trigger if exists trg_score_on_pioneer_answer on thread_questions;
drop trigger if exists trg_notify_new_follower on follows;
drop trigger if exists trg_notify_on_answer on thread_questions;
drop trigger if exists trg_notify_question_answered on thread_questions;

create trigger trg_section_embedding_changed_insert
after insert on thread_sections
for each row
execute function fn_trg_section_embedding_changed();

select cron.schedule(
  'purge-gap-cache',
  '0 2 * * *',
  $$delete from gap_consensus_cache where expires_at < now();$$
);

create or replace function fn_mark_summary_fresh(p_thread_id uuid)
returns void
language sql
as $$
  update threads
  set
    summary_stale = false,
    summary_generated_at = now()
  where id = p_thread_id;
$$;

alter table users
add column if not exists context_embedding_stale boolean not null default true;

update users
set context_embedding_stale = false
where context_embedding is not null;

create or replace function fn_update_user_context_embedding(
  p_user_id uuid
)
returns void
language plpgsql
as $$
begin
  update users
  set context_embedding_stale = true
  where id = p_user_id;
end;
$$;

create or replace function fn_set_user_context_embedding(
  p_user_id uuid,
  p_embedding vector(768)
)
returns void
language plpgsql
as $$
begin
  update users
  set
    context_embedding = l2_normalize(p_embedding),
    context_embedding_stale = false
  where id = p_user_id;
end;
$$;

create or replace function fn_thread_questions_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger trg_thread_questions_updated_at
before update on thread_questions
for each row
execute function fn_thread_questions_updated_at();

do $$
declare
  v_job_id bigint;
begin
  select jobid
  into v_job_id
  from cron.job
  where jobname = 'purge-gap-cache';

  if v_job_id is not null then
    perform cron.unschedule(v_job_id);
  end if;
end;
$$;

select cron.schedule(
  'purge-gap-cache',
  '0 2 * * *',
  $$delete from gap_consensus_cache where expires_at < now();$$
);

drop policy if exists "users can read own context embedding" on users;

create policy "read own bookmarks"
on bookmarks
for select
using (auth.uid() = user_id);

create policy "insert own bookmark"
on bookmarks
for insert
with check (auth.uid() = user_id);

create policy "delete own bookmark"
on bookmarks
for delete
using (auth.uid() = user_id);

grant execute on function fn_set_ai_answer(uuid, text)
to service_role;

grant execute on function fn_set_pioneer_answer(uuid, text)
to service_role;

grant execute on function fn_set_question_embedding(uuid, vector)
to service_role;

grant execute on function fn_threads_pending_summary(int)
to service_role;

grant execute on function fn_thread_summary_payload(uuid)
to service_role;

grant execute on function fn_refresh_leaderboard()
to service_role;

grant execute on function fn_update_all_freshness()
to service_role;

grant execute on function fn_mark_summary_fresh(uuid)
to service_role;

grant execute on function fn_set_user_context_embedding(uuid, vector)
to service_role;

grant execute on function fn_build_user_context_payload(uuid)
to service_role;

grant execute on function fn_build_user_context_payload(uuid)
to authenticated;

grant execute on function fn_mark_summary_fresh(uuid)
to service_role;

commit;