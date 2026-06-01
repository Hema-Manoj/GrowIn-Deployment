import { NextRequest } from "next/server";
import { triggerReEmbed, createClient, createAdminClient,createAuthorizedAdminContext } from "@/lib/supabase/server";
import {
  verifyThreadOwnership,
  mapSections,
  mapSkillsets,
  mapQuestions,
  THREAD_META_FIELDS,
  ThreadDetail,
} from "../threads";
import { ReactionType } from "@/app/api/discover/discover";

type Params = { params: Promise<{ thread_id: string }> };

const REACTION_TYPES: ReactionType[] = [
  "like", "insightful", "relatable", "saved_my_day", "must_read",
];
const emptyReactions = () =>
  Object.fromEntries(REACTION_TYPES.map((t) => [t, 0])) as Record<ReactionType, number>;

//GET/api/threads/[thread_id]
export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const { thread_id } = await params;

    // Make auth optional — use SSR auth to detect caller, admin client for reads
    const supabase = await createAdminClient();
    let callerId: string | null = null;
    try {
      const authClient = await createClient();
      const { data: { user } } = await authClient.auth.getUser();
      callerId = user?.id??null;
    } catch {
      // unauthenticated — callerId stays null, read-only access continues
    }

    const { data: thread, error: threadErr } = await supabase
      .from("threads")
      .select(
        `id, title, status, pioneer_id, company, role, target_role, target_company_type, domain,
        college_tier, timeline_months, thread_score, freshness,
        published_at, created_at, identity_stale, thread_preview, is_visible`
      )
      .eq("id", thread_id)
      .single();

    if (threadErr || !thread) {
      return Response.json({ error: "Thread not found" }, { status: 404 });
    }

    const isOwn = callerId === thread.pioneer_id;
    if ((thread.status !== "published" || !thread.is_visible) && !isOwn) {
      return Response.json({ error: "Thread not found" }, { status: 404 });
    }

    const [
      pioneerRes, sectionsRes, skillsetsRes,
      reactionsRes, userReactionRes,
      allBookmarksRes, userBookmarkRes,
      questionsRes, followRes,
    ] = await Promise.all([
      supabase.from("users")
        .select("id, name, avatar_url, college, college_tier, pioneer_score")
        .eq("id", thread.pioneer_id).single(),

      supabase.from("thread_sections")
        .select("id, thread_id, section_type, content, order_index, created_at, embedding")
        .eq("thread_id", thread_id)
        .order("order_index"),

      supabase.from("thread_skillsets")
        .select("id, skillset_id, proficiency, source, skillsets(name)")
        .eq("thread_id", thread_id),

      supabase.from("reactions")
        .select("type").eq("thread_id", thread_id),

      callerId
        ? supabase.from("reactions").select("type")
            .eq("thread_id", thread_id).eq("user_id", callerId)
        : Promise.resolve({ data: [], error: null }),

      supabase.from("bookmarks")
        .select("id", { count: "exact", head: true })
        .eq("thread_id", thread_id),

      callerId
        ? supabase.from("bookmarks").select("id", { count: "exact", head: true })
            .eq("thread_id", thread_id).eq("user_id", callerId)
        : Promise.resolve({ count: 0, error: null }),

      supabase.from("thread_questions")
        .select(`
          id, thread_id, asker_id, question,
          ai_answer, pioneer_answer,
          status, ai_answer_rating,
          created_at, updated_at, pioneer_answered_at,
          answer_embedded_at,
          users!asker_id ( id, name, avatar_url )
        `)
        .eq("thread_id", thread_id),

      callerId && !isOwn
        ? supabase.from("follows").select("id", { count: "exact", head: true })
            .eq("follower_id", callerId).eq("pioneer_id", thread.pioneer_id)
        : Promise.resolve({ count: 0, error: null }),
    ]);

    const healedQuestions = await Promise.all(
      (questionsRes.data ?? []).map(async (q: any) => {
        if (q.status === "pending" && q.ai_answer && q.ai_answer.trim()) {
          console.log(`[Self-Healing] Healing pending thread question ${q.id} to ai_answered status.`);
          const { error: healErr } = await supabase
            .from("thread_questions")
            .update({ status: "ai_answered" })
            .eq("id", q.id);
          if (!healErr) {
            q.status = "ai_answered";
          } else {
            console.error(`[Self-Healing] Failed to update status for question ${q.id}:`, healErr.message);
          }
        }
        return q;
      })
    );

    const reactions = emptyReactions();
    for (const r of (reactionsRes.data ?? []) as { type: ReactionType }[]) {
      reactions[r.type]++;
    }

    const pioneer = pioneerRes.data;
    const identityStale = Boolean((thread as unknown as { identity_stale?: boolean }).identity_stale ?? false);

    const detail: ThreadDetail = {
      id:              thread.id,
      title:           thread.title,
      status:          thread.status,
      pioneer_id:      thread.pioneer_id,
      company:         thread.company,
      role:            thread.role,
      target_role:     thread.target_role,
      target_company_type: thread.target_company_type,
      domain:          thread.domain,
      college_tier:    thread.college_tier,
      timeline_months: thread.timeline_months,
      thread_score:    Number(thread.thread_score),
      freshness:       Number(thread.freshness),
      published_at:    thread.published_at,
      created_at:      thread.created_at,
      identity_stale:  identityStale,
      thread_preview:  thread.thread_preview ?? null,
      is_visible:      thread.is_visible,
      pioneer: {
        id:            pioneer?.id ?? thread.pioneer_id,
        name:          pioneer?.name ?? "Unknown",
        avatar_url:    pioneer?.avatar_url ?? null,
        college:       pioneer?.college ?? null,
        college_tier:  pioneer?.college_tier ?? null,
        pioneer_score: Number(pioneer?.pioneer_score ?? 0),
      },
      sections:        mapSections(sectionsRes.data ?? []),
      skillsets:       mapSkillsets(skillsetsRes.data as never ?? []),
      questions:       mapQuestions(
        (healedQuestions ?? []) as never,
        callerId,
        thread.pioneer_id
      ),
      reactions: Array.isArray(userReactionRes.data)
        ? userReactionRes.data.reduce((acc: Record<ReactionType, number>, r: { type: ReactionType }) => {
            acc[r.type] = (acc[r.type] ?? 0) + 1;
            return acc;
          }, { like: 0, insightful: 0, relatable: 0, saved_my_day: 0, must_read: 0 })
        : { like: 0, insightful: 0, relatable: 0, saved_my_day: 0, must_read: 0 },
      total_reactions: Object.values(reactions).reduce((a, b) => a + b, 0),
      bookmark_count:  allBookmarksRes.count ?? 0,
      question_count:  (healedQuestions ?? []).length,
    };

    if (callerId) {
      detail.user_state = {
        has_bookmarked:  (userBookmarkRes.count ?? 0) > 0,
        reaction:        (userReactionRes.data?.[0] as { type: ReactionType } | undefined)?.type ?? null,
        follows_pioneer: (followRes.count ?? 0) > 0,
        is_own:          isOwn,
      };
    }

    return Response.json(detail);
  } catch (err) {
    console.error("[GET /api/threads/[thread_id]]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}

// PATCH /api/threads/[thread_id] — update metadata
export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const { thread_id } = await params;
    const body          = await req.json();
    const { user, admin: supabase } = await createAuthorizedAdminContext();

    await verifyThreadOwnership(supabase, thread_id, user.id);

    const update: Record<string, unknown> = {};
    for (const key of THREAD_META_FIELDS) {
      if (key in body) update[key] = body[key];
    }

    if ("status" in body) {
      const s = body.status;
      if (!["draft", "published", "archived"].includes(s)) {
        return Response.json({ error: "Invalid status" }, { status: 400 });
      }
      update.status = s;
      update.is_visible = s === "published";
    }

    if (Object.keys(update).length === 0) {
      return Response.json({ error: "No patchable fields provided" }, { status: 400 });
    }

    const collegeTier = update.college_tier as string | null | undefined;
    if (collegeTier !== undefined && collegeTier !== null) {
      if (!["tier1", "tier2", "tier3"].includes(String(collegeTier))) {
        return Response.json({ error: "Invalid college_tier" }, { status: 400 });
      }
    }

    const { data, error } = await supabase
      .from("threads")
      .update(update)
      .eq("id", thread_id)
      .select(
        "id, title, status, target_role, target_company_type, domain, company, role, college_tier, timeline_months"
      )
      .single();

    if (error) throw new Error(error.message);

    if ((data as { status?: string } | null)?.status === "published") await triggerReEmbed(thread_id);

    return Response.json(data);
  } catch (err: unknown) {
    const e = err as Error & { status?: number };
    return Response.json({ error: e.message }, { status: e.status ?? 500 });
  }
}

//DELETE /api/threads/[thread_id]
export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const { thread_id } = await params;
    const { admin: supabase } = await createAuthorizedAdminContext();

    const { data: thread, error: threadErr } = await supabase
      .from("threads")
      .select("id, status")
      .eq("id", thread_id)
      .single();

    if (threadErr || !thread) return Response.json({ error: "Thread not found" }, { status: 404 });

    const { error } = await supabase
      .from("threads")
      .update({ status: "archived", is_visible: false })
      .eq("id", thread_id);

    if (error) throw new Error(error.message);

    return Response.json({ success: true, status: "archived" });
  } catch (err: unknown) {
    const e = err as Error & { status?: number };
    return Response.json({ error: e.message }, { status: e.status ?? 500 });
  }
}