"use client";
import { useState } from "react";

export interface ScoreBreakdown {
  thread_published:  number;
  question_answered: number;
  reaction_received: number;
  follower_gained:   number;
  thread_bookmarked: number;
}

interface Props {
  score: number;
  breakdown?: ScoreBreakdown;
  children: React.ReactNode;
}

const LABELS: { key: keyof ScoreBreakdown; label: string }[] = [
  { key: "thread_published",  label: "Threads Published"  },
  { key: "question_answered", label: "Questions Answered" },
  { key: "reaction_received", label: "Reactions Received" },
  { key: "follower_gained",   label: "Followers Gained"   },
  { key: "thread_bookmarked", label: "Threads Bookmarked" },
];

const DEFAULT_BREAKDOWN: ScoreBreakdown = {
  thread_published:  100,
  question_answered: 30,
  reaction_received: 10,
  follower_gained:   20,
  thread_bookmarked: 20,
};

export default function ScoreTooltip({ score, breakdown = DEFAULT_BREAKDOWN, children }: Props) {
  const [visible, setVisible] = useState(false);

  return (
    <div
      className="relative inline-block"
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
    >
      {children}

      {visible && (
        <div
          role="tooltip"
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-3 w-60 bg-white border border-[#E5E7EB] rounded-2xl shadow-lg p-4 z-50 pointer-events-none"
        >
          <p className="text-[10px] font-semibold text-[#9CA3AF] uppercase tracking-widest mb-3">
            Score Breakdown
          </p>
          <ul className="space-y-2">
            {LABELS.filter((l) => breakdown[l.key] > 0).map((l) => (
              <li key={l.key} className="flex items-center justify-between">
                <span className="text-[13px] text-[#0F1720]">{l.label}</span>
                <span className="text-[13px] font-semibold text-[#0F8B7E]">+{breakdown[l.key]}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 pt-3 border-t border-[#E5E7EB] flex items-center justify-between">
            <span className="text-sm font-semibold text-[#0F1720]">Total</span>
            <span className="text-sm font-bold text-[#0F8B7E]">{score}</span>
          </div>
          {/* Arrow */}
          <div className="absolute top-full left-1/2 -translate-x-1/2 w-3 h-3 bg-white border-r border-b border-[#E5E7EB] rotate-45 -mt-1.5" />
        </div>
      )}
    </div>
  );
}
