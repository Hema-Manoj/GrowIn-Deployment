/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest } from "next/server";
import { createAdminClient, createAuthorizedAdminContext, createClient } from "@/lib/supabase/server";
import {
  mapPublishedThreads,
  mapDraftCard,
  PublishedThreadRow,
  DraftThreadRow,
  MineResponse,
  OwnPublishedThreadCard,
  DraftThreadCard,
  emptyReactions,
} from "./threads";
import { ReactionType, CollegeTier } from "@/app/api/discover/discover";
import type { PostgrestResponse } from "@supabase/supabase-js";

// ── GET /api/threads
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    const view        = searchParams.get("view") === "mine" ? "mine" : "published";
    const domain      = searchParams.get("domain")       ?? null;
    const collegeTier = searchParams.get("college_tier") ?? null;
    const targetRole  = searchParams.get("target_role")  ?? null;
    const limit       = Math.min(parseInt(searchParams.get("limit")  ?? "20"), 50);
    const offset      = Math.max(parseInt(searchParams.get("offset") ?? "0"),   0);

    const authClient = await createClient();
    const { data: { user } } = await authClient.auth.getUser();
    const callerId = user?.id ?? null;
    const supabase = createAdminClient();

    if (view === "mine" && !callerId) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (view === "mine") {
      return await getMineView(supabase, callerId!, limit, offset);
    }

    return await getPublishedView(
      supabase, callerId, domain, collegeTier, targetRole, limit, offset
    );

  } catch (err) {
    console.error("[GET /api/threads]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}

export async function getPublishedView(
  supabase:    Awaited<ReturnType<typeof createAdminClient>>,
  callerId:    string | null,
  domain:      string | null,
  collegeTier: string | null,
  targetRole:  string | null,
  limit:       number,
  offset:      number
) {
  let query = supabase
    .from("threads")
    .select(
      "id, title, pioneer_id, company, role, target_role, " +
      "target_company_type, domain, college_tier, timeline_months, thread_score, freshness, published_at, thread_preview"
    )
    .eq("status",     "published")
    .eq("is_visible", true)
    .order("published_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (domain)      query = query.eq("domain", domain);
  if (collegeTier) query = query.eq("college_tier", collegeTier);
  if (targetRole) query = query.ilike("target_role", `%${targetRole}%`);

const threadsRes = (await query) as PostgrestResponse<PublishedThreadRow[] | PublishedThreadRow[][]>;
if (threadsRes.error) throw new Error(threadsRes.error.message);

const raw = threadsRes.data ?? [];

const threads: PublishedThreadRow[] = Array.isArray(raw) && raw.length > 0 && Array.isArray(raw[0])
  ? (raw as unknown as PublishedThreadRow[][]).flat()
  : (raw as unknown as PublishedThreadRow[]);

if (threads.length === 0) {
  return Response.json({ threads: [], total: 0, view: "published" });
}

  const threadIds  = threads.map((t) => t.id);
  const pioneerIds = [...new Set(threads.map((t) => t.pioneer_id))];

  const [
    profilesRes,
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

  const errors = [
    profilesRes.error,
    allReactionsRes.error, allBookmarksRes.error,
    questionsRes.error,   skillsetsRes.error,
  ].filter(Boolean);
  if (errors.length > 0) throw new Error(errors[0]!.message);

  const previews = threads.map((thread) => ({
    thread_id: thread.id,
    thread_preview: thread.thread_preview ?? null,
  }));

  const skillsets = (skillsetsRes.data ?? []).map((s: any) => ({
  thread_id: String(s.thread_id),
  skillsets:
    Array.isArray(s.skillsets) && s.skillsets.length > 0
      ? { name: String(s.skillsets[0].name) }
      : null,
  }));

  const response = mapPublishedThreads(
    threads                          as PublishedThreadRow[],
    (profilesRes.data ?? [])         as { id: string; name: string; avatar_url: string | null; college: string | null; college_tier: CollegeTier | null; pioneer_score: number }[],
    previews,
    (allReactionsRes.data  ?? [])    as { thread_id: string; type: ReactionType }[],
    (userReactionsRes.data ?? [])    as { thread_id: string; type: ReactionType }[],
    (allBookmarksRes.data  ?? [])    as { thread_id: string }[],
    (userBookmarksRes.data ?? [])    as { thread_id: string }[],
    (questionsRes.data     ?? [])    as { thread_id: string }[],
    skillsets,
    (followsRes.data       ?? [])    as { pioneer_id: string }[],
    callerId
  );

  return Response.json(response);
}

async function getMineView(
  supabase: Awaited<ReturnType<typeof createAdminClient>>,
  userId:   string,
  limit:    number,
  offset:   number
) {
  const ownRes = (await supabase
    .from("threads")
    .select(
      "id, title, status, pioneer_id, company, role, target_role, domain, " +
        "target_company_type, college_tier, timeline_months, thread_score, freshness, " +
        "published_at, created_at, identity_stale, thread_preview"
    )
    .eq("pioneer_id", userId)
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1)) as PostgrestResponse<(DraftThreadRow | PublishedThreadRow)[]>;

  const ownThreads = ownRes.data;
  const threadErr = ownRes.error;

  if (threadErr) throw new Error(threadErr.message);
  if (!ownThreads || ownThreads.length === 0) {
    return Response.json({
      published: [], drafts: [], total: 0, view: "mine",
    } as MineResponse);
  }

  function isThreadWithId(
  v: unknown
): v is PublishedThreadRow | DraftThreadRow & { status?: string } {
  return !!v && typeof v === "object" && "id" in (v as any) && typeof (v as any).id === "string";
}

  function isThreadWithStatus(
  v: unknown
): v is (PublishedThreadRow | DraftThreadRow) & { status: string } {
  return !!v && typeof v === "object" && "id" in (v as any) && "status" in (v as any);
}

  const ownThreadsArr = (ownThreads ?? []) as Array<
  PublishedThreadRow | DraftThreadRow | { status?: string }
>;

 const threadsWithId = ownThreadsArr.filter(isThreadWithId);

 const threadsWithStatus = threadsWithId.filter(isThreadWithStatus);

  const drafts = threadsWithStatus
  .filter((t) => t.status !== "published") as DraftThreadRow[];
const published = threadsWithStatus
  .filter((t) => t.status === "published") as PublishedThreadRow[];

const draftIds = drafts.map((t) => t.id);
const sectionCountMap = new Map<string, number>();

  if (draftIds.length > 0) {
  const { data: sectionRows } = await supabase
    .from("thread_sections")
    .select("thread_id")
    .in("thread_id", draftIds);

    for (const s of sectionRows ?? []) {
      sectionCountMap.set(
        s.thread_id,
        (sectionCountMap.get(s.thread_id) ?? 0) + 1
      );
    }
  }

  const draftCards: DraftThreadCard[] = drafts.map((t) =>
    mapDraftCard(t as DraftThreadRow, sectionCountMap.get(t.id) ?? 0)
  );

  let publishedCards: OwnPublishedThreadCard[] = [];

  if (published.length > 0) {
    const publishedIds = published.map((t) => t.id);

    const [
      previewsRes,
      allReactionsRes,
      userReactionsRes,
      allBookmarksRes,
      userBookmarksRes,
      questionsRes,
      skillsetsRes,
    ] = await Promise.all([
      supabase
        .from("threads")
        .select("id, thread_preview")
        .in("id", publishedIds),

      supabase
        .from("reactions")
        .select("thread_id, type")
        .in("thread_id", publishedIds),

      supabase
        .from("reactions")
        .select("thread_id, type")
        .in("thread_id", publishedIds)
        .eq("user_id", userId),

      supabase
        .from("bookmarks")
        .select("thread_id")
        .in("thread_id", publishedIds),

      supabase
        .from("bookmarks")
        .select("thread_id")
        .in("thread_id", publishedIds)
        .eq("user_id", userId),

      supabase
        .from("thread_questions")
        .select("thread_id")
        .in("thread_id", publishedIds),

      supabase
        .from("thread_skillsets")
        .select("thread_id, skillsets(name)")
        .in("thread_id", publishedIds),
    ]);

    const previewMap = new Map<string, string | null>(
      (previewsRes.data ?? []).map((row: { id: string; thread_preview: string | null }) => [
        row.id,
        row.thread_preview,
      ])
    );

    const reactionMap = new Map<string, Record<ReactionType, number>>();
    for (const r of (allReactionsRes.data ?? []) as { thread_id: string; type: ReactionType }[]) {
      if (!reactionMap.has(r.thread_id)) {
        reactionMap.set(r.thread_id, emptyReactions());
      }
      reactionMap.get(r.thread_id)![r.type]++;
    }

    const userReactMap = new Map(
      (userReactionsRes.data ?? []).map(
        (r: { thread_id: string; type: ReactionType }) => [r.thread_id, r.type]
      )
    );
    const userBookSet = new Set(
      (userBookmarksRes.data ?? []).map(
        (b: { thread_id: string }) => b.thread_id
      )
    );
    const bookmarkMap = new Map<string, number>();
    for (const b of (allBookmarksRes.data ?? []) as { thread_id: string }[]) {
      bookmarkMap.set(b.thread_id, (bookmarkMap.get(b.thread_id) ?? 0) + 1);
    }
    const questionMap = new Map<string, number>();
    for (const q of (questionsRes.data ?? []) as { thread_id: string }[]) {
      questionMap.set(q.thread_id, (questionMap.get(q.thread_id) ?? 0) + 1);
    }

    const skillsetMap = new Map<string, string[]>();

    for (const s of (skillsetsRes.data ?? []) as any[]) {
    const raw = s?.skillsets;
    let names: string[] = [];

    if (!raw) {
    names = [];
    } else if (Array.isArray(raw)) {
    names = raw.map((x: any) => (x?.name != null ? String(x.name) : "")).filter(Boolean);
    } else if (typeof raw === "object") {
    const n = (raw as any).name;
    names = n ? [String(n)] : [];
   }

  if (names.length === 0) continue;

  const threadId = String(s.thread_id);
  if (!skillsetMap.has(threadId)) skillsetMap.set(threadId, []);
  skillsetMap.get(threadId)!.push(...names);
}
    const { data: selfProfile } = await supabase
      .from("users")
      .select("id, name, avatar_url, college, college_tier, pioneer_score")
      .eq("id", userId)
      .single();

    publishedCards = published.map((t) => {
      const reactions = reactionMap.get(t.id) ?? emptyReactions();
      return {
        thread_id:       t.id,
        title:           t.title,
        pioneer: {
          id:            userId,
          name:          selfProfile?.name          ?? "",
          avatar_url:    selfProfile?.avatar_url    ?? null,
          college:       selfProfile?.college       ?? null,
          college_tier:  selfProfile?.college_tier  ?? null,
          pioneer_score: Number(selfProfile?.pioneer_score ?? 0),
        },
        company:         t.company,
        role:            t.role,
        target_role:     t.target_role,
        domain:          t.domain,
        college_tier:    t.college_tier,
        timeline_months: t.timeline_months,
        thread_preview: previewMap.get(t.id) ?? null,
        skillset_tags:   skillsetMap.get(t.id) ?? [],
        reactions,
        total_reactions: Object.values(reactions).reduce((a, b) => a + b, 0),
        bookmark_count:  bookmarkMap.get(t.id) ?? 0,
        question_count:  questionMap.get(t.id) ?? 0,
        thread_score:    Number(t.thread_score),
        freshness:       Number(t.freshness),
        published_at:    t.published_at,
        identity_stale:   Boolean((t as any).identity_stale ?? false),
        user_state: {
          has_bookmarked:  userBookSet.has(t.id),
          reaction:        userReactMap.get(t.id) ?? null,
          follows_pioneer: false,
        },
      } as OwnPublishedThreadCard;
    });
  }

  return Response.json({
    published: publishedCards,
    drafts:    draftCards,
    total:     ownThreads.length,
    view:      "mine",
  } as MineResponse);
}

//POST /api/threads — create draft
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      title, target_role, domain,
      company, role, timeline_months,
        target_company_type,
    } = body;

    const { user, admin: supabase } = await createAuthorizedAdminContext();

    if (!title || !String(title).trim()) {
      return Response.json({ error: "title is required" }, { status: 400 });
    }

    const { data: userRow, error: userErr } = await supabase
      .from("users")
      .select("college_tier")
      .eq("id", user.id)
      .single();

    if (userErr) throw new Error(userErr.message);

    const resolvedCollegeTier = userRow?.college_tier ?? null;

    if (resolvedCollegeTier && !["tier1", "tier2", "tier3"].includes(resolvedCollegeTier)) {
      return Response.json(
        { error: "Invalid college_tier in users table" },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("threads")
      .insert({
        pioneer_id:      user.id,
        title:           title.trim(),
        target_role:     target_role?.trim() || null,
        target_company_type: target_company_type?.trim() || null,
        domain:          domain?.trim()      || null,
        company:         company?.trim()     || null,
        role:            role?.trim()        || null,
        college_tier:    resolvedCollegeTier,
        timeline_months: timeline_months     ? Number(timeline_months) : null,
        status:          "draft",
        is_visible:      false,
      })
      .select(
        "id, title, status, target_role, domain, company, role, " +
         "target_company_type, college_tier, timeline_months, created_at"
      )
      .single();

    if (error) throw new Error(error.message);

    return Response.json(data, { status: 201 });

  } catch (err) {
    console.error("[POST /api/threads]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}