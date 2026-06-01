import { CollegeTier, ReactionType } from "@/app/api/discover/discover";
import { SkillsetSource }            from "@/lib/profile";

export type ThreadStatus = "draft" | "published" | "archived";

export type SectionType = string;

export const THREAD_META_FIELDS = [
  "title", "target_role", "target_company_type", "domain", "company",
  "role", "college_tier", "timeline_months",
] as const;

export type ThreadMetaPatch = {
  title?:           string;
  target_role?:     string;
  domain?:          string;
  company?:         string | null;
  role?:            string | null;
  target_company_type?: string | null;
  college_tier?:    CollegeTier | null;
  timeline_months?: number | null;
};

export type DraftSaveBody = {
  title?:           string;
  target_role?:     string;
  domain?:          string;
  company?:         string | null;
  role?:            string | null;
  target_company_type?: string | null;
  college_tier?:    CollegeTier | null;
  timeline_months?: number | null;
  sections?:        SectionInput[];
  skillsets?:       { name: string; proficiency?: string | null }[];
};

export type SectionInput = {
  section_type: SectionType;
  content:      string;
  order_index?: number;
};

export type ThreadUserState = {
  has_bookmarked:  boolean;
  reaction:        ReactionType | null;
  follows_pioneer: boolean;
};

export type PublishedThreadCard = {
  thread_id:       string;
  title:           string;
  pioneer: {
    id:            string;
    name:          string;
    avatar_url:    string | null;
    college:       string | null;
    college_tier:  CollegeTier | null;
    pioneer_score: number;
  };
  company:         string | null;
  role:            string | null;
  target_role:     string | null;
  target_company_type: string | null;
  domain:          string | null;
  college_tier:    CollegeTier | null;
  timeline_months: number | null;
  thread_preview:  string | null;
  skillset_tags:   string[];
  reactions:       Record<ReactionType, number>;
  total_reactions: number;
  bookmark_count:  number;
  question_count:  number;
  thread_score:    number;
  freshness:       number;
  published_at:    string | null;
  user_state:      ThreadUserState;
};

export type OwnPublishedThreadCard = PublishedThreadCard & {
  identity_stale: boolean;
};

export type DraftThreadCard = {
  thread_id:     string;
  title:         string;
  status:        ThreadStatus;
  domain:        string | null;
  target_role:   string | null;
  target_company_type: string | null;
  company:       string | null;
  college_tier:  CollegeTier | null;
  section_count: number;
  created_at:    string;
};

export type ThreadsResponse = {
  threads: PublishedThreadCard[];
  total:   number;
  view:    "published";
};

export type MineResponse = {
  published: OwnPublishedThreadCard[];
  drafts:    DraftThreadCard[];
  total:     number;
  view:      "mine";
};

export type ThreadSection = {
  id:           string;
  thread_id:    string;
  section_type: SectionType;
  content:      string;
  order_index:  number;
  created_at:   string;
  is_embedded:  boolean;
};

export type ThreadQuestionRow = {
  id:                  string;
  thread_id:           string;
  asker_id:            string;
  question:            string;
  ai_answer:           string | null;
  pioneer_answer:      string | null;
  status:              string;
  ai_answer_rating:    string | null;
  created_at:          string;
  updated_at:          string;
  pioneer_answered_at: string | null;
  answer_embedded_at?: string | null;
  users?: { id: string; name: string; avatar_url: string | null } | { id: string; name: string; avatar_url: string | null }[] | null;
};

export type ThreadQuestion = {
  id:                  string;
  thread_id:           string;
  question:            string;
  ai_answer:           string | null;
  pioneer_answer:      string | null;
  status:              string;
  ai_answer_rating:    string | null;
  created_at:          string;
  updated_at:          string;
  pioneer_answered_at: string | null;
  answer_embedded_at:  string | null;
  asker: {
    id:         string;
    name:       string;
    avatar_url: string | null;
  };
  is_own:     boolean;
  can_answer: boolean;
};

export type ThreadSkillset = {
  id:          string;
  skillset_id: string;
  name:        string;
  proficiency: string | null;
  source:      SkillsetSource;
};

