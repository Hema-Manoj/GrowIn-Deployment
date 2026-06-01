"use client";

import { SupabaseClient } from "@supabase/supabase-js";
import { RealtimeChannel } from "@supabase/supabase-js";

export interface RealtimeNotificationPayload {
  eventType: "INSERT" | "UPDATE" | "DELETE";
  new?: any;
  old?: any;
}

/**
 * Subscribe to real-time notifications for the current user
 * Returns the channel and unsubscribe function
 */
export function subscribeToNotifications(
  supabase: SupabaseClient,
  userId: string | undefined,
  onNotification: (event: RealtimeNotificationPayload) => void,
  onError?: (error: Error) => void
): { channel: RealtimeChannel; unsubscribe: () => void } {
  if (!userId) {
    throw new Error("User ID is required for notifications subscription");
  }

  const channelName = `notifications:${userId}`;
  
  // Remove any existing channel first
  const existingChannels = supabase.getChannels();
  existingChannels.forEach(ch => {
    if (
      ch.topic === channelName || 
      ch.topic === `realtime:${channelName}` || 
      ch.topic.endsWith(userId)
    ) {
      supabase.removeChannel(ch);
    }
  });

  // Create channel with .on() BEFORE .subscribe()
  const channel = supabase.channel(channelName);
  
  channel
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "notifications",
        filter: `user_id=eq.${userId}`,
      },
      (payload) => {
        onNotification(payload as RealtimeNotificationPayload);
      }
    )
    .subscribe((status) => {
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        const error = new Error(`Subscription failed with status: ${status}`);
        onError?.(error);
      }
    });

  const unsubscribe = () => {
    supabase.removeChannel(channel);
  };

  return { channel, unsubscribe };
}

/**
 * Subscribe to updates for a specific notification
 */
export function subscribeToNotification(
  supabase: SupabaseClient,
  notificationId: string,
  onUpdate: (event: RealtimeNotificationPayload) => void
): { channel: RealtimeChannel; unsubscribe: () => void } {
  const channelName = `notification:id=eq.${notificationId}`;

  // Remove any existing channel first
  const existingChannels = supabase.getChannels();
  existingChannels.forEach(ch => {
    if (
      ch.topic === channelName || 
      ch.topic === `realtime:${channelName}` || 
      ch.topic.endsWith(notificationId)
    ) {
      supabase.removeChannel(ch);
    }
  });

  const channel = supabase
    .channel(channelName)
    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "notifications",
        filter: `id=eq.${notificationId}`,
      },
      (payload) => {
        onUpdate(payload as RealtimeNotificationPayload);
      }
    )
    .subscribe();

  const unsubscribe = () => {
    supabase.removeChannel(channel);
  };

  return { channel, unsubscribe };
}

/**
 * Get a stable channel name for a specific user's notifications
 */
export function getNotificationsChannelName(userId: string): string {
  return `notifications:user_id=eq.${userId}`;
}

/**
 * Check if a real-time event is a new notification (INSERT)
 */
export function isNewNotification(event: RealtimeNotificationPayload): boolean {
  return event.eventType === "INSERT" && !!event.new;
}

/**
 * Check if a real-time event is an update to a notification
 */
export function isNotificationUpdate(event: RealtimeNotificationPayload): boolean {
  return event.eventType === "UPDATE" && !!event.new;
}
