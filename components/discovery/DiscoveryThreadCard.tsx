"use client"

import Link from "next/link"
import { motion } from "framer-motion"
import type { DiscoverJourney } from "../../lib/discover-types"

type DiscoveryThreadCardProps = {
  thread: DiscoverJourney
}

export default function DiscoveryThreadCard({ thread }: DiscoveryThreadCardProps) {
  const id = thread.thread_id ?? thread.id
  const isFresh = (thread.freshness ?? 0) >= 90

  return (
    <motion.article
      layout
      whileHover={{ y: -4 }}
      transition={{ type: "spring", stiffness: 240, damping: 22 }}
      className="overflow-hidden rounded-[2rem] border border-[#E5E7EB] bg-white p-6 shadow-[0_18px_48px_rgba(15,23,42,0.05)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap gap-2">
            {thread.domain && (
              <span className="rounded-full bg-[#0F8B7E] px-3 py-1 text-xs font-semibold text-white shadow-sm">
                {thread.domain}
              </span>
            )}
            {thread.college_tier && (
              <span className="rounded-full border border-[#E5E7EB] bg-[#F7F6F3] px-3 py-1 text-xs font-semibold text-[#6B7280]">
                {thread.college_tier}
              </span>
            )}
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${isFresh ? "bg-emerald-50 text-emerald-700" : "bg-[#F7F6F3] text-[#6B7280]"}`}>
              {isFresh ? "Fresh" : "Established"}
            </span>
          </div>

          <h2 className="mt-4 text-2xl font-semibold tracking-tight text-[#0F1720]">
            {thread.title}
          </h2>

          <p className="mt-2 text-sm text-[#6B7280]">
            {thread.pioneer.name}
            {thread.target_role && ` • ${thread.target_role}`}
            {thread.timeline_months && ` • ${thread.timeline_months} months`}
          </p>
        </div>

        <div className="rounded-[1.5rem] border border-[#E5E7EB] bg-[#F7F6F3] px-4 py-3 text-right">
          <p className="text-xs uppercase tracking-[0.25em] text-[#9CA3AF]">Freshness</p>
          <p className="mt-1 text-lg font-semibold text-[#0F1720]">{thread.freshness}%</p>
        </div>
      </div>

      {thread.thread_preview && (
        <p className="mt-5 text-sm leading-7 text-[#6B7280]">{thread.thread_preview}</p>
      )}

      {thread.skillset_tags && thread.skillset_tags.length > 0 && (
        <div className="mt-5 flex flex-wrap gap-2">
          {thread.skillset_tags.map((tag) => (
            <span key={tag} className="rounded-full bg-[#F7F6F3] px-3 py-1 text-xs font-medium text-[#6B7280]">
              {tag}
            </span>
          ))}
        </div>
      )}

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#E5E7EB] bg-[#F7F6F3] p-4">
          <p className="text-xs uppercase tracking-[0.25em] text-[#9CA3AF]">Pioneer</p>
          <p className="mt-1 font-semibold text-[#0F1720]">{thread.pioneer.name}</p>
          <p className="mt-1 text-sm text-[#6B7280]">{thread.pioneer.college}</p>
        </div>
        <div className="rounded-2xl border border-[#E5E7EB] bg-[#F7F6F3] p-4">
          <p className="text-xs uppercase tracking-[0.25em] text-[#9CA3AF]">Reactions</p>
          <p className="mt-1 font-semibold text-[#0F1720]">{thread.total_reactions}</p>
          <p className="mt-1 text-sm text-[#6B7280]">{thread.question_count} questions</p>
        </div>
        <div className="rounded-2xl border border-[#E5E7EB] bg-[#F7F6F3] p-4">
          <p className="text-xs uppercase tracking-[0.25em] text-[#9CA3AF]">Bookmarks</p>
          <p className="mt-1 font-semibold text-[#0F1720]">{thread.bookmark_count}</p>
          <p className="mt-1 text-sm text-[#6B7280]">
            {new Date(thread.published_at).toLocaleDateString()}
          </p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-end gap-4">
        <Link
          href={`/thread/${id}`}
          className="rounded-full bg-[#0F8B7E] px-5 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[#0c7368]"
        >
          Open journey
        </Link>
      </div>
    </motion.article>
  )
}