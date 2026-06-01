begin;

create index if not exists idx_notifications_feed
on notifications (user_id, created_at desc);

--leaderboard
create materialized view leaderboard_mv as
select
  user_id,
  coalesce(sum(delta), 0)::numeric as total_score
from pioneer_scores
group by user_id;

create unique index if not exists leaderboard_mv_user_id_idx
on leaderboard_mv(user_id);

create index if not exists leaderboard_mv_score_idx
on leaderboard_mv(total_score desc);

create or replace function fn_leaderboard_with_me(
  p_user_id uuid,
  p_limit int default 20
)
returns table (
  user_id uuid,
  total_score numeric,
  rank int,
  is_me boolean
)
language sql
stable
as $$
  with ranked as (
    select
      lm.user_id,
      lm.total_score,
      dense_rank() over (
        order by lm.total_score desc, lm.user_id
      )::int as rank
    from leaderboard_mv lm
  ),
  top_users as (
    select *
    from ranked
    order by rank
    limit greatest(p_limit, 1)
  ),
  me_row as (
    select *
    from ranked
    where user_id = p_user_id
  )
  select
    t.user_id,
    t.total_score,
    t.rank,
    (t.user_id = p_user_id) as is_me
  from (
    select * from top_users
    union all
    select *
    from me_row
    where not exists (
      select 1
      from top_users
      where user_id = p_user_id
    )
  ) t
  order by t.rank, t.user_id;
$$;

create or replace function fn_refresh_leaderboard()
returns void
language plpgsql
as $$
begin
  refresh materialized view concurrently leaderboard_mv;
end;
$$;

do $$
declare
  v_job_id bigint;
begin
  select jobid
  into v_job_id
  from cron.job
  where jobname = 'leaderboard-refresh';

  if v_job_id is not null then
    perform cron.unschedule(v_job_id);
  end if;
end $$;

select cron.schedule(
  'leaderboard-refresh',
  '0 * * * *',
  $$select fn_refresh_leaderboard();$$
);

-- Q/A 
create or replace function fn_on_question_created()
returns trigger
language plpgsql
as $$
begin
  update threads
  set summary_stale = true
  where id = new.thread_id;
  new.answer_embedding := null;
  new.answer_embedded_at := null;
  return new;
end;
$$;
drop trigger if exists trg_question_created on thread_questions;
create trigger trg_question_created
before insert on thread_questions
for each row
execute function fn_on_question_created();

create or replace function fn_set_ai_answer(
  p_question_id uuid,
  p_answer text
)
returns void
language plpgsql
as $$
begin
  update thread_questions
  set
    ai_answer = p_answer,
    updated_at = now()
  where id = p_question_id;
end;
$$;

create or replace function fn_on_question_escalated()
returns trigger
language plpgsql
as $$
declare
  v_pioneer_id uuid;
begin
  if new.status = 'escalated'
     and coalesce(old.status, '') <> 'escalated' then
    select pioneer_id
    into v_pioneer_id
    from threads
    where id = new.thread_id;
    if v_pioneer_id is not null then
      insert into notifications (
        user_id,
        actor_id,
        type,
        reference_id,
        payload,
        created_at
      )
      values (
        v_pioneer_id,
        new.asker_id,
        'question_escalated',
        new.thread_id,
        jsonb_build_object(
          'question_id', new.id,
          'question', new.question
        ),
        now()
      );
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_question_escalated on thread_questions;
create trigger trg_question_escalated
after update of status
on thread_questions
for each row
when (old.status is distinct from new.status)
execute function fn_on_question_escalated();

create or replace function fn_set_pioneer_answer(
  p_question_id uuid,
  p_answer text
)
returns void
language plpgsql
as $$
begin
  update thread_questions
  set
    pioneer_answer = p_answer,
    pioneer_answered_at = now(),
    status = 'answered',
    updated_at = now()
  where id = p_question_id;
end;
$$;

create or replace function fn_on_pioneer_answer()
returns trigger
language plpgsql
as $$
declare
  v_asker_id uuid;
  v_pioneer_id uuid;
