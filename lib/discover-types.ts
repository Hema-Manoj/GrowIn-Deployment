export type DiscoverRole = string;
export type DiscoverDomain = string;
export type DiscoverCollegeTier = string;
export type DiscoverFreshness = string;
export type DiscoverMatchBucket = string;

export type DiscoverJourney = {
  thread_id: string;
  id?: string;
  title: string;
  pioneer: { id: string; name: string; avatar_url: string | null; college: string | null; college_tier: string | null; pioneer_score: number; currentRole?: string };
  company: string | null;
  role: string | null;
  target_role: string | null;
  domain: string | null;
  college_tier: string | null;
  timeline_months: number | null;
  thread_preview: string | null;
  skillset_tags: string[];
  reactions: Record<string, number>;
  total_reactions: number;
  bookmark_count: number;
  question_count: number;
  thread_score: number;
  freshness: number;
  published_at: string;
  user_state: { has_bookmarked: boolean; reaction: string | null; follows_pioneer: boolean };
  slug?: string;
  tags?: string[];
  highlightedTags?: string[];
  matchedOn?: string[];
  bookmarks?: number;
  comments?: number;
  freshnessValue?: number;
  freshnessLabel?: string;
  similarity?: number;
  matchLabel?: string;
  description?: string;
  author?: string;
  collegeTier?: string;
};

export type DiscoverThread = DiscoverJourney;

export type DiscoverResponse = {
  threads?: DiscoverJourney[];
  results?: DiscoverJourney[];
  total: number;
  hasMore?: boolean;
  mode?: string;
  query?: string;
  suggestions?: { title: string; description: string }[];
  facets?: {
    topTags: { label: string; count: number }[];
    topDomains: { label: string; count: number }[];
  };
};
