import { createClient } from "@/lib/supabase/server";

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

export interface NotificationRecord {
  id: string;
  user_id: string;
  actor_id: string | null;
  reference_id: string | null;
  type: NotificationType;
  payload: Record<string, any>;
  read: boolean;
  created_at: string;
}

export interface ActorInfo {
  id: string;
  name: string;
  avatar_url: string | null;
}

export interface ThreadInfo {
  id: string;
  title: string;
}

export interface NotificationWithContext extends NotificationRecord {
  actor?: ActorInfo | null;
  thread?: ThreadInfo | null;
}

/**
 * Fetch notifications for the authenticated user
 */
export async function fetchNotifications(
  options: {
    unread_only?: boolean;
    limit?: number;
  } = {}
) {
  const supabase = await createClient();
  
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");

  const { unread_only = false, limit = 20 } = options;
  const safeLimit = Math.min(Math.max(limit, 1), 50);

  let query = supabase
    .from("notifications")
    .select("id, user_id, actor_id, reference_id, type, payload, read, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(safeLimit);

  if (unread_only) {
    query = query.eq("read", false);
  }

  const { data, error } = await query;
  if (error) throw new Error(`Failed to fetch notifications: ${error.message}`);

  return (data as NotificationRecord[]) || [];
}

/**
 * Fetch unread count for the authenticated user
 */
export async function fetchUnreadCount(): Promise<number> {
  const supabase = await createClient();
  
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");

  const { data, error } = await supabase.rpc("fn_get_unread_count", {
    p_user_id: user.id,
  });

  if (error) throw new Error(`Failed to fetch unread count: ${error.message}`);
  return (data as number) || 0;
}

/**
 * Mark a single notification as read
 */
export async function markNotificationRead(notificationId: string) {
  const supabase = await createClient();
  
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");

  // Verify the notification belongs to the user
  const { data: notification, error: fetchError } = await supabase
    .from("notifications")
    .select("user_id")
    .eq("id", notificationId)
    .maybeSingle();

  if (fetchError) throw new Error(`Failed to verify notification: ${fetchError.message}`);
  if (!notification) throw new Error("Notification not found");
  if (notification.user_id !== user.id) throw new Error("Forbidden: Notification does not belong to user");

  // Mark as read
  const { error } = await supabase
    .from("notifications")
    .update({ read: true })
    .eq("id", notificationId)
    .eq("user_id", user.id);

  if (error) throw new Error(`Failed to mark notification as read: ${error.message}`);
}

/**
 * Mark all notifications as read for the authenticated user
 */
export async function markAllNotificationsRead() {
  const supabase = await createClient();
  
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");

  const { error } = await supabase.rpc("fn_mark_notifications_read", {
    p_user_id: user.id,
  });

  if (error) throw new Error(`Failed to mark all as read: ${error.message}`);
}

/**
 * Build human-readable label from notification type and actor
 */
export function buildNotificationLabel(
  type: NotificationType,
  actorName: string | null | undefined,
  payload?: Record<string, any>
): string {
  const name = actorName ?? "Someone";
  
  switch (type) {
    case "follow":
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
      return `You've reached a new milestone`;
    default:
      return "New notification";
  }
}

/**
 * Get the href for navigating when a notification is clicked
 */
export function getNotificationHref(
  type: NotificationType,
  threadId?: string | null,
  actorId?: string | null,
  payload?: Record<string, any>
): string {
  if (type === "follow" || type === "new_follower") {
    if (actorId) return `/pioneer-profile/${actorId}`;
    return "/";
  }

  if (threadId) {
    if (payload?.question_id) {
      return `/thread/${threadId}?question=${payload.question_id}`;
    }
    return `/thread/${threadId}`;
  }

  return "/";
}
