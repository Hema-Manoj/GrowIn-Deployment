import { NextRequest } from "next/server";
import { createAuthorizedAdminContext } from "@/lib/supabase/server";
import { mapFollows, FollowedPioneerRow } from "./follows";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const limit = Math.min(parseInt(searchParams.get("limit") ?? "20"), 50);
    const offset = Math.max(parseInt(searchParams.get("offset") ?? "0"), 0);
    // allow public reads by passing `user_id` param or by being authenticated
    const userParam = searchParams.get("user_id");
    let targetFollowerId: string | null = null;

    const authClient = await import("@/lib/supabase/server").then(m => m.createClient());
    const { data: { user } } = await authClient.auth.getUser();
    targetFollowerId = userParam ?? user?.id ?? null;

    const supabase = await import("@/lib/supabase/server").then(m => m.createAdminClient());

    if (!targetFollowerId) {
      return Response.json({ error: "user_id query parameter or authentication required" }, { status: 400 });
    }

    const { data: followRows, error: followErr } = await supabase
      .from("follows")
      .select(`
        pioneer_id,
        created_at,
        users!follows_pioneer_id_fkey (
          id, name, avatar_url, college,
          college_tier, domain, target_role, pioneer_score
        )
      `)
      .eq("follower_id", targetFollowerId)
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (followErr) throw new Error(`Follows fetch failed: ${followErr.message}`);
    if (!followRows || followRows.length === 0) {
      return Response.json({ following: [], total: 0 });
    }

    const pioneerIds = followRows.map((f) => f.pioneer_id);

    const { data: threadData, error: threadErr } = await supabase
      .from("threads")
      .select("pioneer_id")
      .in("pioneer_id", pioneerIds)
      .eq("status", "published")
      .eq("is_visible", true);

    if (threadErr) throw new Error(`Thread count failed: ${threadErr.message}`);

    const threadCountMap = new Map<string, number>();
    for (const t of threadData ?? []) {
      threadCountMap.set(t.pioneer_id, (threadCountMap.get(t.pioneer_id) ?? 0) + 1);
    }
    const threadCounts = Array.from(threadCountMap.entries()).map(
      ([pioneer_id, count]) => ({ pioneer_id, count })
    );

    const response = mapFollows(
      followRows as unknown as FollowedPioneerRow[],
      threadCounts
    );

    return Response.json(response);
  } catch (err) {
    console.error("[GET /api/follows]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const { pioneer_id, follower_id } = await req.json();
    if (!pioneer_id) {
      return Response.json({ error: "pioneer_id is required" }, { status: 400 });
    }
    if (typeof pioneer_id !== 'string' || !/^[0-9a-fA-F-]{36}$/.test(pioneer_id)) {
      return Response.json({ error: "pioneer_id must be a valid UUID" }, { status: 400 });
    }

    if (follower_id && (typeof follower_id !== 'string' || !/^[0-9a-fA-F-]{36}$/.test(follower_id))) {
      return Response.json({ error: "follower_id must be a valid UUID" }, { status: 400 });
    }

    const { user, admin: supabase } = await createAuthorizedAdminContext();

    // Optional follower_id in payload must match authenticated user.
    if (follower_id && follower_id !== user.id) {
      return Response.json({ error: "follower_id does not match authenticated user" }, { status: 403 });
    }

    if (user.id === pioneer_id) {
      return Response.json({ error: "Cannot follow yourself" }, { status: 400 });
    }

    const { error } = await supabase
      .from("follows")
      .insert({ follower_id: user.id, pioneer_id });

    if (error) {
      if (error.code === "23505") {
        return Response.json({ success: true, already_existed: true });
      }
      if (error.code === "23514") {
        return Response.json({ error: "Cannot follow yourself" }, { status: 400 });
      }
      throw new Error(error.message);
    }

    return Response.json({ success: true, already_existed: false });
  } catch (err) {
    console.error("[POST /api/follows]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}

// DELETE /api/follows — unfollow a pioneer
export async function DELETE(req: NextRequest) {
  try {
    const { pioneer_id } = await req.json();
    if (!pioneer_id) {
      return Response.json({ error: "pioneer_id is required" }, { status: 400 });
    }
    if (typeof pioneer_id !== 'string' || !/^[0-9a-fA-F-]{36}$/.test(pioneer_id)) {
      return Response.json({ error: "pioneer_id must be a valid UUID" }, { status: 400 });
    }

    const { user, admin: supabase } = await createAuthorizedAdminContext();

    const { error } = await supabase
      .from("follows")
      .delete()
      .eq("follower_id", user.id)
      .eq("pioneer_id", pioneer_id);

    if (error) throw new Error(error.message);

    return Response.json({ success: true });
  } catch (err) {
    console.error("[DELETE /api/follows]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}