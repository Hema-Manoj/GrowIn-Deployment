import { NextRequest } from "next/server";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { getEmbedding } from "@/lib/gemini";
import { getPublishedView as getPublicThreadsView } from "@/app/api/threads/route";
import {
  mapThreadCards,
  LearnerRPCRow,
  PioneerRPCRow,
  SearchRPCRow,
  PioneerProfileRow,
  ThreadPreviewRow,
  ReactionRow,
  UserReactionRow,
  BookmarkRow,
  UserBookmarkRow,
  QuestionCountRow,
  SkillsetRow,
  FollowRow,
} from "./discover";

async function resolveActivePersona(
  cookiePersona: string | undefined
): Promise<"learner" | "pioneer"> {
  if (cookiePersona === "learner" || cookiePersona === "pioneer") {
    return cookiePersona;
  }

  return "learner";
}

async function buildDiscoverResponse(
  supabase: ReturnType<typeof createAdminClient>,
  baseRows: Array<LearnerRPCRow | PioneerRPCRow | SearchRPCRow>,
  mode: "learner" | "pioneer" | "search",
  callerId: string | null,
  query: string | null
) {
  if (baseRows.length === 0) {
    return Response.json({
      threads: [],
      mode,
      query,
      total: 0,
    });
  }

  // Deduplicate baseRows by title to prevent duplicate listings on identical titles
  const seenTitles = new Set<string>();
  const uniqueBaseRows = baseRows.filter((row) => {
    const normalizedTitle = row.title.trim().toLowerCase();
    if (seenTitles.has(normalizedTitle)) {
      return false;
    }
    seenTitles.add(normalizedTitle);
    return true;
  });

  const threadIds = uniqueBaseRows.map((r) => r.thread_id);
  const pioneerIds = [...new Set(uniqueBaseRows.map((r) => r.pioneer_id))];

  const [
    profilesRes,
    previewsRes,
    allReactionsRes,
    userReactionsRes,
    allBookmarksRes,
    userBookmarksRes,
    questionsRes,
    skillsetsRes,
    followsRes,
  ] = await Promise.all([
    supabase
      .from("users")
      .select("id, name, avatar_url, college, college_tier, pioneer_score")
      .in("id", pioneerIds),

    supabase
      .from("threads")
      .select("id, thread_preview")
      .in("id", threadIds),

    supabase
      .from("reactions")
      .select("thread_id, type")
      .in("thread_id", threadIds),

    callerId
      ? supabase
          .from("reactions")
          .select("thread_id, type")
          .in("thread_id", threadIds)
          .eq("user_id", callerId)
      : Promise.resolve({ data: [], error: null }),

    supabase
      .from("bookmarks")
      .select("thread_id")
      .in("thread_id", threadIds),

    callerId
      ? supabase
          .from("bookmarks")
          .select("thread_id")
          .in("thread_id", threadIds)
          .eq("user_id", callerId)
      : Promise.resolve({ data: [], error: null }),

    supabase
      .from("thread_questions")
      .select("thread_id")
      .in("thread_id", threadIds),

    supabase
      .from("thread_skillsets")
      .select("thread_id, skillsets(name)")
      .in("thread_id", threadIds),

    callerId
      ? supabase
          .from("follows")
          .select("pioneer_id")
          .in("pioneer_id", pioneerIds)
          .eq("follower_id", callerId)
      : Promise.resolve({ data: [], error: null }),
  ]);

  const joinErrors = [
    profilesRes.error,
    previewsRes.error,
    allReactionsRes.error,
    userReactionsRes.error,
    allBookmarksRes.error,
    userBookmarksRes.error,
    questionsRes.error,
    skillsetsRes.error,
    followsRes.error,
  ];

  if (joinErrors.some((error) => error)) {
    throw new Error(
      `Join failed: ${joinErrors
        .filter(Boolean)
        .map((error) => error?.message)
        .filter(Boolean)
        .join("; ")}`
    );
  }

  const previews: ThreadPreviewRow[] = (previewsRes.data ?? []).map(
    (row: { id: string; thread_preview: string | null }) => ({
      thread_id: row.id,
      thread_preview: row.thread_preview,
    })
  );

  return Response.json(
    mapThreadCards(
      uniqueBaseRows,
      mode,
      (profilesRes.data ?? []) as PioneerProfileRow[],
      previews,
      (allReactionsRes.data ?? []) as ReactionRow[],
      (userReactionsRes.data ?? []) as UserReactionRow[],
      (allBookmarksRes.data ?? []) as BookmarkRow[],
      (userBookmarksRes.data ?? []) as UserBookmarkRow[],
      (questionsRes.data ?? []) as QuestionCountRow[],
      (skillsetsRes.data ?? []) as SkillsetRow[],
      (followsRes.data ?? []) as FollowRow[],
      query
    )
  );
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    const query = searchParams.get("q")?.trim() ?? null;
    const collegeTier = searchParams.get("college_tier") ?? null;
    const domain = searchParams.get("domain") ?? null;
    const limit = Math.min(parseInt(searchParams.get("limit") ?? "20"), 100);
    const offset = Math.max(parseInt(searchParams.get("offset") ?? "0"), 0);

    const authClient = await createClient();
    const {
      data: { user },
    } = await authClient.auth.getUser();
    const callerId = user?.id ?? null;
    const supabase = createAdminClient();

    const cookiePersona = req.cookies.get("growin_active_persona")?.value;
    const resolvedPersona = callerId
      ? await resolveActivePersona(cookiePersona)
      : "learner";

    let queryEmbedding: number[] | null = null;
    if (query) {
      try {
        queryEmbedding = await getEmbedding(query);
      } catch (error) {
        console.warn("Discover query embedding failed; falling back to keyword search only", error);
      }
    }

    if (query) {
      // Use strictly content-driven keyword-dominant search (fn_search_threads) for all search requests.
      // This bypasses recommendation-engine dominance when searching, ensuring highly relevant search matches
      // and providing fully native offset-based pagination out-of-the-box.
      const { data, error } = await supabase.rpc("fn_search_threads", {
        p_query: query,
        p_query_embedding: queryEmbedding,
        p_limit: limit,
        p_offset: offset,
        p_college_tier: collegeTier,
        p_domain: domain,
      });

      if (error) throw new Error(`Search failed: ${error.message}`);

      return await buildDiscoverResponse(
        supabase,
        (data ?? []) as Array<LearnerRPCRow | PioneerRPCRow | SearchRPCRow>,
        "search",
        callerId, // Pass callerId so active bookmark/reaction state maps correctly
        query
      );
    }

    if (callerId && resolvedPersona === "pioneer") {
      const { data, error } = await supabase.rpc("fn_match_by_background", {
        p_learner_id: callerId,
        p_limit: limit,
        p_college_tier: collegeTier,
        p_domain: domain,
      });

      if (error) throw new Error(`Pioneer match failed: ${error.message}`);

      return await buildDiscoverResponse(
        supabase,
        (data ?? []) as Array<LearnerRPCRow | PioneerRPCRow | SearchRPCRow>,
        "pioneer",
        callerId,
        null
      );
    }

    if (callerId && resolvedPersona === "learner") {
      const { data, error } = await supabase.rpc("match_threads_for_learner", {
        p_learner_id: callerId,
        p_limit: limit,
        p_college_tier: collegeTier,
        p_domain: domain,
      });

      if (error) throw new Error(`Learner match failed: ${error.message}`);

      return await buildDiscoverResponse(
        supabase,
        (data ?? []) as Array<LearnerRPCRow | PioneerRPCRow | SearchRPCRow>,
        "learner",
        callerId,
        null
      );
    }

    return await getPublicThreadsView(
      supabase,
      callerId,
      domain,
      collegeTier,
      null,
      limit,
      offset
    );
  } catch (err) {
    console.error("[GET /api/discover]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}