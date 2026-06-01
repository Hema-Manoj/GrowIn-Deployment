begin;

create or replace function match_threads_for_learner(
  p_learner_id uuid,
  p_limit int default 20,
  p_college_tier text default null,
  p_domain text default null
)
returns table (
  thread_id uuid,
  title text,
  pioneer_id uuid,
  company text,
  role text,
  target_role text,
  domain text,
  college_tier college_tier_enum,
  timeline_months int,
  thread_score numeric,
  freshness numeric,
  similarity float,
  final_score float,
  embedding_source text
)
language plpgsql
stable
as $$
declare
  v_context_embedding vector(768);
  v_normalized_embedding vector(768);
  v_max_score numeric;
begin
  select u.context_embedding
  into v_context_embedding
  from users u
  where u.id = p_learner_id;
  if v_context_embedding is null then
    raise exception
      'user % has no context_embedding. run /api/embed-user first.',
      p_learner_id;
  end if;
  v_normalized_embedding := l2_normalize(v_context_embedding);
  select max(t.thread_score)
  into v_max_score
  from threads t
  where t.status = 'published'
    and t.is_visible = true;
  v_max_score := greatest(coalesce(v_max_score, 1), 1);
  return query
  select
    t.id,
    t.title,
    t.pioneer_id,
    t.company,
    t.role,
    t.target_role,
    t.domain,
    t.college_tier,
    t.timeline_months,
    t.thread_score,
    t.freshness,
    (
      1 - (
        t.pioneer_info_embedding <=>
        v_normalized_embedding
      )
    )::float as similarity,
    (
      (
        1 - (
          t.pioneer_info_embedding <=>
          v_normalized_embedding
        )
      ) * 0.42
      +
      (
        case
          when t.thread_overview_embedding is not null then
            (
              1 - (
                t.thread_overview_embedding <=>
                v_normalized_embedding
              )
            )
          else
            (
              1 - (
                t.summary_embedding <=>
                v_normalized_embedding
              )
            )
        end
      ) * 0.18
      +
      (coalesce(t.freshness, 0) / 100.0) * 0.2
      +
      (coalesce(t.thread_score, 0) / v_max_score) * 0.2
    )::float as final_score,
    case
      when t.thread_overview_embedding is not null
        then 'overview'
      else 'summary_pool'
    end as embedding_source
  from threads t
  where t.status = 'published'
    and t.is_visible = true
    and (
      p_college_tier is null
      or t.college_tier::text = p_college_tier
    )
    and (
      p_domain is null
      or t.domain = p_domain
    )
    and (
      t.pioneer_info_embedding is not null
      or t.thread_overview_embedding is not null
      or t.summary_embedding is not null
    )
  order by final_score desc
  limit p_limit;
end;
$$;

alter table skillsets
enable row level security;

alter table user_skillsets
enable row level security;

drop policy if exists "public can read skillsets"
on skillsets;

drop policy if exists "service manages skillsets"
on skillsets;

drop policy if exists "users read own skillsets"
on user_skillsets;

drop policy if exists "users manage own skillsets"
on user_skillsets;

drop policy if exists "service manages user skillsets"
on user_skillsets;

create policy "public can read skillsets"
on skillsets
for select
using (true);

create policy "service manages skillsets"
on skillsets
for all
using (
  auth.role() = 'service_role'
)
with check (
  auth.role() = 'service_role'
);

create policy "users manage own skillsets"
on user_skillsets
for all
using (
  auth.uid() = user_id
)
with check (
  auth.uid() = user_id
);

create policy "service manages user skillsets"
on user_skillsets
for all
using (
  auth.role() = 'service_role'
)
with check (
  auth.role() = 'service_role'
);

create or replace function fn_trg_protect_snapshot_embedding()
returns trigger
language plpgsql
as $$
begin
  if auth.role() = 'service_role' then
    return new;
  end if;
  if old.pioneer_snapshot_embedding is not null
    and new.pioneer_snapshot_embedding is distinct from old.pioneer_snapshot_embedding
  then
    new.pioneer_snapshot_embedding := old.pioneer_snapshot_embedding;
    new.snapshot_embedded_at := old.snapshot_embedded_at;
  end if;

  return new;
end;
$$;

create or replace function fn_reset_pioneer_snapshot_embedding(
  p_thread_id uuid
)
returns void
language plpgsql
as $$
begin
  update threads
  set
    pioneer_snapshot_embedding = null,
    snapshot_embedded_at = null
  where id = p_thread_id;
end;
$$;

grant execute on function fn_reset_pioneer_snapshot_embedding(uuid)
to service_role;

revoke execute on function fn_set_pioneer_snapshot_embedding(uuid, vector)
from authenticated;

drop trigger if exists trg_notify_on_answer
on thread_questions;

create or replace function fn_on_pioneer_answer()
returns trigger
language plpgsql
as $$
declare
  v_pioneer_id uuid;
begin
  if new.pioneer_answer is not null
    and old.pioneer_answer is null
  then
    update threads
    set summary_stale = true
    where id = new.thread_id;
    select pioneer_id
    into v_pioneer_id
    from threads
    where id = new.thread_id;
    if new.asker_id is not null then
      insert into notifications (
        user_id,
        actor_id,
        type,
        reference_id,
        payload,
        created_at
      )
      values (
        new.asker_id,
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

    -- award pioneer score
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
      )
      on conflict do nothing;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_pioneer_answer
on thread_questions;

create trigger trg_pioneer_answer
after update of pioneer_answer
on thread_questions
for each row
when (
  old.pioneer_answer is distinct from new.pioneer_answer
)
execute function fn_on_pioneer_answer();

drop function if exists fn_mark_summary_fresh(uuid);

drop function if exists fn_mark_summary_fresh(uuid, text);

create or replace function fn_mark_summary_fresh(
  p_thread_id uuid,
  p_summary_model text default 'claude-sonnet-4-20250514'
)
returns void
language sql
as $$
  update threads
  set
    summary_stale = false,
    summary_generated_at = now(),
    summary_model = p_summary_model
  where id = p_thread_id;
$$;

grant execute on function fn_mark_summary_fresh(uuid, text)
to service_role;

grant execute on function fn_search_threads(
  text,
  int,
  int,
  text,
  text
)
to authenticated;

create or replace function fn_users_pending_embedding(
  p_limit int default 50
)
returns table (
  user_id uuid,
  domain text,
  college text,
  college_tier college_tier_enum,
  target_role text
)
language sql
stable
as $$
  select
    u.id,
    u.domain,
    u.college,
    u.college_tier,
    u.target_role
  from users u
  where u.context_embedding_stale = true
  order by u.created_at desc
  limit p_limit;
$$;

grant execute on function fn_users_pending_embedding(int)
to service_role;

analyze reactions;
analyze bookmarks;
analyze follows;
analyze pioneer_scores;
analyze users;
analyze roles;
analyze skillsets;
analyze user_skillsets;

commit;