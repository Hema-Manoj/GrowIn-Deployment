export type GapItem = {
  skill: string;
  description: string;
  frequency: number;
};

export type StrategyItem = {
  title: string;
  description: string;
  frequency: number;
};

export type GapConsensusRaw = {
  matched_threads_count: number;
  gaps: GapItem[];
  strategies: StrategyItem[];
  synthesised_at: string;
  learner_id: string;
  matched_thread_ids?: string[];
  confidence_score?: number;
};

export type FrontendGapItem = {
  id?: string;
  label: string;
  description: string;
  score: number;
};

export type GapConsensusResponse = {
  matchedThreadsCount: number;
  topSkillGaps: FrontendGapItem[];
  topStrategies: StrategyItem[];
  synthesisedAt: string;
  learnerId: string;
  matchedThreadIds: string[];
  confidenceScore: number;
};

export type GapConsensusError = {
  error: "insufficient_data" | "no_section_content" | string;
  message: string;
  thread_count?: number;
  minimum?: number;
};

export function mapGapConsensus(raw: GapConsensusRaw): GapConsensusResponse {
  const matchedThreadsCount = raw.matched_threads_count ?? 0;

  const topSkillGaps = (raw.gaps ?? []).map((item, index) => {
    const frequency = item.frequency ?? 1;
    const score = matchedThreadsCount > 0
      ? Math.min(100, Math.max(0, Math.round((frequency / matchedThreadsCount) * 100)))
      : 80; // fallback default of 80% if count is missing

    return {
      id: `gap-${index}`,
      label: item.skill,
      description: item.description,
      score: score,
    };
  });

  return {
    matchedThreadsCount: matchedThreadsCount,
    topSkillGaps: topSkillGaps,
    topStrategies: raw.strategies ?? [],
    synthesisedAt: raw.synthesised_at,
    learnerId: raw.learner_id,
    matchedThreadIds: raw.matched_thread_ids ?? [],
    confidenceScore: raw.confidence_score ?? 0,
  };
}