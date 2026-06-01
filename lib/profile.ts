export type ReactionType =
  | "like"
  | "insightful"
  | "relatable"
  | "saved_my_day"
  | "must_read";

export type CollegeTier = "tier1" | "tier2" | "tier3";

export type Role = "learner" | "pioneer";

export type EmploymentType  =
  | "full_time" | "part_time" | "internship"
  | "contract"  | "freelance" | "apprenticeship";

export type RoleStatus = "current" | "past";

export type SkillsetSource  = "self_declared" | "ai_extracted" | "verified";

export type UserProfile = {
  id: string;
  name: string;
  avatar_url: string | null;
  role: Role;
  college: string | null;
  college_tier: CollegeTier | null;
  city: string | null;
  domain: string | null;
  target_role: string | null;
  recruiter_visible: boolean;
  pioneer_score: number;
  created_at: string;
  updated_at?: string;
  goal_text?: string | null;
  goal_embedding?: string | null;
  goal_embedding_stale?: boolean;
  follower_count: number;
  following_count: number;
  thread_count: number;
  user_skills: UserSkill[];
  user_roles: UserRole[];
};

export type UserSkill = {
  id: string;
  skillset_id: string;
  name: string;
  category: string | null;
  source: SkillsetSource;
  proficiency: string | null;
  created_at: string;
};

export type RoleSkill = {
  id: string;
  skillset_id: string;
  name: string;
  source: SkillsetSource;
  proficiency: string | null;
};

export type UserRole = {
  id: string;
  title: string;
  company: string;
  company_type: string | null;
  domain: string | null;
  location: string | null;
  employment_type: EmploymentType;
  status: RoleStatus;
  start_date: string;
  end_date: string | null;
  description: string | null;
  target_next_role: string | null;
  gap_cache_id: string | null;
  created_at: string;
  updated_at: string;
  skills: RoleSkill[];
};

export type ProfileThreadCard = {
  thread_id: string;
  title: string;
  company: string | null;
  role: string | null;
  target_role: string | null;
  domain: string | null;
  college_tier: CollegeTier | null;
  timeline_months: number | null;
  thread_score: number;
  freshness: number;
  thread_preview: string | null;
  skillset_tags: string[];
  reactions: Record<ReactionType, number>;
  total_reactions: number;
  bookmark_count: number;
  question_count: number;
  published_at: string | null;
  pioneer_identity_embedding?: string | null;
  sections_embedding?: string | null;
  qa_embedding?: string | null;
};

export type PioneerPublicProfile = {
  id: string;
  name: string;
  avatar_url: string | null;
  role: Role;
  college: string | null;
  college_tier: CollegeTier | null;
  city: string | null;
  domain: string | null;
  target_role: string | null;
  pioneer_score: number;
  created_at: string;
  follower_count: number;
  following_count: number;
  thread_count: number;
  is_following: boolean;
  threads: ProfileThreadCard[];
  user_skills: UserSkill[];
};

//for updating
export type PatchProfileBody = {
  name?:  string;
  avatar_url?:string | null;
  college?:string | null;
  college_tier?: CollegeTier | null;
  city?: string | null;
  domain?:  string | null;
  target_role?: string | null;
  recruiter_visible?: boolean;
  user_skills?: UserSkill[];
};

export const PATCHABLE_FIELDS: (keyof PatchProfileBody)[] = [
  "name", "avatar_url", "college", "college_tier",
  "city", "domain", "target_role", "recruiter_visible"
];

const REACTION_TYPES: ReactionType[] = [
  "like", "insightful", "relatable", "saved_my_day", "must_read",
];

function emptyReactions(): Record<ReactionType, number> {
  return Object.fromEntries(
    REACTION_TYPES.map((t) => [t, 0])
  ) as Record<ReactionType, number>;
}

export function mapProfileThreadCards(
  threads: {
    id: string; title: string; company: string | null; role: string | null;
    target_role: string | null; domain: string | null;
    college_tier: CollegeTier | null; timeline_months: number | null;
    thread_score: number; freshness: number; published_at: string | null;
    pioneer_identity_embedding?: string | null;
    sections_embedding?: string | null;
    qa_embedding?: string | null;
  }[],

  previews: { thread_id: string; thread_preview: string }[],
  allReactions: { thread_id: string; type: ReactionType }[],
  allBookmarks: { thread_id: string }[],
  allQuestions: { thread_id: string }[],
  skillsets: { thread_id: string; skillsets: { name: string[] } | null }[]
): ProfileThreadCard[] {
  const previewMap = new Map(previews.map((p) => [p.thread_id, p.thread_preview]));

  const reactionMap = new Map<string, Record<ReactionType, number>>();
  for (const r of allReactions) {
    if (!reactionMap.has(r.thread_id)) reactionMap.set(r.thread_id, emptyReactions());
    reactionMap.get(r.thread_id)![r.type]++;
  }

  const bookmarkMap = new Map<string, number>();
  for (const b of allBookmarks) {
    bookmarkMap.set(b.thread_id, (bookmarkMap.get(b.thread_id) ?? 0) + 1);
  }

  const questionMap = new Map<string, number>();
  for (const q of allQuestions) {
    questionMap.set(q.thread_id, (questionMap.get(q.thread_id) ?? 0) + 1);
  }

  const skillsetMap = new Map<string, string[]>();
  for (const s of skillsets) {
    const skillsetArr = Array.isArray(s.skillsets) ? s.skillsets : s.skillsets ? [s.skillsets] : [];
    for (const skillset of skillsetArr) {
      const name = skillset?.name;
      if (!name) continue;
      if (!skillsetMap.has(s.thread_id)) skillsetMap.set(s.thread_id, []);
      skillsetMap.get(s.thread_id)!.push(name);
    }
  }

  return threads.map((t) => {
    const reactions = reactionMap.get(t.id) ?? emptyReactions();
    return {
      thread_id: t.id,
      title: t.title,
      company:t.company,
      role: t.role,
      target_role: t.target_role,
      domain: t.domain,
      college_tier: t.college_tier,
      timeline_months: t.timeline_months,
      thread_score:Number(t.thread_score),
      freshness: Number(t.freshness),
      thread_preview: previewMap.get(t.id) ?? null,
      skillset_tags: skillsetMap.get(t.id) ?? [],
      reactions,
      total_reactions: Object.values(reactions).reduce((a, b) => a + b, 0),
      bookmark_count: bookmarkMap.get(t.id) ?? 0,
      question_count: questionMap.get(t.id) ?? 0,
      published_at: t.published_at,
    };
  });
}