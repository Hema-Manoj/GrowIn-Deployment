export type Thread = {
  slug: string;
  title: string;
  author: string;
  role: string;
  background: string;
  description: string;
  domain: string;
  collegeTier: string;
  bookmarks: number;
  likes: number;
  insights: number;
  comments: number;
  freshness: string;
  tags: string[];
  highlightedTags: string[];
  freshnessValue: number;
  freshnessLabel: string;
  similarity: number;
  matchLabel: string;
  matchedOn: string[];
  pioneer: {
    name: string;
    currentRole: string;
    avatar_url?: string | null;
  };
}
export type LeaderboardRow = {
  rank: number;
  name: string;
  background: string;
  threads: number;
  followers: number;
}
export const threads: Thread[] = [];
export const leaderboardRows: LeaderboardRow[] = [];
export const threadQuestions: any[] = [];
