"use client";
import { useRouter } from "next/navigation";
import { Notification, NotificationType, timeAgo, getNotificationHref } from "./types";

function NotifIcon({ type }: { type: NotificationType }) {
  const p = {
    width: 16,
    height: 16,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  switch (type) {
    case "follow":
    case "new_follower":
      return (
        <svg {...p}>
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      );
    case "thread_like":
    case "reaction":
      return (
        <svg {...p}>
          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
        </svg>
      );
    case "thread_bookmark":
    case "bookmark":
      return (
        <svg {...p}>
          <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
        </svg>
      );
    case "thread_comment":
    case "comment_reply":
    case "question_answered":
      return (
        <svg {...p}>
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      );
    case "thread_published":
      return (
        <svg {...p}>
          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
        </svg>
      );
    case "new_question":
      return (
        <svg {...p}>
          <circle cx="11" cy="11" r="8" />
          <path d="M11 8v3m0 3v.01" />
        </svg>
      );
    case "score_milestone":
      return (
        <svg {...p}>
          <polygon points="12 2 15.09 10.26 24 10.27 17.18 16.70 20.27 24.96 12 18.53 3.73 24.96 6.82 16.70 0 10.27 8.91 10.26 12 2" />
        </svg>
      );
    default:
      return (
        <svg {...p}>
          <circle cx="11" cy="11" r="8" />
        </svg>
      );
  }
}

interface Props {
  n: Notification;
  onMarkRead: () => void;
  onClose: () => void;
}

export default function NotificationItem({ n, onMarkRead, onClose }: Props) {
  const router = useRouter();
  const href = getNotificationHref(n);
  const hasDestination = href !== "#";

  const sideEffects = () => {
    if (!n.read) onMarkRead();
    onClose();
  };

  const handleMarkRead = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!n.read) onMarkRead();
  };

  const handleDivClick = () => {
    sideEffects();
  };

  const handleAnchorClick = () => {
    sideEffects();
    router.push(href);
  };

  const rowClass = `group relative flex items-start gap-3 px-4 py-3.5 cursor-pointer
    transition-colors duration-150 select-none
    ${!n.read ? "bg-[#f0faf9] hover:bg-[#e6f4f2]" : "bg-white hover:bg-[#F7F6F3]"}`;

  const content = (
    <>
      {!n.read && (
        <span className="absolute left-0 top-3 bottom-3 w-[3px] rounded-r-full bg-[#0F8B7E]" aria-hidden />
      )}

      <div className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5
        ${!n.read ? "bg-[#E8F7F4] text-[#0F8B7E]" : "bg-[#F7F6F3] text-[#9CA3AF]"}`}>
        <NotifIcon type={n.type} />
      </div>

      <div className="flex-1 min-w-0">
        <p className={`text-sm leading-snug
          ${!n.read ? "font-semibold text-[#0F1720]" : "font-medium text-[#0F1720]"}`}>
          {n.label}
        </p>

        {n.thread_title && (
          <p className="text-xs text-[#6B7280] mt-0.5 leading-relaxed line-clamp-1">
            {n.thread_title}
          </p>
        )}

        <div className="flex items-center gap-3 mt-1.5 flex-wrap">
          <span className="text-[11px] text-[#9CA3AF]">{timeAgo(n.created_at)}</span>

          {hasDestination && (
            <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#0F8B7E]
              opacity-0 group-hover:opacity-100 transition-opacity duration-150">
              View
              <svg
                width="10"
                height="10"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </span>
          )}

          {!n.read && (
            <button
              onClick={handleMarkRead}
              className="inline-flex items-center gap-0.5 text-[11px] text-[#9CA3AF]
                hover:text-[#0F8B7E] opacity-0 group-hover:opacity-100
                transition-opacity duration-150"
            >
              <svg
                width="10"
                height="10"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
              Mark read
            </button>
          )}
        </div>
      </div>

      {!n.read && (
        <span className="w-2 h-2 rounded-full bg-[#0F8B7E] flex-shrink-0 mt-2" aria-label="Unread" />
      )}
    </>
  );

  return (
    <div onClick={hasDestination ? handleAnchorClick : handleDivClick} className={rowClass}>
      {content}
    </div>
  );
}