export type ThreadDetail = {
  id:              string;
  title:           string;
  status:          ThreadStatus;
  pioneer_id:      string;
  company:         string | null;
  role:            string | null;
  target_role:     string | null;
  target_company_type: string | null;
  domain:          string | null;
  college_tier:    CollegeTier | null;
  timeline_months: number | null;
  thread_score:    number;
  freshness:       number;
  published_at:    string | null;
  created_at:      string;
  identity_stale:         boolean;
  pioneer_identity_embedding?: string | null;
  sections_embedding?:         string | null;
  qa_embedding?:               string | null;
  thread_preview:  string | null;
  is_visible:      boolean;
  pioneer: {
    id:            string;
    name:          string;
    avatar_url:    string | null;
    college:       string | null;
    college_tier:  CollegeTier | null;
    pioneer_score: number;
  };
  sections:        ThreadSection[];
  questions:       ThreadQuestion[];
  skillsets:       ThreadSkillset[];
  reactions:       Record<ReactionType, number>;
  total_reactions: number;
  bookmark_count:  number;
  question_count:  number;
  user_state?: {
    has_bookmarked:  boolean;
    reaction:        ReactionType | null;
    follows_pioneer: boolean;
    is_own:          boolean;
  };
};

export type PublishedThreadRow = {
  id:              string;
  title:           string;
  pioneer_id:      string;
  company:         string | null;
  role:            string | null;
  target_role:     string | null;
  target_company_type: string | null;
  domain:          string | null;
  college_tier:    CollegeTier | null;
  timeline_months: number | null;
  thread_score:    number;
  freshness:       number;
  published_at:    string | null;
  thread_preview?: string | null;
  identity_stale?: boolean | null;
};

export type DraftThreadRow = {
  id:           string;
  title:        string;
  status:       ThreadStatus;
  domain:       string | null;
  target_role:  string | null;
  target_company_type: string | null;
  company:      string | null;
  college_tier: CollegeTier | null;
  created_at:   string;
};

export type SectionRow = {
  id:           string;
  thread_id:    string;
  section_type: string;
  content:      string;
  order_index:  number;
  created_at:   string;
  embedding?:   string | null;
};

export type SkillsetRow = {
  id:          string;
  skillset_id: string;
  proficiency: string | null;
  source:      string;
  skillsets:   { name: string } | null;
};

export type OwnedThread = {
  id:         string;
  title:      string;
  pioneer_id: string;
  status:     ThreadStatus;
  is_visible: boolean;
  pioneer_identity_embedding?: string | null;
};

const REACTION_TYPES: ReactionType[] = [
  "like", "insightful", "relatable", "saved_my_day", "must_read",
];

export function emptyReactions(): Record<ReactionType, number> {
  return Object.fromEntries(
    REACTION_TYPES.map((t) => [t, 0])
  ) as Record<ReactionType, number>;
}

export function mapSections(rows: SectionRow[]): ThreadSection[] {
  return [...rows]
    .sort((a, b) => a.order_index - b.order_index)
    .map((s) => ({
      id:           s.id,
      thread_id:    s.thread_id,
      section_type: s.section_type as SectionType,
      content:      s.content,
      order_index:  s.order_index,
      created_at:   s.created_at,
      is_embedded:  Boolean(s.embedding),
    }));
}

export function mapSkillsets(rows: SkillsetRow[]): ThreadSkillset[] {
  return rows.map((s) => ({
    id:          s.id,
    skillset_id: s.skillset_id,
    name:        s.skillsets?.name ?? "",
    proficiency: s.proficiency,
    source:      s.source as SkillsetSource,
  }));
}

export function mapQuestions(
  rows: ThreadQuestionRow[],
  callerId: string | null,
  pioneerId: string
): ThreadQuestion[] {
  return rows
    .filter((q) => callerId === pioneerId || q.pioneer_answer != null || q.asker_id === callerId)
    .map((q) => {
      const askers = Array.isArray(q.users)
        ? q.users
        : q.users
        ? [q.users]
        : [];
      const asker = askers[0];

      return {
        id:                  q.id,
        thread_id:           q.thread_id,
        question:            q.question,
        ai_answer:           q.ai_answer,
        pioneer_answer:      q.pioneer_answer,
        status:              q.status,
        ai_answer_rating:    q.ai_answer_rating,
        created_at:          q.created_at,
        updated_at:          q.updated_at,
        pioneer_answered_at: q.pioneer_answered_at,
        answer_embedded_at:  q.answer_embedded_at ?? null,
        asker: {
          id:         asker?.id ?? q.asker_id,
          name:       asker?.name ?? "Unknown",
          avatar_url: asker?.avatar_url ?? null,
        },
        is_own:     callerId === q.asker_id,
        can_answer: callerId === pioneerId,
      };
    });
}

export function mapDraftCard(
  row:          DraftThreadRow,
  sectionCount: number
): DraftThreadCard {
  return {
    thread_id:     row.id,
    title:         row.title,
    status:        row.status,
    domain:        row.domain,
    target_role:   row.target_role,
    target_company_type: row.target_company_type,
    company:       row.company,
    college_tier:  row.college_tier,
    section_count: sectionCount,
    created_at:    row.created_at,
  };
}

