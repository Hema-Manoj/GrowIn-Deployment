begin;

insert into pioneer_scores (
  user_id,
  event_type,
  delta,
  reference_id,
  created_at
)
select
  t.pioneer_id,
  'thread_published',
  100,
  t.id,
  coalesce(t.published_at, t.created_at, now())
from threads t
where t.status = 'published'
  and t.pioneer_id is not null
  and not exists (
    select 1
    from pioneer_scores ps
    where ps.user_id = t.pioneer_id
      and ps.event_type = 'thread_published'
      and ps.reference_id = t.id
  );

select fn_refresh_leaderboard();

commit;
