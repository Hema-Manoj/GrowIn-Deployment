export type NotificationType =
  | "follow"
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

export interface Actor {
  id: string;
  name: string;
  avatar_url: string | null;
}

export interface Notification {
  id: string;
  type: NotificationType;
  label: string;
  actor: Actor | null;
  thread_id: string | null;
  thread_title: string | null;
  read: boolean;
  created_at: string;
  payload: Record<string, any>;
}

export interface NotificationsResponse {
  notifications: Notification[];
  unread_count: number;
  total: number;
}

export function getNotificationHref(n: Notification): string {
  if (n.type === "follow" || n.type === "new_follower") {
    if (n.actor?.id) return `/pioneer-profile/${n.actor.id}`;
    return "/";
  }

  if (n.thread_id) {
    if (n.payload?.question_id) {
      return `/thread/${n.thread_id}?question=${n.payload.question_id}`;
    }
    return `/thread/${n.thread_id}`;
  }

  return "#";
}

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}
