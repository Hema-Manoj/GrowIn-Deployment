import { createAuthorizedAdminContext, createClient, createAdminClient } from "@/lib/supabase/server";
import {
  mapPioneerScore,
  ScoreEventRow,
  LeaderboardRow,
  ThreadRefRow,
  QuestionRefRow,
  ReactionRefRow,
  BookmarkRefRow,
  FollowRefRow,
  UserRefRow,
} from "./pioneer_score";

export async function GET() {
  try {
    // optional auth: allow anonymous reads (return empty/default pioneer score for anon)
    const ssr = await createClient();
    const { data: { user } } = await ssr.auth.getUser();
    const supabase = createAdminClient();

    if (!user) {
      // no user: return an empty pioneer score response
      const empty = mapPioneerScore(
        0,
        0,
        null,
        [],
        new Map<string, string>(),
        new Map<string, { question: string; thread_id: string }>(),
        new Map<string, string>(),
        new Map<string, string>(),
        new Map<string, string>(),
        new Map<string, UserRefRow>()
      );
      return Response.json(empty);
    }

    const [eventsRes, userRes, rankRes, weeklyRes] = await Promise.all([

      supabase
        .from("pioneer_scores")
        .select("id, event_type, delta, reference_id, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),

      supabase
        .from("users")
        .select("pioneer_score")
        .eq("id", user.id)
        .single(),

      supabase
        .rpc("fn_leaderboard_with_me", {
          p_user_id: user.id,
          p_limit:   100,
        }),

      supabase
        .from("pioneer_scores")
        .select("delta")
        .eq("user_id", user.id)
        .gte("created_at", new Date(
          Date.now() - 7 * 24 * 60 * 60 * 1000
        ).toISOString()),
    ]);

    if (eventsRes.error) throw new Error(`Events fetch failed: ${eventsRes.error.message}`);
    if (userRes.error)   throw new Error(`User fetch failed: ${userRes.error.message}`);

    const events: ScoreEventRow[] = (eventsRes.data ?? []) as ScoreEventRow[];
    const totalScore = Number(userRes.data?.pioneer_score ?? 0);

    const weeklyScore = (weeklyRes.data ?? []).reduce(
      (sum: number, row: { delta: number }) => sum + Number(row.delta),
      0
    );

    const myLeaderboardRow = (rankRes.data ?? []).find(
      (r: LeaderboardRow) => r.is_me
    ) as LeaderboardRow | undefined;
    const rank = myLeaderboardRow?.rank ?? null;

    const threadPublishedIds:  string[] = [];
    const questionAnsweredIds: string[] = [];
    const reactionIds:         string[] = [];
    const bookmarkIds:         string[] = [];
    const followIds:           string[] = [];

    for (const e of events) {
      if (!e.reference_id) continue;
      switch (e.event_type) {
        case "thread_published":
        case "thread_unpublished":
          threadPublishedIds.push(e.reference_id);
          break;

        case "question_answered":
          questionAnsweredIds.push(e.reference_id);
          break;

        case "reaction_received":
        case "reaction_removed":
          reactionIds.push(e.reference_id);
          break;

        case "thread_bookmarked":
          bookmarkIds.push(e.reference_id);
          break;

        case "follower_gained":
        case "follower_lost":
          followIds.push(e.reference_id);
          break;
      }
    }

    const [
      questionsRes,
      reactionsRes,
      bookmarksRes,
      followsRes,
    ] = await Promise.all([
      questionAnsweredIds.length > 0
        ? supabase
            .from("thread_questions")
            .select("id, question, thread_id")
            .in("id", questionAnsweredIds)
        : Promise.resolve({ data: [], error: null }),

      reactionIds.length > 0
        ? supabase
            .from("reactions")
            .select("id, thread_id")
            .in("id", reactionIds)
        : Promise.resolve({ data: [], error: null }),

      bookmarkIds.length > 0
        ? supabase
            .from("bookmarks")
            .select("id, thread_id")
            .in("id", bookmarkIds)
        : Promise.resolve({ data: [], error: null }),

      followIds.length > 0
        ? supabase
            .from("follows")
            .select("id, follower_id")
            .in("id", followIds)
        : Promise.resolve({ data: [], error: null }),
    ]);

    const reactionRows  = (reactionsRes.data  ?? []) as ReactionRefRow[];
    const bookmarkRows  = (bookmarksRes.data  ?? []) as BookmarkRefRow[];
    const questionRows  = (questionsRes.data  ?? []) as QuestionRefRow[];
    const followRows    = (followsRes.data    ?? []) as FollowRefRow[];

    const indirectThreadIds = [
      ...reactionRows.map((r) => r.thread_id),
      ...bookmarkRows.map((b) => b.thread_id),
      ...questionRows.map((q) => q.thread_id),
    ].filter(Boolean);

    const allThreadIds = [
      ...new Set([
        ...threadPublishedIds,
        ...indirectThreadIds,
      ]),
    ];

    const followerIds = [
      ...new Set(followRows.map((f) => f.follower_id)),
    ];

    const [allThreadsRes, followersRes] = await Promise.all([
      allThreadIds.length > 0
        ? supabase
            .from("threads")
            .select("id, title")
            .in("id", allThreadIds)
        : Promise.resolve({ data: [], error: null }),

      followerIds.length > 0
        ? supabase
            .from("users")
            .select("id, name, avatar_url")
            .in("id", followerIds)
        : Promise.resolve({ data: [], error: null }),
    ]);

    const threadMap = new Map<string, string>(
      ((allThreadsRes.data ?? []) as ThreadRefRow[]).map((t) => [t.id, t.title])
    );

    const questionMap = new Map<string, { question: string; thread_id: string }>(
      questionRows.map((q) => [q.id, { question: q.question, thread_id: q.thread_id }])
    );

    const reactionMap = new Map<string, string>(
      reactionRows.map((r) => [r.id, r.thread_id])
    );

    const bookmarkRefMap = new Map<string, string>(
      bookmarkRows.map((b) => [b.id, b.thread_id])
    );

    const followMap = new Map<string, string>(
      followRows.map((f) => [f.id, f.follower_id])
    );

    const userMap = new Map<string, UserRefRow>(
      ((followersRes.data ?? []) as UserRefRow[]).map((u) => [u.id, u])
    );

    const response = mapPioneerScore(
      totalScore,
      weeklyScore,
      rank,
      events,
      threadMap,
      questionMap,
      reactionMap,
      bookmarkRefMap,
      followMap,
      userMap
    );

    return Response.json(response);

  } catch (err) {
    console.error("[GET /api/users/me/pioneer_score]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}