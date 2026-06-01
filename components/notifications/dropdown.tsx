"use client";
import Link from "next/link";
import { Notification } from "./types";
import NotificationItem from "./notification-item";

interface Props {
  notifications: Notification[];
  onMarkAllRead: () => void;
  onMarkOneRead: (id: string) => void;
  onClose: () => void;
  isLoading?: boolean;
}

export default function NotificationDropdown({
  notifications,
  onMarkAllRead,
  onMarkOneRead,
  onClose,
  isLoading = false,
}: Props) {
  const latest = notifications.slice(0, 5);
  const unread = notifications.filter((n) => !n.read).length;

  return (
    <div
      className="dropdown-in absolute right-0 top-full mt-2 w-[380px] max-w-[calc(100vw-1.5rem)] bg-white border border-[#E5E7EB] rounded-2xl shadow-lg overflow-hidden z-50"
      role="dialog"
      aria-label="Notifications"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-[#E5E7EB]">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-[#0F1720]">Notifications</h3>
          {unread > 0 && (
            <span className="text-[10px] font-bold text-white bg-[#0F8B7E] px-1.5 py-0.5 rounded-full leading-none">
              {unread} new
            </span>
          )}
        </div>
        {unread > 0 && (
          <button
            onClick={onMarkAllRead}
            disabled={isLoading}
            className="text-xs text-[#0F8B7E] hover:text-[#0d7a6e] disabled:opacity-50 font-medium transition-colors"
          >
            Mark all read
          </button>
        )}
      </div>

      {/* List */}
      <div className="max-h-[420px] overflow-y-auto divide-y divide-[#F7F6F3]">
        {isLoading ? (
          <div className="py-8 text-center">
            <div className="inline-block w-5 h-5 border-2 border-[#E5E7EB] border-t-[#0F8B7E] rounded-full animate-spin" />
            <p className="text-xs text-[#6B7280] mt-2">Loading notifications...</p>
          </div>
        ) : latest.length === 0 ? (
          <div className="py-14 text-center">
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
            <p className="text-sm font-medium text-[#0F1720]">You&apos;re all caught up!</p>
            <p className="text-xs text-[#6B7280] mt-1">No new notifications right now.</p>
          </div>
        ) : (
          latest.map((n) => (
            <NotificationItem
              key={n.id}
              n={n}
              onMarkRead={() => onMarkOneRead(n.id)}
              onClose={onClose}
            />
          ))
        )}
      </div>

      {/* Footer */}
      <div className="border-t border-[#E5E7EB] px-4 py-3">
        <Link
          href="/notifications"
          onClick={onClose}
          className="block w-full text-sm text-center text-[#0F8B7E] font-medium hover:text-[#0d7a6e] transition-colors"
        >
          View all notifications →
        </Link>
      </div>
    </div>
  );
}
