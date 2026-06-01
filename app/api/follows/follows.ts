import { CollegeTier } from "@/app/api/discover/discover";

export type FollowedPioneerRow = {
  pioneer_id: string;
  created_at: string;
  users: {
    id: string;
    name: string;
    avatar_url: string | null;
    college: string | null;
    college_tier: CollegeTier | null;
    domain: string | null;
    target_role: string | null;
    pioneer_score: number;
  };
};

export type FollowedPioneer = {
  pioneer_id: string;
  followed_at: string;
  name: string;
  avatar_url: string | null;
  college: string | null;
  college_tier: CollegeTier | null;
  domain: string | null;
  target_role: string | null;
  pioneer_score: number;
  thread_count: number;
};

export type FollowsResponse = {
  following: FollowedPioneer[];
  total: number;
};

export function mapFollows(
  followRows: FollowedPioneerRow[],
  threadCounts: { pioneer_id: string; count: number }[]
): FollowsResponse {
  const threadCountMap = new Map(threadCounts.map((t) => [t.pioneer_id, t.count]));

  const following: FollowedPioneer[] = followRows.map((f) => {
    const u = f.users;
    return {
      pioneer_id: f.pioneer_id,
      followed_at: f.created_at,
      name: u?.name ?? "Unknown",
      avatar_url: u?.avatar_url ?? null,
      college: u?.college ?? null,
      college_tier: u?.college_tier ?? null,
      domain: u?.domain ?? null,
      target_role: u?.target_role ?? null,
      pioneer_score: u?.pioneer_score ?? 0,
      thread_count: threadCountMap.get(f.pioneer_id) ?? 0,
    };
  });

  return { following, total: following.length };
}