export type ReactionType =
  | "like"
  | "insightful"
  | "relatable"
  | "saved_my_day"
  | "must_read";

export type CollegeTier = "tier1" | "tier2" | "tier3";

export type LearnerRPCRow = {
  thread_id: string;
  title: string;
  pioneer_id: string;
  company: string | null;
  role: string | null;
  target_role: string | null;
  domain: string | null;
  college_tier: CollegeTier | null;
  timeline_months: number | null;
  thread_score: number;
  freshness: number;
  similarity: number;
  final_score: number;
  embedding_source: "overview" | "summary_pool";
};

export type PioneerRPCRow = {
  thread_id: string;
  title: string;
  pioneer_id: string;
  company: string | null;
  role: string | null;
  target_role: string | null;
  domain: string | null;
  college_tier: CollegeTier | null;
  timeline_months: number | null;
  thread_score: number;
  freshness: number;
  background_similarity: number;
};

export type SearchRPCRow = {
  thread_id: string;
  title: string;
  pioneer_id: string;
  company: string | null;
  role: string | null;
  target_role: string | null;
  domain: string | null;
  college_tier: CollegeTier | null;
  timeline_months: number | null;
  thread_score: number;
  freshness: number;
  keyword_rank?: number;
  semantic_rank?: number;
  final_score?: number;
  rank?: number;
};

export type PioneerProfileRow = {
  id: string;
  name: string;
  avatar_url: string | null;
  college: string | null;
  college_tier: CollegeTier | null;
  pioneer_score: number;
};

export type ThreadPreviewRow = {
  thread_id: string;
  thread_preview: string | null;
};

export type ReactionRow = {
  thread_id: string;
  type: ReactionType;
};

export type UserReactionRow = {
  thread_id: string;
  type: ReactionType;
};

export type BookmarkRow = {
  thread_id: string;
};

export type UserBookmarkRow = {
  thread_id: string;
};

export type QuestionCountRow = {
  thread_id: string;
};

export type SkillsetRow = {
  thread_id: string;
  skillsets: { name: string }[] | null;
};

export type FollowRow = {
  pioneer_id: string;
};

export type ReactionCounts = Record<ReactionType, number>;

export type ThreadCard = {
  thread_id: string;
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
  question_count: number;
  thread_score: number;
  freshness: number;
  score_meta: {
    similarity?: number;
    background_similarity?: number;
    final_score?: number;
    embedding_source?: string;
    keyword_rank?: number;
    semantic_rank?: number;
  };
  user_state: {
    has_bookmarked: boolean;
    reaction: ReactionType | null;
    follows_pioneer: boolean;
  };
};

export type DiscoverResponse = {
  threads: ThreadCard[];
  mode: "learner" | "pioneer" | "search";
  query: string | null;
  total: number;
};

const REACTION_TYPES: ReactionType[] = [
  "like",
  "insightful",
  "relatable",
  "saved_my_day",
  "must_read",
];

function emptyReactions(): ReactionCounts {
  return Object.fromEntries(
    REACTION_TYPES.map((t) => [t, 0])
  ) as ReactionCounts;
}

export function mapThreadCards(
  baseRows: Array<LearnerRPCRow | PioneerRPCRow | SearchRPCRow>,
  mode: "learner" | "pioneer" | "search",
  profiles: PioneerProfileRow[],
  previews: ThreadPreviewRow[],
  allReactions: ReactionRow[],
  userReactions: UserReactionRow[],
  allBookmarks: BookmarkRow[],
  userBookmarks: UserBookmarkRow[],
  questionRows: QuestionCountRow[],
  skillsets: SkillsetRow[],
  follows: FollowRow[],
  query: string | null
): DiscoverResponse {
  const profileMap   = new Map(profiles.map((p) => [p.id, p]));
  const previewMap   = new Map(previews.map((p) => [p.thread_id, p.thread_preview]));
  const userReactMap = new Map(userReactions.map((r) => [r.thread_id, r.type]));
  const userBookSet  = new Set(userBookmarks.map((b) => b.thread_id));
  const followSet    = new Set(follows.map((f) => f.pioneer_id));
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
  const questionCountMap = new Map<string, number>();
  for (const q of questionRows) {
    questionCountMap.set(q.thread_id, (questionCountMap.get(q.thread_id) ?? 0) + 1);
  }

  const skillsetMap = new Map<string, string[]>();
  for (const s of skillsets) {
    const names = s.skillsets?.map((skill) => skill.name) ?? [];
    if (names.length === 0) continue;
    if (!skillsetMap.has(s.thread_id)) skillsetMap.set(s.thread_id, []);
    skillsetMap.get(s.thread_id)!.push(...names);
  }

  const threads: ThreadCard[] = baseRows.map((row) => {
    const profile  = profileMap.get(row.pioneer_id);
    const reactions = reactionCountMap.get(row.thread_id) ?? emptyReactions();
    const totalReactions = Object.values(reactions).reduce((a, b) => a + b, 0);

    let score_meta: ThreadCard["score_meta"] = {};
    if (mode === "learner") {
      const r = row as LearnerRPCRow;
      score_meta = {
        similarity:       r.similarity,
        final_score:      r.final_score,
        embedding_source: r.embedding_source,
      };
    } else if (mode === "pioneer") {
      const r = row as PioneerRPCRow;
      score_meta = { background_similarity: r.background_similarity };
    } else {
      const r = row as SearchRPCRow;
      score_meta = {
        keyword_rank:  r.keyword_rank ?? r.rank,
        semantic_rank: r.semantic_rank,
        final_score:   r.final_score,
      };
    }

    return {
      thread_id:       row.thread_id,
      title:           row.title,
      pioneer: {
        id:            row.pioneer_id,
        name:          profile?.name ?? "Unknown",
        avatar_url:    profile?.avatar_url ?? null,
        college:       profile?.college ?? null,
        college_tier:  profile?.college_tier ?? null,
        pioneer_score: profile?.pioneer_score ?? 0,
      },
      company:         row.company,
      role:            row.role,
      target_role:     row.target_role,
      domain:          row.domain,
      college_tier:    row.college_tier,
      timeline_months: row.timeline_months,
      thread_preview:  previewMap.get(row.thread_id) ?? null,
      skillset_tags:   skillsetMap.get(row.thread_id) ?? [],
      reactions,
      total_reactions: totalReactions,
      bookmark_count:  bookmarkCountMap.get(row.thread_id) ?? 0,
      question_count:  questionCountMap.get(row.thread_id) ?? 0,
      thread_score:    Number(row.thread_score),
      freshness:       Number(row.freshness),
      score_meta,
      user_state: {
        has_bookmarked:  userBookSet.has(row.thread_id),
        reaction:        userReactMap.get(row.thread_id) ?? null,
        follows_pioneer: followSet.has(row.pioneer_id),
      },
    };
  });

  return {
    threads,
    mode,
    query,
    total: threads.length,
  };
}