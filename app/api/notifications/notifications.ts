export type NotificationType =
  | "follow"
  | "followed_you"
  | "thread_like"
  | "thread_bookmark"
  | "thread_comment"
  | "comment_reply"
  | "thread_published"
  | "new_follower"
  | "new_question"
  | "question_answered"
  | "reaction"
  | "bookmark"
  | "score_milestone";

export type NotificationRow = {
  id: string;
  type: NotificationType;
  actor_id: string | null;
  reference_id: string | null;
  payload: Record<string, unknown>;
  read: boolean;
  created_at: string;
};

export type ActorRow = {
  id: string;
  name: string;
  avatar_url: string | null;
};

export type ThreadRefRow = {
  id: string;
  title: string;
};

export type NotificationItem = {
  id: string;
  type: NotificationType;
  read: boolean;
  created_at: string;
  actor: {
    id: string;
    name: string;
    avatar_url: string | null;
  } | null;
  label: string;
  thread_id: string | null;
  thread_title: string | null;
  payload: Record<string, unknown>;
};

export type NotificationsResponse = {
  notifications: NotificationItem[];
  unread_count: number;
  total: number;
};

export function buildLabel(
  type: NotificationType,
  actorName: string | null,
  payload?: Record<string, unknown>
): string {
  const name = actorName ?? "Someone";
  switch (type) {
    case "follow":
    case "followed_you":
    case "new_follower":
      return `${name} started following you`;
    case "thread_like":
    case "reaction":
      return `${name} liked your thread`;
    case "thread_bookmark":
    case "bookmark":
      return `${name} bookmarked your thread`;
    case "thread_comment":
    case "new_question": {
      const q = payload?.question;
      if (typeof q === "string" && q.trim()) {
        const trimmed = q.trim().length > 50 ? q.trim().substring(0, 50) + "..." : q.trim();
        return `${name} asked: "${trimmed}"`;
      }
      return `${name} asked a question on your thread`;
    }
    case "comment_reply":
    case "question_answered": {
      const isAi = payload?.is_ai === true;
      const ans = payload?.answer || payload?.ai_answer;
      if (typeof ans === "string" && ans.trim()) {
        const trimmed = ans.trim().length > 50 ? ans.trim().substring(0, 50) + "..." : ans.trim();
        if (isAi) {
          return `AI answered: "${trimmed}"`;
        }
        return `Pioneer ${name} answered: "${trimmed}"`;
      }
      if (isAi) {
        return `AI answered your question`;
      }
      return `Pioneer ${name} answered your question`;
    }
    case "thread_published":
      return `${name} published a new thread`;
    case "score_milestone":
      return "You've reached a new milestone";
    default:
      return "New notification";
  }
}

export function mapNotifications(
  rows: NotificationRow[],
  actors: ActorRow[],
  threadRefs: ThreadRefRow[]
): NotificationsResponse {
  const actorMap = new Map(actors.map((a) => [a.id, a]));
  const threadMap = new Map(threadRefs.map((t) => [t.id, t.title]));

  const notifications: NotificationItem[] = rows.map((n) => {
    const actor = n.actor_id ? actorMap.get(n.actor_id) ?? null : null;
    const threadTitle = n.reference_id
      ? threadMap.get(n.reference_id) ?? null
      : null;

    return {
      id: n.id,
      type: n.type,
      read: n.read,
      created_at: n.created_at,
      actor: actor
        ? { id: actor.id, name: actor.name, avatar_url: actor.avatar_url }
        : null,
      label: buildLabel(n.type, actor?.name ?? null, n.payload as Record<string, unknown>),
      thread_id: n.reference_id ?? null,
      thread_title: threadTitle,
      payload: n.payload,
    };
  });

  const unread_count = notifications.filter((n) => !n.read).length;

  return {
    notifications,
    unread_count,
    total: notifications.length,
  };
}