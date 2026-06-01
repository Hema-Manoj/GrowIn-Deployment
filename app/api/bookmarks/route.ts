import { NextRequest } from "next/server";
import { createAuthorizedAdminContext } from "@/lib/supabase/server";
import {
  mapBookmarks,
  BookmarkedThreadRow,
  BookmarkPioneerRow,
} from "./bookmarks";
import { ReactionType } from "@/app/api/discover/discover";

// GET /api/bookmarks
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const limit  = Math.min(parseInt(searchParams.get("limit") ?? "20"), 50);
    const offset = Math.max(parseInt(searchParams.get("offset") ?? "0"), 0);
    const { user, admin: supabase } = await createAuthorizedAdminContext();
    const userId = user.id;

    const { data: bookmarkRows, error: bmErr } = await supabase
      .from("bookmarks")
      .select(`
        thread_id,
        created_at,
        threads (
          id, title, pioneer_id, company, role,
          target_role, domain, college_tier,
          timeline_months, thread_score, freshness, thread_preview
        )
      `)
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (bmErr) throw new Error(`Bookmarks fetch failed: ${bmErr.message}`);
    if (!bookmarkRows || bookmarkRows.length === 0) {
      return Response.json({ bookmarks: [], total: 0 });
    }

    const threadIds  = bookmarkRows.map((b) => b.thread_id);
const pioneerIds = [
  ...new Set(
    bookmarkRows
      .flatMap((b) => {
        const threads = Array.isArray(b.threads) ? b.threads : [b.threads];
        return threads
          .map((t) => t?.pioneer_id)
          .filter(Boolean);
      })
  ),
];

    const [profilesRes, reactionsRes, allBookmarksRes, skillsetsRes] = await Promise.all([
      supabase
        .from("users")
        .select("id, name, avatar_url, college, college_tier, pioneer_score")
        .in("id", pioneerIds),
      supabase
        .from("reactions")
        .select("thread_id, type")
        .in("thread_id", threadIds),
      supabase
        .from("bookmarks")
        .select("thread_id")
        .in("thread_id", threadIds),
      supabase
        .from("thread_skillsets")
        .select("thread_id, skillsets(name)")
        .in("thread_id", threadIds),
    ]);

    const previews: { thread_id: string; thread_preview: string }[] = [];
    for (const b of (bookmarkRows ?? []) as unknown as { thread_id: string; threads?: unknown }[]) {
      const threadsVal = b.threads;
      let content: string | null = null;
      if (Array.isArray(threadsVal)) {
        const first = threadsVal[0] as { thread_preview?: string } | undefined;
        content = first?.thread_preview ?? null;
      } else if (threadsVal && typeof threadsVal === "object") {
        const obj = threadsVal as { thread_preview?: string };
        content = obj.thread_preview ?? null;
      }
      if (content) previews.push({ thread_id: b.thread_id, thread_preview: content });
    }

    const response = mapBookmarks(
      bookmarkRows as unknown as BookmarkedThreadRow[],
      (profilesRes.data ?? []) as BookmarkPioneerRow[],
      previews,
      (reactionsRes.data ?? []) as { thread_id: string; type: ReactionType }[],
      (allBookmarksRes.data ?? []) as { thread_id: string }[],
      (skillsetsRes.data ?? []) as {
        thread_id: string;
        skillsets: { name: string }[] | null;
      }[]
    );

    return Response.json(response);
  } catch (err) {
    console.error("[GET /api/bookmarks]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}

// POST /api/bookmarks
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { thread_id } = body;
    if (!thread_id) {
      return Response.json({ error: "thread_id is required" }, { status: 400 });
    }
    if (typeof thread_id !== 'string' || !/^[0-9a-fA-F-]{36}$/.test(thread_id)) {
      return Response.json({ error: "thread_id must be a valid UUID" }, { status: 400 });
    }
    const { user, admin: supabase } = await createAuthorizedAdminContext();
    const userId = user.id;

    const { error } = await supabase
      .from("bookmarks")
      .insert({ user_id: userId, thread_id });

    if (error) {
      if (error.code === "23505") {
        return Response.json({ success: true, already_existed: true });
      }
      throw new Error(error.message);
    }

    return Response.json({ success: true, already_existed: false });
  } catch (err) {
    console.error("[POST /api/bookmarks]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}

// DELETE /api/bookmarks
export async function DELETE(req: NextRequest) {
  try {
    const body = await req.json();
    const { thread_id } = body;
    if (!thread_id) {
      return Response.json({ error: "thread_id is required" }, { status: 400 });
    }
    if (typeof thread_id !== 'string' || !/^[0-9a-fA-F-]{36}$/.test(thread_id)) {
      return Response.json({ error: "thread_id must be a valid UUID" }, { status: 400 });
    }
    const { user, admin: supabase } = await createAuthorizedAdminContext();
    const userId = user.id;

    const { error } = await supabase
      .from("bookmarks")
      .delete()
      .eq("user_id", userId)
      .eq("thread_id", thread_id);

    if (error) throw new Error(error.message);

    return Response.json({ success: true });
  } catch (err) {
    console.error("[DELETE /api/bookmarks]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}