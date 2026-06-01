import { NextRequest } from "next/server";
import { createAuthorizedAdminContext } from "@/lib/supabase/server";
import {
  mapNotifications,
  NotificationRow,
  ActorRow,
  ThreadRefRow,
} from "./notifications";

const VALID_NOTIFICATION_TYPES = new Set([
  "follow",
  "followed_you",
  "thread_like",
  "thread_bookmark",
  "thread_comment",
  "comment_reply",
  "thread_published",
  "new_follower",
  "new_question",
  "question_answered",
  "reaction",
  "bookmark",
  "score_milestone",
]);

type CreateNotificationBody = {
  user_id?: string;
  type?: string;
  reference_id?: string | null;
  payload?: Record<string, unknown>;
};

const resolveTypeCandidates = (type: string): string[] => {
  if (type === "follow") {
    // Support both old and new DB enum variants across environments.
    return ["follow", "followed_you", "new_follower"];
  }
  return [type];
};

/**
 * POST /api/notifications
 * Create a notification for a target user, using the authenticated caller as actor.
 */
export async function POST(req: NextRequest) {
  try {
    let body: CreateNotificationBody;
    try {
      body = await req.json();
    } catch {
      return Response.json({ error: "Invalid JSON in request body" }, { status: 400 });
    }

    const { user, admin: supabase } = await createAuthorizedAdminContext();

    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!body.user_id || typeof body.user_id !== "string") {
      return Response.json({ error: "user_id is required" }, { status: 400 });
    }

    if (!body.type || typeof body.type !== "string") {
      return Response.json({ error: "type is required" }, { status: 400 });
    }

    if (!VALID_NOTIFICATION_TYPES.has(body.type)) {
      return Response.json({ error: "Invalid notification type" }, { status: 400 });
    }

    const typeCandidates = resolveTypeCandidates(body.type);

    let data: Record<string, unknown> | null = null;
    let lastError: { code?: string; message?: string } | null = null;

    for (const candidateType of typeCandidates) {
      const { data: insertData, error } = await supabase
        .from("notifications")
        .insert({
          user_id: body.user_id,
          type: candidateType,
          actor_id: user.id,
          reference_id: body.reference_id ?? null,
          payload: body.payload ?? {},
          read: false,
        })
        .select("id, type, actor_id, reference_id, payload, read, created_at")
        .single();

      if (!error) {
        data = insertData as Record<string, unknown>;
        lastError = null;
        break;
      }

      lastError = { code: error.code, message: error.message };
      // Continue only for enum-value failures. For any other DB error, stop immediately.
      if (error.code !== "22P02") {
        console.error("[POST /api/notifications] Insert error:", error);
        return Response.json({ error: "Failed to create notification" }, { status: 500 });
      }
    }

    if (!data) {
      console.error("[POST /api/notifications] Insert error:", lastError);
      return Response.json({ error: "Failed to create notification" }, { status: 500 });
    }

    return Response.json({ success: true, notification: data }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/notifications] Unexpected error:", err);
    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
}