begin
  if new.pioneer_answer is not null
     and old.pioneer_answer is null then
    update threads
    set summary_stale = true
    where id = new.thread_id;
    v_asker_id := new.asker_id;
    select pioneer_id
    into v_pioneer_id
    from threads
    where id = new.thread_id;
    if v_asker_id is not null then
      insert into notifications (
        user_id,
        actor_id,
        type,
        reference_id,
        payload,
        created_at
      )
      values (
        v_asker_id,
        v_pioneer_id,
        'pioneer_answered',
        new.thread_id,
        jsonb_build_object(
          'question_id', new.id,
          'thread_id', new.thread_id
        ),
        now()
      );
    end if;
    if v_pioneer_id is not null then
      insert into pioneer_scores (
        user_id,
        event_type,
        delta,
        reference_id,
        created_at
      )
      values (
        v_pioneer_id,
        'question_answered',
        30,
        new.id,
        now()
      );
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_pioneer_answer on thread_questions;
create trigger trg_pioneer_answer
after update of pioneer_answer
on thread_questions
for each row
when (
  old.pioneer_answer is distinct from new.pioneer_answer
)
execute function fn_on_pioneer_answer();

create or replace function fn_mark_question_resolved(
  p_question_id uuid
)
returns void
language plpgsql
as $$
begin
  update thread_questions
  set
    status = 'answered',
    updated_at = now()
  where id = p_question_id;
end;
$$;

create or replace function fn_build_question_embedding_payload(
  p_question_id uuid
)
returns text
language sql
stable
as $$
  select concat_ws(
    ' | ',
    t.title,
    tq.question,
    coalesce(tq.ai_answer, ''),
    coalesce(tq.pioneer_answer, ''),
    coalesce(t.domain, ''),
    coalesce(t.target_role, '')
  )
  from thread_questions tq
  join threads t
    on t.id = tq.thread_id
  where tq.id = p_question_id;
$$;

create or replace function fn_set_question_embedding(
  p_question_id uuid,
  p_embedding vector(768)
)
returns void
language plpgsql
as $$
begin
  update thread_questions
  set
    answer_embedding = l2_normalize(p_embedding),
    answer_embedded_at = now(),
    updated_at = now()
  where id = p_question_id;
end;
$$;

create or replace function fn_trg_question_embedding_stale()
returns trigger
language plpgsql
as $$
begin
  new.answer_embedding := null;
  new.answer_embedded_at := null;
  return new;
end;
$$;
drop trigger if exists trg_question_embedding_stale
on thread_questions;
create trigger trg_question_embedding_stale
before update of ai_answer, pioneer_answer
on thread_questions
for each row
execute function fn_trg_question_embedding_stale();

create unique index if not exists idx_pioneer_scores_dedupe
on pioneer_scores(user_id, event_type, reference_id);

create index if not exists idx_thread_questions_thread_id
on thread_questions(thread_id);

create index if not exists idx_thread_questions_status
on thread_questions(status);

create index if not exists idx_pioneer_scores_user_id
on pioneer_scores(user_id);

--RLS
alter table pioneer_scores enable row level security;

create policy "users can view scores"
on pioneer_scores
for select
using (true);

create policy "system inserts scores only"
on pioneer_scores
for insert
with check (auth.role() = 'service_role');

alter table thread_questions enable row level security;
alter table notifications enable row level security;

create policy "public can read questions"
on thread_questions
for select
using (true);

create policy "users can ask questions"
on thread_questions
for insert
with check (auth.uid() = asker_id);

create policy "asker or pioneer can update questions"
on thread_questions
for update
using (
  auth.uid() = asker_id
  or auth.uid() = (
    select pioneer_id from threads
    where threads.id = thread_questions.thread_id
  )
);

create policy "system inserts notifications"
on notifications
for insert
with check (auth.role() = 'service_role');

alter table threads enable row level security;

create policy "public can read published threads"
on threads
for select
using (status = 'published' and is_visible = true);

create policy "users can update own notifications"
on notifications
for update
using (auth.uid() = user_id);

create policy "users can view own notifications"
on notifications
for select
using (auth.uid() = user_id);

commit;