export function mapPublishedThreads(
  rows:          PublishedThreadRow[],
  profiles:      { id: string; name: string; avatar_url: string | null; college: string | null; college_tier: CollegeTier | null; pioneer_score: number }[],
  // previews now come from threads.thread_preview, not a separate section query
  previews:      { thread_id: string; thread_preview: string | null }[],
  allReactions:  { thread_id: string; type: ReactionType }[],
  userReactions: { thread_id: string; type: ReactionType }[],
  allBookmarks:  { thread_id: string }[],
  userBookmarks: { thread_id: string }[],
  questions:     { thread_id: string }[],
  skillsets:     { thread_id: string; skillsets: { name: string } | null }[],
  follows:       { pioneer_id: string }[],
  callerId:      string | null
): ThreadsResponse {
  const profileMap   = new Map(profiles.map((p) => [p.id, p]));
  const previewMap   = new Map(previews.map((p) => [p.thread_id, p.thread_preview]));
  const userReactMap = new Map(userReactions.map((r) => [r.thread_id, r.type]));
  const userBookSet  = new Set(userBookmarks.map((b) => b.thread_id));
  const followSet    = new Set(follows.map((f) => f.pioneer_id));

  const reactionMap = new Map<string, Record<ReactionType, number>>();
  for (const r of allReactions) {
    if (!reactionMap.has(r.thread_id)) {
      reactionMap.set(r.thread_id, emptyReactions());
    }
    reactionMap.get(r.thread_id)![r.type]++;
  }

  const bookmarkMap = new Map<string, number>();
  for (const b of allBookmarks) {
    bookmarkMap.set(b.thread_id, (bookmarkMap.get(b.thread_id) ?? 0) + 1);
  }

  const questionMap = new Map<string, number>();
  for (const q of questions) {
    questionMap.set(q.thread_id, (questionMap.get(q.thread_id) ?? 0) + 1);
  }

  const skillsetMap = new Map<string, string[]>();
  for (const s of skillsets) {
    const name = s.skillsets?.name;
    if (!name) continue;
    if (!skillsetMap.has(s.thread_id)) skillsetMap.set(s.thread_id, []);
    skillsetMap.get(s.thread_id)!.push(name);
  }

  const threads: PublishedThreadCard[] = rows.map((t) => {
    const profile   = profileMap.get(t.pioneer_id);
    const reactions = reactionMap.get(t.id) ?? emptyReactions();

    return {
      thread_id:       t.id,
      title:           t.title,
      pioneer: {
        id:            t.pioneer_id,
        name:          profile?.name ?? "Unknown",
        avatar_url:    profile?.avatar_url ?? null,
        college:       profile?.college ?? null,
        college_tier:  profile?.college_tier ?? null,
        pioneer_score: Number(profile?.pioneer_score ?? 0),
      },
      company:         t.company,
      role:            t.role,
      target_role:     t.target_role,
      target_company_type: t.target_company_type,
      domain:          t.domain,
      college_tier:    t.college_tier,
      timeline_months: t.timeline_months,
      thread_preview:  previewMap.get(t.id) ?? null,
      skillset_tags:   skillsetMap.get(t.id) ?? [],
      reactions,
      total_reactions: Object.values(reactions).reduce((a, b) => a + b, 0),
      bookmark_count:  bookmarkMap.get(t.id) ?? 0,
      question_count:  questionMap.get(t.id) ?? 0,
      thread_score:    Number(t.thread_score),
      freshness:       Number(t.freshness),
      published_at:    t.published_at,
      user_state: {
        has_bookmarked:  callerId ? userBookSet.has(t.id) : false,
        reaction:        callerId ? (userReactMap.get(t.id) ?? null) : null,
        follows_pioneer: callerId ? followSet.has(t.pioneer_id) : false,
      },
    };
  });

  return { threads, total: threads.length, view: "published" };
}

export async function verifyThreadOwnership(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
  threadId: string,
  userId:   string
): Promise<OwnedThread> {
  const { data, error } = await supabase
    .from("threads")
    .select("id, title, pioneer_id, status, is_visible, pioneer_identity_embedding")
    .eq("id", threadId)
    .single();

  if (error || !data) {
    throw Object.assign(new Error("Thread not found"), { status: 404 });
  }
  if (data.pioneer_id !== userId) {
    throw Object.assign(new Error("Forbidden"), { status: 403 });
  }
  return data as OwnedThread;
}