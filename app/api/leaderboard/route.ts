import { NextRequest } from "next/server";
import { createAuthorizedAdminContext } from "@/lib/supabase/server";
import {
  mapLeaderboard,
  LeaderboardRPCRow,
  UserProfileRow,
  ThreadCountRow,
  FollowerCountRow,
} from "./leaderboard";
export async function GET(req: NextRequest) {
  
  try {
    const { user, admin: supabase } = await createAuthorizedAdminContext();
    const userId = user.id;
    const { searchParams } = new URL(req.url);
    const filter ="all_time";
    const limit  = Math.min(parseInt(searchParams.get("limit") ?? "20"), 50);

    const rpcName = "fn_leaderboard_with_me";

    // Ensure ranks are computed from the latest ledger state.
    // If refresh fails, continue with current MV rather than hard-failing the endpoint.
    const { error: refreshErr } = await supabase.rpc("fn_refresh_leaderboard");
    if (refreshErr) {
      console.warn("[GET /api/leaderboard] refresh failed, using current MV:", refreshErr.message);
    }

    const { data: rankRows, error: rankErr } = await supabase
      .rpc(rpcName, { p_user_id: userId, p_limit: limit });

    if (rankErr) throw new Error(`Leaderboard RPC failed: ${rankErr.message}`);
    if (!rankRows || rankRows.length === 0) {
      return Response.json({
        entries: [],
        filter,
        my_rank: null,
        my_score: null,
      });
    }

    const userIds = rankRows.map((r: LeaderboardRPCRow) => r.user_id);

    const { data: profiles, error: profileErr } = await supabase
      .from("users")
      .select("id, name, avatar_url, college, college_tier, domain")
      .in("id", userIds);

    if (profileErr) throw new Error(`Profile fetch failed: ${profileErr.message}`);

    const { data: threadData, error: threadErr } = await supabase
      .from("threads")
      .select("pioneer_id")
      .in("pioneer_id", userIds)
      .eq("status", "published")
      .eq("is_visible", true);

    if (threadErr) throw new Error(`Thread count failed: ${threadErr.message}`);

    const threadCountMap = new Map<string, number>();
    for (const row of threadData ?? []) {
      threadCountMap.set(
        row.pioneer_id,
        (threadCountMap.get(row.pioneer_id) ?? 0) + 1
      );
    }
    const threadCounts: ThreadCountRow[] = Array.from(threadCountMap.entries()).map(
      ([pioneer_id, count]) => ({ pioneer_id, count })
    );

    const { data: followData, error: followErr } = await supabase
      .from("follows")
      .select("pioneer_id")
      .in("pioneer_id", userIds);

    if (followErr) throw new Error(`Follower count failed: ${followErr.message}`);

    const followerCountMap = new Map<string, number>();
    for (const row of followData ?? []) {
      followerCountMap.set(
        row.pioneer_id,
        (followerCountMap.get(row.pioneer_id) ?? 0) + 1
      );
    }
    const followerCounts: FollowerCountRow[] = Array.from(followerCountMap.entries()).map(
      ([pioneer_id, count]) => ({ pioneer_id, count })
    );

    const response = mapLeaderboard(
      rankRows as LeaderboardRPCRow[],
      (profiles ?? []) as UserProfileRow[],
      threadCounts,
      followerCounts,
      filter
    );

    return Response.json(response);

  } catch (err) {
    console.error("[GET /api/leaderboard]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}
