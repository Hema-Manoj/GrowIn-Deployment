"use client";

import Link from "next/link";
import { useNotifications } from "./use-notifications";
import NotificationItem from "./notification-item";

export default function NotificationWidget() {
  const { notifications, unreadCount, isLoading } = useNotifications({
    limit: 3,
  });

  const recentNotifications = notifications.slice(0, 3);

  return (
    <div className="bg-white rounded-2xl border border-[#E5E7EB] p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-[#0F1720]">Recent Notifications</h2>
        {unreadCount > 0 && (
          <span className="text-xs font-bold text-white bg-[#0F8B7E] px-2 py-1 rounded-full">
            {unreadCount} unread
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="py-8 text-center">
          <div className="inline-block w-5 h-5 border-2 border-[#E5E7EB] border-t-[#0F8B7E] rounded-full animate-spin" />
          <p className="text-xs text-[#6B7280] mt-3">Loading notifications...</p>
        </div>
      ) : recentNotifications.length === 0 ? (
        <div className="py-8 text-center">
          <div className="w-10 h-10 rounded-full bg-[#F7F6F3] flex items-center justify-center mx-auto mb-3">
            <svg
              width="18"
              height="18"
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
          <p className="text-sm font-medium text-[#0F1720]">No notifications yet</p>
          <p className="text-xs text-[#6B7280] mt-1">You&apos;re all caught up!</p>
        </div>
      ) : (
        <div className="space-y-1 divide-y divide-[#F7F6F3]">
          {recentNotifications.map((n) => (
            <div key={n.id} className="py-3 first:pt-0 last:pb-0">
              <NotificationItem
                n={n}
                onMarkRead={() => {}}
                onClose={() => {}}
              />
            </div>
          ))}
        </div>
      )}

      {notifications.length > 0 && (
        <Link
          href="/notifications"
          className="mt-4 block w-full text-center text-sm text-[#0F8B7E] font-medium hover:text-[#0d7a6e] py-2 rounded-lg hover:bg-[#F7F6F3] transition-colors"
        >
          View all notifications →
        </Link>
      )}
    </div>
  );
}
