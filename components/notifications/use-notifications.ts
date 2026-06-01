"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  Notification,
  NotificationsResponse,
  NotificationType,
} from "./types";
import {
  subscribeToNotifications,
  RealtimeNotificationPayload,
  isNewNotification,
  isNotificationUpdate,
} from "@/lib/supabase/realtime";

interface UseNotificationsOptions {
  unreadOnly?: boolean;
  limit?: number;
  enabled?: boolean;
}

export function useNotifications(options: UseNotificationsOptions = {}) {
  const {
    unreadOnly = false,
    limit = 20,
    enabled = true,
  } = options;

  const supabaseRef = useRef(createClient());
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const unsubscribeRef = useRef<(() => void) | null>(null);
  const userIdRef = useRef<string | null>(null);

  // Fetch notifications from API
  const fetchNotifications = useCallback(async () => {
    try {
      setIsLoading(true);
      const params = new URLSearchParams();
      if (unreadOnly) params.append("unread_only", "true");
      params.append("limit", limit.toString());

      const response = await fetch(`/api/notifications?${params}`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });

      if (!response.ok) {
        if (response.status === 401) {
          // User not authenticated
          setNotifications([]);
          setUnreadCount(0);
          setTotal(0);
          return;
        }
        throw new Error(`Failed to fetch notifications: ${response.statusText}`);
      }

      const data = (await response.json()) as NotificationsResponse;
      setNotifications(data.notifications);
      setUnreadCount(data.unread_count);
      setTotal(data.total);
      setError(null);
    } catch (err) {
      const error = err instanceof Error ? err : new Error("Unknown error");
      setError(error);
      console.error("[useNotifications] Fetch error:", error);
    } finally {
      setIsLoading(false);
    }
  }, [unreadOnly, limit]);

  // Get current user
  const getCurrentUser = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await supabaseRef.current.auth.getUser();
      return user;
    } catch (err) {
      console.error("[useNotifications] Failed to get user:", err);
      return null;
    }
  }, []);

  // Mark single notification as read
  const markNotificationRead = useCallback(
    async (notificationId: string) => {
      try {
        const response = await fetch("/api/notifications", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ notification_id: notificationId }),
        });

        if (!response.ok) {
          throw new Error(
            `Failed to mark notification as read: ${response.statusText}`
          );
        }

        // Optimistically update local state
        setNotifications((prev) =>
          prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
        );

        // Update unread count
        setUnreadCount((prev) => Math.max(0, prev - 1));
      } catch (err) {
        console.error("[useNotifications] Mark read error:", err);
        throw err;
      }
    },
    []
  );

  // Mark all notifications as read
  const markAllRead = useCallback(async () => {
    try {
      const response = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      });

      if (!response.ok) {
        throw new Error(
          `Failed to mark all as read: ${response.statusText}`
        );
      }

      // Optimistically update local state
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, read: true }))
      );

      // Reset unread count
      setUnreadCount(0);
    } catch (err) {
      console.error("[useNotifications] Mark all read error:", err);
      throw err;
    }
  }, []);

  // Handle real-time updates
  const handleRealtimeUpdate = useCallback(
    (event: RealtimeNotificationPayload) => {
      if (isNewNotification(event)) {
        // New notification inserted
        const newNotif = event.new as any;
        setNotifications((prev) => [
          {
            id: newNotif.id,
            type: newNotif.type,
            label: "Loading...", // Placeholder
            actor: null,
            thread_id: newNotif.reference_id,
            thread_title: null,
            read: newNotif.read ?? false,
            created_at: newNotif.created_at,
            payload: newNotif.payload,
          },
          ...prev,
        ]);
        setUnreadCount((prev) => prev + 1);
        setTotal((prev) => prev + 1);
        fetchNotifications();
      } else if (isNotificationUpdate(event)) {
        // Notification updated
        const updated = event.new as any;
        setNotifications((prev) =>
          prev.map((n) =>
            n.id === updated.id
              ? {
                  ...n,
                  read: updated.read ?? n.read,
                }
              : n
          )
        );

        // Update unread count
        if (updated.read) {
          setUnreadCount((prev) => Math.max(0, prev - 1));
        }
        fetchNotifications();
      }
    },
    [fetchNotifications]
  );

  // Subscribe to real-time updates
  const setupRealtimeSubscription = useCallback(async () => {
    try {
      // Clean up previous subscription if it exists
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
        unsubscribeRef.current = null;
      }

      const user = await getCurrentUser();
      if (!user) return;

      userIdRef.current = user.id;

      const { unsubscribe } = subscribeToNotifications(
        supabaseRef.current,
        user.id,
        handleRealtimeUpdate,
        (err) => {
          console.error("[useNotifications] Realtime error:", err);
        }
      );

      unsubscribeRef.current = unsubscribe;
    } catch (err) {
      console.error("[useNotifications] Subscription setup error:", err);
    }
  }, [getCurrentUser, handleRealtimeUpdate]);

  // Initial fetch and subscription setup
  useEffect(() => {
    if (!enabled) return;

    let isMounted = true;

    (async () => {
      await fetchNotifications();
      if (isMounted) {
        await setupRealtimeSubscription();
      }
    })();

    return () => {
      isMounted = false;
      unsubscribeRef.current?.();
      unsubscribeRef.current = null;
    };
  }, [enabled, fetchNotifications, setupRealtimeSubscription]);

  return {
    notifications,
    unreadCount,
    total,
    isLoading,
    error,
    markNotificationRead,
    markAllRead,
    refetch: fetchNotifications,
  };
}
