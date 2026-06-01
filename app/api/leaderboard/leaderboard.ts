export type LeaderboardRPCRow = {
  user_id: string;
  total_score: number;
  rank: number;
  is_me: boolean;
};

export type UserProfileRow = {
  id: string;
  name: string;
  avatar_url: string | null;
  college: string | null;
  college_tier: "tier1" | "tier2" | "tier3" | null;
  domain: string | null;
};

export type ThreadCountRow = {
  pioneer_id: string;
  count: number;
};

export type FollowerCountRow = {
  pioneer_id: string;
  count: number;
};


export type LeaderboardEntry = {
  user_id: string;
  name: string;
  avatar_url: string | null;
  college: string | null;
  college_tier: "tier1" | "tier2" | "tier3" | null;
  domain: string | null;
  total_score: number;
  rank: number;
  thread_count: number;
  follower_count: number;
  is_me: boolean;
};

export type LeaderboardResponse = {
  entries: LeaderboardEntry[];
  filter: "all_time" | "weekly";
  my_rank: number | null;
  my_score: number | null;
};

export function mapLeaderboard(
  rows: LeaderboardRPCRow[],
  profiles: UserProfileRow[],
  threadCounts: ThreadCountRow[],
  followerCounts: FollowerCountRow[],
  filter: "all_time" | "weekly"
): LeaderboardResponse {
  const profileMap = new Map(profiles.map((p) => [p.id, p]));
  const threadMap = new Map(threadCounts.map((t) => [t.pioneer_id, t.count]));
  const followerMap = new Map(followerCounts.map((f) => [f.pioneer_id, f.count]));

  const entries: LeaderboardEntry[] = rows.map((row) => {
    const profile = profileMap.get(row.user_id);
    return {
      user_id:        row.user_id,
      name:           profile?.name ?? "Unknown",
      avatar_url:     profile?.avatar_url ?? null,
      college:        profile?.college ?? null,
      college_tier:   profile?.college_tier ?? null,
      domain:         profile?.domain ?? null,
      total_score:    Number(row.total_score),
      rank:           row.rank,
      thread_count:   threadMap.get(row.user_id) ?? 0,
      follower_count: followerMap.get(row.user_id) ?? 0,
      is_me:          row.is_me,
    };
  });

  const myRow = rows.find((r) => r.is_me);

  return {
    entries,
    filter,
    my_rank:  myRow ? myRow.rank : null,
    my_score: myRow ? Number(myRow.total_score) : null,
  };
}