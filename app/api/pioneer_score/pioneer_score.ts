export type ScoreEventType =
  | "thread_published"
  | "question_answered"
  | "reaction_received"
  | "follower_gained"
  | "thread_bookmarked"
  | "thread_unpublished"
  | "reaction_removed"
  | "follower_lost"
  ;

export type ScoreEventRow = {
  id:           string;
  event_type:   ScoreEventType;
  delta:        number;
  reference_id: string | null;
  created_at:   string;
};

export type LeaderboardRow = {
  user_id:     string;
  total_score: number;
  rank:        number;
  is_me:       boolean;
};

export type ThreadRefRow    = { id: string; title: string };
export type QuestionRefRow  = { id: string; question: string; thread_id: string };
export type ReactionRefRow  = { id: string; thread_id: string };
export type BookmarkRefRow  = { id: string; thread_id: string };
export type FollowRefRow    = { id: string; follower_id: string };
export type UserRefRow      = { id: string; name: string; avatar_url: string | null };

export type ScoreBreakdown = Record<ScoreEventType, number>;

export type ScoreActivity = {
  id:          string;
  event_type:  ScoreEventType;
  delta:       number;
  created_at:  string;
  label:       string;
  context: {
    thread_title:    string | null;
    question_text:   string | null;
    follower_name:   string | null;
    follower_avatar: string | null;
    reference_id:    string | null;
  };
};

export type DailyScoreBucket = {
  date:        string;
  daily_delta: number;
  cumulative:  number;
};

export type PioneerScoreResponse = {
  total_score:    number;
  weekly_score:   number;
  rank:           number | null;
  breakdown:      ScoreBreakdown;
  recent_activity: ScoreActivity[];
  history:        DailyScoreBucket[];
};

export function buildActivityLabel(
  eventType:    ScoreEventType,
  threadTitle:  string | null,
  followerName: string | null,
  questionText: string | null
): string {
  switch (eventType) {
    case "thread_published":
      return threadTitle
        ? `Published "${threadTitle}"`
        : "Published a thread";
    
    case "thread_unpublished":
      return threadTitle
        ? `Unpublished "${threadTitle}"`
        : "Unpublished a thread";

    case "question_answered":
      return questionText
        ? `Answered: "${questionText.slice(0, 60)}${questionText.length > 60 ? "…" : ""}"`
        : "Answered a question";

    case "reaction_received":
      return threadTitle
        ? `Reaction on "${threadTitle}"`
        : "Received a reaction";

    case "reaction_removed":
      return threadTitle
        ? `Reaction removed on "${threadTitle}"`
        : "Removed a reaction";

    case "follower_gained":
      return followerName
        ? `${followerName} started following you`
        : "Gained a new follower";
    
    case "follower_lost":
      return followerName
        ? `${followerName} started following you`
        : "Lost a follower";

    case "thread_bookmarked":
      return threadTitle
        ? `"${threadTitle}" was bookmarked`
        : "Thread bookmarked";

    default:
      return "Score event";
  }
}

export function mapPioneerScore(
  totalScore:    number,
  weeklyScore:   number,
  rank:          number | null,
  events:        ScoreEventRow[],
  threadMap:     Map<string, string>,
  questionMap:   Map<string, { question: string; thread_id: string }>,
  reactionMap:   Map<string, string>,
  bookmarkMap:   Map<string, string>,
  followMap:     Map<string, string>,
  userMap:       Map<string, UserRefRow>
): PioneerScoreResponse {

  const breakdown: ScoreBreakdown = {
    thread_published:  0,
    question_answered: 0,
    reaction_received: 0,
    follower_gained:   0,
    thread_bookmarked: 0,
    thread_unpublished: 0,
    reaction_removed: 0,
    follower_lost: 0
  };

  for (const e of events) {
    breakdown[e.event_type] = (breakdown[e.event_type] ?? 0) + Number(e.delta);
  }

  const recentEvents = [...events]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 10);

  const recent_activity: ScoreActivity[] = recentEvents.map((e) => {
    let threadTitle:    string | null = null;
    let questionText:   string | null = null;
    let followerName:   string | null = null;
    let followerAvatar: string | null = null;
    let refId:          string | null = e.reference_id;

    if (e.reference_id) {
      switch (e.event_type) {
        case "thread_published":
          threadTitle = threadMap.get(e.reference_id) ?? null;
          break;

        case "question_answered": {
          const q = questionMap.get(e.reference_id);
          if (q) {
            questionText = q.question;
            threadTitle  = threadMap.get(q.thread_id) ?? null;
            refId        = q.thread_id;
          }
          break;
        }

        case "reaction_received": {
          const threadId = reactionMap.get(e.reference_id);
          if (threadId) {
            threadTitle = threadMap.get(threadId) ?? null;
            refId       = threadId;
          }
          break;
        }

        case "thread_bookmarked": {
          const threadId = bookmarkMap.get(e.reference_id);
          if (threadId) {
            threadTitle = threadMap.get(threadId) ?? null;
            refId       = threadId;
          }
          break;
        }

        case "follower_gained": {
          const followerId = followMap.get(e.reference_id);
          if (followerId) {
            const follower = userMap.get(followerId);
            followerName   = follower?.name ?? null;
            followerAvatar = follower?.avatar_url ?? null;
            refId          = followerId;
          }
          break;
        }
      }
    }

    return {
      id:         e.id,
      event_type: e.event_type,
      delta:      Number(e.delta),
      created_at: e.created_at,
      label:      buildActivityLabel(e.event_type, threadTitle, followerName, questionText),
      context: {
        thread_title:    threadTitle,
        question_text:   questionText,
        follower_name:   followerName,
        follower_avatar: followerAvatar,
        reference_id:    refId,
      },
    };
  });

  const now      = new Date();
  const thirtyDaysAgo = new Date(now);
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);

  const dailyMap = new Map<string, number>();
  for (const e of events) {
    const date = e.created_at.slice(0, 10); // YYYY-MM-DD
    const d    = new Date(date);
    if (d >= thirtyDaysAgo) {
      dailyMap.set(date, (dailyMap.get(date) ?? 0) + Number(e.delta));
    }
  }

  const recentTotal = Array.from(dailyMap.values()).reduce((a, b) => a + b, 0);
  let cumulative    = totalScore - recentTotal;

  const history: DailyScoreBucket[] = [];
  for (let i = 29; i >= 0; i--) {
    const d    = new Date(now);
    d.setDate(d.getDate() - i);
    const date        = d.toISOString().slice(0, 10);
    const daily_delta = dailyMap.get(date) ?? 0;
    cumulative        += daily_delta;
    history.push({ date, daily_delta, cumulative });
  }

  return {
    total_score:     totalScore,
    weekly_score:    weeklyScore,
    rank,
    breakdown,
    recent_activity,
    history,
  };
}