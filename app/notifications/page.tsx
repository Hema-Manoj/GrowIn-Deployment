"use client";

import { useRouter } from "next/navigation";
import { UnifiedNavbar } from "@/components/UnifiedNavbar";
import { useNotifications } from "@/components/notifications/use-notifications";
import NotificationItem from "@/components/notifications/notification-item";
import { useState } from "react";

export default function NotificationsPage() {
  const router = useRouter();
  const { notifications, unreadCount, isLoading, markNotificationRead, markAllRead } =
    useNotifications({ limit: 100 });
  const [filterUnread, setFilterUnread] = useState(false);

  const displayedNotifications = filterUnread
    ? notifications.filter((n) => !n.read)
    : notifications;

  const handleMarkAll = async () => {
    try {
      await markAllRead();
    } catch (err) {
      console.error("Failed to mark all as read:", err);
    }
  };

  const handleMarkOne = async (id: string) => {
    try {
      await markNotificationRead(id);
    } catch (err) {
      console.error("Failed to mark notification as read:", err);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F6F3] dark:bg-[#0B1120]">
      <UnifiedNavbar />

      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-[#0F1720] dark:text-[#F3F4F6]">
            Notifications
          </h1>
          <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] mt-2">
            Stay updated with your activity and interactions
          </p>
        </div>

        {/* Controls */}
        <div className="mb-6 flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3">
            {unreadCount > 0 && (
              <>
                <span className="text-sm font-semibold text-[#0F1720] dark:text-white">
                  {unreadCount} unread
                </span>
                <button
                  onClick={handleMarkAll}
                  disabled={isLoading}
                  className="text-sm text-[#0F8B7E] hover:text-[#0d7a6e] disabled:opacity-50 font-medium transition-colors"
                >
                  Mark all as read
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setFilterUnread(!filterUnread)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                filterUnread
                  ? "bg-[#0F8B7E] text-white"
                  : "bg-[#F7F6F3] dark:bg-[#1E293B] text-[#0F1720] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#334155]"
              }`}
            >
              {filterUnread ? "Unread Only" : "All"}
            </button>
          </div>
        </div>

        {/* Notifications List */}
        <div className="space-y-2">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="inline-block w-6 h-6 border-3 border-[#E5E7EB] dark:border-[#334155] border-t-[#0F8B7E] rounded-full animate-spin" />
              <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] ml-3">
                Loading notifications...
              </p>
            </div>
          ) : displayedNotifications.length === 0 ? (
            <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-[#E5E7EB] dark:border-[#334155] p-12 text-center">
              <div className="w-16 h-16 rounded-full bg-[#F7F6F3] dark:bg-[#0F172A] flex items-center justify-center mx-auto mb-4">
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#9CA3AF"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-[#0F1720] dark:text-white mb-2">
                {filterUnread ? "No unread notifications" : "No notifications yet"}
              </h3>
              <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF]">
                {filterUnread
                  ? "You've read all your notifications!"
                  : "Stay engaged to get notifications about new follows, reactions, and replies."}
              </p>
            </div>
          ) : (
            <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-[#E5E7EB] dark:border-[#334155] overflow-hidden divide-y divide-[#F7F6F3] dark:divide-[#334155]">
              {displayedNotifications.map((n) => (
                <div key={n.id} className="p-0 hover:bg-[#F7F6F3] dark:hover:bg-[#0F172A]/50 transition-colors">
                  <NotificationItem
                    n={n}
                    onMarkRead={() => handleMarkOne(n.id)}
                    onClose={() => {}}
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer Info */}
        {notifications.length > 0 && (
          <p className="text-xs text-[#9CA3AF] dark:text-[#6B7280] text-center mt-8">
            Showing {displayedNotifications.length} of {notifications.length} notifications
          </p>
        )}
      </main>
    </div>
  );
}
