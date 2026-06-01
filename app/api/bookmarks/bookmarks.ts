import { CollegeTier, ReactionCounts, ReactionType } from "@/app/api/discover/discover";

export type BookmarkedThreadRow = {
  thread_id: string;
  created_at: string;
  threads: {
    id: string;
    title: string;
    pioneer_id: string;
    company: string | null;
    role: string | null;
    target_role: string | null;
    domain: string | null;
    college_tier: CollegeTier | null;
    timeline_months: number | null;
    thread_preview: string | null;
    thread_score: number;
    freshness: number;
  };
};

export type BookmarkPioneerRow = {
  id: string;
  name: string;
  avatar_url: string | null;
  college: string | null;
  college_tier: CollegeTier | null;
  pioneer_score: number;
};

export type BookmarkedThread = {
  thread_id: string;
  bookmarked_at: string;
  title: string;
  pioneer: {
    id: string;
    name: string;
    avatar_url: string | null;
    college: string | null;
    college_tier: CollegeTier | null;
    pioneer_score: number;
  };
  company: string | null;
  role: string | null;
  target_role: string | null;
  domain: string | null;
  college_tier: CollegeTier | null;
  timeline_months: number | null;
  thread_preview: string | null;
  skillset_tags: string[];
  reactions: ReactionCounts;
  total_reactions: number;
  bookmark_count: number;
  thread_score: number;
  freshness: number;
};

export type BookmarksResponse = {
  bookmarks: BookmarkedThread[];
  total: number;
};

const REACTION_TYPES: ReactionType[] = [
  "like", "insightful", "relatable", "saved_my_day", "must_read",
];

function emptyReactions(): ReactionCounts {
  return Object.fromEntries(
    REACTION_TYPES.map((t) => [t, 0])
  ) as ReactionCounts;
}

export function mapBookmarks(
  bookmarkRows: BookmarkedThreadRow[],
  profiles: BookmarkPioneerRow[],
  previews: { thread_id: string; thread_preview: string }[],
  allReactions: { thread_id: string; type: ReactionType }[],
  allBookmarks: { thread_id: string }[],
  skillsets: { thread_id: string; skillsets: { name: string }[] | null }[]
): BookmarksResponse {
  const profileMap  = new Map(profiles.map((p) => [p.id, p]));
  const previewMap  = new Map(previews.map((p) => [p.thread_id, p.thread_preview]));

  const reactionCountMap = new Map<string, ReactionCounts>();
  for (const r of allReactions) {
    if (!reactionCountMap.has(r.thread_id)) {
      reactionCountMap.set(r.thread_id, emptyReactions());
    }
    reactionCountMap.get(r.thread_id)![r.type]++;
  }

  const bookmarkCountMap = new Map<string, number>();
  for (const b of allBookmarks) {
    bookmarkCountMap.set(b.thread_id, (bookmarkCountMap.get(b.thread_id) ?? 0) + 1);
  }

  const skillsetMap = new Map<string, string[]>();
  for (const s of skillsets) {
    const names = s.skillsets ?? [];
    if (!names || names.length === 0) continue;
    if (!skillsetMap.has(s.thread_id)) skillsetMap.set(s.thread_id, []);
    for (const item of names) {
      if (item?.name) skillsetMap.get(s.thread_id)!.push(item.name);
    }
  }

  const bookmarks: BookmarkedThread[] = bookmarkRows.map((bm) => {
    const t        = bm.threads;
    const profile  = profileMap.get(t.pioneer_id);
    const reactions = reactionCountMap.get(t.id) ?? emptyReactions();

    return {
      thread_id:       t.id,
      bookmarked_at:   bm.created_at,
      title:           t.title,
      pioneer: {
        id:            t.pioneer_id,
        name:          profile?.name ?? "Unknown",
        avatar_url:    profile?.avatar_url ?? null,
        college:       profile?.college ?? null,
        college_tier:  profile?.college_tier ?? null,
        pioneer_score: profile?.pioneer_score ?? 0,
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
      bookmark_count:  bookmarkCountMap.get(t.id) ?? 0,
      thread_score:    Number(t.thread_score),
      freshness:       Number(t.freshness),
    };
  });

  return { bookmarks, total: bookmarks.length };
}