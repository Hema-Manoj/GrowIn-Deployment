begin;

-- Drop existing overloads of fn_hybrid_search
drop function if exists fn_hybrid_search(uuid, text, vector, int, text, text);
drop function if exists fn_hybrid_search(uuid, text, vector, int, int, text, text);

create or replace function fn_hybrid_search(
	p_learner_id      uuid,
	p_query           text,
	p_query_embedding vector(768) default null,
	p_limit           int  default 20,
	p_offset          int  default 0,
	p_college_tier    text default null,
	p_domain          text default null
)
returns table (
	thread_id     uuid,
	title         text,
	pioneer_id    uuid,
	target_role   text,
	domain        text,
	college_tier  college_tier_enum,
	thread_score  numeric,
	freshness     numeric,
	keyword_rank  float,
	semantic_rank float,
	final_score   float
)
language plpgsql volatile
security definer
set search_path = public
as $$
declare
	v_tsquery  tsquery;
	v_ctx      vector(768);
	v_ctx_norm vector(768);
	v_q_norm   vector(768);
	v_max      numeric;
	total_threads integer;
begin
	select count(*)
	into total_threads
	from threads t;

	if total_threads < 1000 then
		set local ivfflat.probes = 1;
	elsif total_threads < 10000 then
		set local ivfflat.probes = 5;
	else
		set local ivfflat.probes = 10;
	end if;

	if trim(coalesce(p_query, '')) = '' then return; end if;

	p_limit  := least(greatest(p_limit, 1), 100);
	p_offset := greatest(p_offset, 0);

	v_tsquery := websearch_to_tsquery('english', p_query);

	v_q_norm := case when p_query_embedding is not null
								then l2_normalize(p_query_embedding)
								else null end;

	-- learner context for background personalisation
	if p_learner_id is not null then
		select context_embedding into v_ctx
		from users where id = p_learner_id;
		v_ctx_norm := case when v_ctx is not null
										then l2_normalize(v_ctx) else null end;
	end if;

	select greatest(coalesce(max(t.thread_score), 1), 1)
	into v_max
	from threads t
	where status = 'published' and is_visible = true;

	return query
	select
		t.id,
		t.title,
		t.pioneer_id,
		t.target_role,
		t.domain,
		t.college_tier,
		t.thread_score,
		t.freshness,
		ts_rank_cd(t.search_vector, v_tsquery)::float as keyword_rank,
		-- semantic component
		case
			when v_q_norm is not null and t.sections_embedding is not null
				then (1 - (t.sections_embedding <=> v_q_norm))
			else 0.0
		end::float as semantic_rank,
		(
			-- keyword (40%)
			0.40 * ts_rank_cd(t.search_vector, v_tsquery)

			-- identity vs learner background (personalisation) (10%)
			+ case
					when v_ctx_norm is not null and t.pioneer_identity_embedding is not null
					then 0.10 * (1 - (t.pioneer_identity_embedding <=> v_ctx_norm))
					else 0.0
				end

			-- sections vs query (20%)
			+ case
					when v_q_norm is not null and t.sections_embedding is not null
					then 0.20 * (1 - (t.sections_embedding <=> v_q_norm))
					when v_q_norm is not null and t.qa_embedding is not null
					then 0.20 * (1 - (t.qa_embedding <=> v_q_norm))
					else 0.0
				end

			-- qa vs query (20%)
			+ case
					when v_q_norm is not null and t.qa_embedding is not null
					then 0.20 * (1 - (t.qa_embedding <=> v_q_norm))
					when v_q_norm is not null and t.sections_embedding is not null
					then 0.20 * (1 - (t.sections_embedding <=> v_q_norm))
					else 0.0
				end

			-- freshness (5%) and thread score (5%)
			+ 0.05 * (coalesce(t.freshness, 0) / 100.0)
			+ 0.05 * (coalesce(t.thread_score, 0) / v_max)
		)::float as final_score
	from threads t
	where t.status = 'published'
		and t.is_visible = true
		and (
			t.search_vector @@ v_tsquery
			or (
				v_q_norm is not null
				and (t.sections_embedding is not null or t.qa_embedding is not null)
			)
		)
		and (p_college_tier is null or t.college_tier::text = p_college_tier)
		and (p_domain is null or t.domain = p_domain)
	order by final_score desc
	limit p_limit
	offset p_offset;
end;
$$;

grant execute on function fn_hybrid_search(uuid,text,vector,int,int,text,text)
	to authenticated;

commit;
