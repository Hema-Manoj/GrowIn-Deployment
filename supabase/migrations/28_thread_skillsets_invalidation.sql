-- Fix: null all section embeddings for that thread so the Edge Function re-embeds them with the updated payload.
-- Pool recomputation follows automatically via the existing trg_section_embed_pool trigger on thread_sections.
begin;

create or replace function fn_trg_thread_skillsets_changed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_thread_id uuid;
begin
  v_thread_id := coalesce(
    new.thread_id,
    old.thread_id
  );

  if v_thread_id is null then
    return coalesce(new, old);
  end if;

  -- null all section embeddings for this thread
  -- trg_section_embed_pool fires on each update and
  -- recomputes the pool → sections_embedding becomes null
  -- until Edge Fn writes fresh embeddings
  update thread_sections
  set embedding = null
  where thread_id = v_thread_id
    and embedding is not null;

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_thread_skillsets_changed on thread_skillsets;
create trigger trg_thread_skillsets_changed
  after insert or update or delete
  on thread_skillsets
  for each row
  execute function fn_trg_thread_skillsets_changed();

grant execute on function fn_trg_thread_skillsets_changed()
  to service_role;

commit;