/**
 * GET /api/notifications
 * Fetch notifications for the authenticated user
 * 
 * Query params:
 * - unread_only: boolean (default false)
 * - limit: number (default 20, max 50)
 * 
 * Response:
 * {
 *   "notifications": [...],
 *   "unread_count": 3,
 *   "total": 12
 * }
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const unreadOnly = searchParams.get("unread_only") === "true";
    const limit = Math.min(parseInt(searchParams.get("limit") ?? "20"), 50);

    const { user, admin: supabase } = await createAuthorizedAdminContext();
    
    if (!user) {
      return Response.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    let query = supabase
      .from("notifications")
      .select("id, type, actor_id, reference_id, payload, read, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (unreadOnly) {
      query = query.eq("read", false);
    }

    const { data: notifRows, error: notifErr } = await query;
    
    if (notifErr) {
      console.error("[GET /api/notifications] Query error:", notifErr);
      return Response.json(
        { error: "Failed to fetch notifications" },
        { status: 500 }
      );
    }

    if (!notifRows || notifRows.length === 0) {
      return Response.json({
        notifications: [],
        unread_count: 0,
        total: 0,
      });
    }

    // Extract unique actor and reference IDs
    const actorIds = [
      ...new Set(notifRows.map((n) => n.actor_id).filter(Boolean)),
    ] as string[];

    const referenceIds = [
      ...new Set(notifRows.map((n) => n.reference_id).filter(Boolean)),
    ] as string[];

    // Fetch actor and thread data in parallel
    const [actorsRes, threadsRes] = await Promise.all([
      actorIds.length > 0
        ? supabase
            .from("users")
            .select("id, name, avatar_url")
            .in("id", actorIds)
        : Promise.resolve({ data: [], error: null }),

      referenceIds.length > 0
        ? supabase
            .from("threads")
            .select("id, title")
            .in("id", referenceIds)
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (actorsRes.error) {
      console.error("[GET /api/notifications] Actors fetch error:", actorsRes.error);
      return Response.json(
        { error: "Failed to fetch actor information" },
        { status: 500 }
      );
    }

    if (threadsRes.error) {
      console.error("[GET /api/notifications] Threads fetch error:", threadsRes.error);
      return Response.json(
        { error: "Failed to fetch thread information" },
        { status: 500 }
      );
    }

    const response = mapNotifications(
      notifRows as NotificationRow[],
      (actorsRes.data ?? []) as ActorRow[],
      (threadsRes.data ?? []) as ThreadRefRow[]
    );

    return Response.json(response);
  } catch (err) {
    console.error("[GET /api/notifications] Unexpected error:", err);
    return Response.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/notifications
 * Mark notifications as read
 * 
 * Body:
 * - { "all": true } - mark all as read
 * - { "notification_id": "uuid" } - mark single as read
 * 
 * Response:
 * { "success": true, "mode": "all" }
 * or
 * { "success": true, "mode": "single" }
 */
export async function PATCH(req: NextRequest) {
  try {
    let body;
    try {
      body = await req.json();
    } catch {
      return Response.json(
        { error: "Invalid JSON in request body" },
        { status: 400 }
      );
    }

    // Validate that exactly one of 'all' or 'notification_id' is provided
    const hasAll = body.all === true;
    const hasId = typeof body.notification_id === "string" && body.notification_id.trim();

    if (!hasAll && !hasId) {
      return Response.json(
        { error: "Provide either { all: true } or { notification_id: uuid }" },
        { status: 400 }
      );
    }

    if (hasAll && hasId) {
      return Response.json(
        { error: "Provide either { all: true } or { notification_id: uuid }, not both" },
        { status: 400 }
      );
    }

    const { user, admin: supabase } = await createAuthorizedAdminContext();

    if (!user) {
      return Response.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    if (hasAll) {
      // Mark all as read
      const { error } = await supabase.rpc("fn_mark_notifications_read", {
        p_user_id: user.id,
      });

      if (error) {
        console.error("[PATCH /api/notifications] Bulk mark error:", error);
        return Response.json(
          { error: "Failed to mark notifications as read" },
          { status: 500 }
        );
      }

      return Response.json({ success: true, mode: "all" });
    }

    if (hasId) {
      // Mark single as read - verify ownership first
      const { data: notif, error: fetchErr } = await supabase
        .from("notifications")
        .select("user_id")
        .eq("id", body.notification_id)
        .maybeSingle();

      if (fetchErr) {
        console.error("[PATCH /api/notifications] Fetch error:", fetchErr);
        return Response.json(
          { error: "Failed to verify notification" },
          { status: 500 }
        );
      }

      if (!notif) {
        return Response.json(
          { error: "Notification not found" },
          { status: 404 }
        );
      }

      if (notif.user_id !== user.id) {
        return Response.json(
          { error: "Forbidden" },
          { status: 403 }
        );
      }

      // Update the notification
      const { error: updateErr } = await supabase
        .from("notifications")
        .update({ read: true })
        .eq("id", body.notification_id)
        .eq("user_id", user.id);

      if (updateErr) {
        console.error("[PATCH /api/notifications] Update error:", updateErr);
        return Response.json(
          { error: "Failed to mark notification as read" },
          { status: 500 }
        );
      }

      return Response.json({ success: true, mode: "single" });
    }
  } catch (err) {
    console.error("[PATCH /api/notifications] Unexpected error:", err);
    return Response.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}