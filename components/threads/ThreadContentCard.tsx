"use client"

import Link from "next/link"
import { useState } from "react"

export type SectionType =
  | "background"
  | "goal"
  | "timeline"
  | "what_worked"
  | "what_failed"
  | "gap"
  | "advice"
  | "preparation"
  | "outcome"

export type Section = {
  id: string
  section_type: SectionType
  content: string
  order_index: number
}

export type Pioneer = {
  id: string
  name: string
  avatar_url: string | null
  college: string | null
  college_tier: string | null
  pioneer_score: number
}

export type ThreadDetail = {
  id: string
  title: string
  status: string
  thread_preview: string | null
  is_visible: boolean
  pioneer: Pioneer
  company: string | null
  role: string | null
  target_role: string | null
  domain: string | null
  college_tier: string | null
  timeline_months: number | null
  sections: Section[]
  reactions: Record<string, number>
  total_reactions: number
  bookmark_count: number
  question_count: number
  thread_score: number
  freshness: number
  pioneer_id?: string
  user_state?: {
    has_bookmarked: boolean
    reaction: string | null
    follows_pioneer: boolean
    is_own: boolean
  }
}

const SECTION_META: Record<
  SectionType,
  { label: string; borderColor: string; bgColor: string; textColor: string }
> = {
  background:  { label: "Background",        borderColor: "border-blue-500",   bgColor: "bg-blue-50",   textColor: "text-blue-700"   },
  goal:        { label: "The Goal",           borderColor: "border-teal-500",   bgColor: "bg-teal-50",   textColor: "text-teal-700"   },
  timeline:    { label: "Timeline",           borderColor: "border-purple-500", bgColor: "bg-purple-50", textColor: "text-purple-700" },
  what_worked: { label: "What Worked",        borderColor: "border-green-500",  bgColor: "bg-green-50",  textColor: "text-green-700"  },
  what_failed: { label: "What Didn't Work",   borderColor: "border-red-400",    bgColor: "bg-red-50",    textColor: "text-red-700"    },
  gap:         { label: "The Gap",            borderColor: "border-orange-500", bgColor: "bg-orange-50", textColor: "text-orange-700" },
  advice:      { label: "Advice",             borderColor: "border-yellow-500", bgColor: "bg-yellow-50", textColor: "text-yellow-700" },
  preparation: { label: "Preparation",        borderColor: "border-teal-500",   bgColor: "bg-teal-50",   textColor: "text-teal-700"   },
  outcome:     { label: "The Outcome",        borderColor: "border-green-500",  bgColor: "bg-green-50",  textColor: "text-green-700"  },
}

const REACTION_META: Record<string, { emoji: string; label: string }> = {
  like:        { emoji: "👍", label: "Like"        },
  insightful:  { emoji: "💡", label: "Insightful"  },
  relatable:   { emoji: "🤝", label: "Relatable"   },
  saved_my_day:{ emoji: "⭐", label: "Saved My Day"},
  must_read:   { emoji: "🔥", label: "Must Read"   },
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

function TierBadge({ tier }: { tier: string | null }) {
  if (!tier) return null
  const styles: Record<string, string> = {
    tier1: "bg-green-100 text-green-700 border border-green-200",
    tier2: "bg-blue-100 text-blue-700 border border-blue-200",
    tier3: "bg-gray-100 text-gray-600 border border-gray-200",
  }
  const labels: Record<string, string> = {
    tier1: "Tier 1",
    tier2: "Tier 2",
    tier3: "Tier 3",
  }
  return (
    <span
      className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${styles[tier] ?? styles.tier3}`}
    >
      {labels[tier] ?? tier}
    </span>
  )
}

type ThreadContentCardProps = {
  thread: ThreadDetail
  questionCount?: number
}

export default function ThreadContentCard({ thread, questionCount }: ThreadContentCardProps) {
  const [activeReaction, setActiveReaction] = useState<string | null>(
    thread.user_state?.reaction ?? null
  )
  const [reactionsCount, setReactionsCount] = useState<Record<string, number>>(
    thread.reactions ?? {}
  )
  const [totalReactions, setTotalReactions] = useState(
    thread.total_reactions ?? 0
  )
  const [bookmarked, setBookmarked] = useState(
    thread.user_state?.has_bookmarked ?? false
  )
  const [bookmarkCount, setBookmarkCount] = useState(
    thread.bookmark_count ?? 0
  )

  const [reactionPending, setReactionPending] = useState<string | null>(null)
  const [bookmarkPending, setBookmarkPending] = useState(false)

  const sortedSections = [...(thread.sections ?? [])].sort(
    (a, b) => a.order_index - b.order_index
  )

  const metaPills = [
    thread.target_role && { label: "🎯 " + thread.target_role },
    thread.domain && { label: "🏢 " + thread.domain },
    thread.company && { label: "💼 " + thread.company },
    thread.timeline_months && {
      label: "⏱ " + thread.timeline_months + " months",
    },
  ].filter(Boolean) as { label: string }[]

  const handleReactionClick = async (reactionType: string) => {
    if (reactionPending) return

    setReactionPending(reactionType)
    const isCurrentlyActive = activeReaction === reactionType
    const previousReaction = activeReaction

    // Optimistic UI updates
    setActiveReaction(isCurrentlyActive ? null : reactionType)

    setReactionsCount((prev) => {
      const next = { ...prev }
      if (previousReaction && next[previousReaction] > 0) {
        next[previousReaction]--
      }
      if (!isCurrentlyActive) {
        next[reactionType] = (next[reactionType] ?? 0) + 1
      }
      return next
    })

    setTotalReactions((prev) => {
      let next = prev
      if (previousReaction) next--
      if (!isCurrentlyActive) next++
      return next
    })

    try {
      if (previousReaction) {
        await fetch("/api/reactions", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ thread_id: thread.id, type: previousReaction }),
        })
      }

      if (!isCurrentlyActive) {
        await fetch("/api/reactions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ thread_id: thread.id, type: reactionType }),
        })
      }
    } catch (err) {
      console.error("Failed to toggle reaction", err)
      setActiveReaction(previousReaction)
      setReactionsCount(thread.reactions ?? {})
      setTotalReactions(thread.total_reactions ?? 0)
    } finally {
      setReactionPending(null)
    }
  }

  const handleBookmarkClick = async () => {
    if (bookmarkPending) return

    setBookmarkPending(true)
    const nextBookmarked = !bookmarked
    setBookmarked(nextBookmarked)
    setBookmarkCount((prev) => prev + (nextBookmarked ? 1 : -1))

    try {
      await fetch("/api/bookmarks", {
        method: nextBookmarked ? "POST" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ thread_id: thread.id }),
      })
    } catch (err) {
      console.error("Failed to toggle bookmark", err)
      setBookmarked(!nextBookmarked)
      setBookmarkCount((prev) => prev + (nextBookmarked ? -1 : 1))
    } finally {
      setBookmarkPending(false)
    }
  }

  return (
    <>
      {/* Back button */}
      <Link
        href="/discovery"
        className="mb-6 inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-4 py-2 text-sm font-semibold text-[#6B7280] shadow-sm transition hover:border-[#0F8B7E]/40 hover:text-[#0F8B7E]"
      >
        ← Discovery
      </Link>

      {/* Thread header card */}
      <div className="rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.04)] sm:p-8">

        {/* Meta pills */}
        {metaPills.length > 0 && (
          <div className="mb-4 flex flex-wrap gap-2">
            {metaPills.map((pill) => (
              <span
                key={pill.label}
                className="rounded-full border border-[#E5E7EB] bg-[#F7F6F3] px-3 py-1 text-xs font-medium text-[#6B7280]"
              >
                {pill.label}
              </span>
            ))}
          </div>
        )}

        {/* Title */}
        <h1 className="font-['DM_Serif_Display',serif] text-2xl leading-snug text-[#0F1720] sm:text-3xl">
          {thread.title}
        </h1>

        {/* Preview */}
        {thread.thread_preview && (
          <p className="mt-3 text-sm leading-relaxed text-[#6B7280]">
            {thread.thread_preview}
          </p>
        )}

        {/* Freshness bar */}
        <div className="mt-5">
          <div className="mb-1 flex items-center justify-between text-xs text-[#6B7280]">
            <span>Freshness</span>
            <span className="font-semibold text-[#0F8B7E]">
              {thread.freshness}%
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E5E7EB]">
            <div
              className="h-full rounded-full bg-[#0F8B7E]"
              style={{ width: `${Math.min(thread.freshness, 100)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Pioneer card */}
      <div className="mt-4 rounded-3xl border border-[#E5E7EB] bg-white p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
        <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-[#0F8B7E]">
          Pioneer
        </p>
        <div className="flex items-center gap-4">
          {thread.pioneer.avatar_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={thread.pioneer.avatar_url}
              alt={thread.pioneer.name}
              className="h-12 w-12 rounded-full object-cover"
            />
          ) : (
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#0F8B7E] text-sm font-bold text-white">
              {getInitials(thread.pioneer.name)}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Link href={`/pioneer-profile/${thread.pioneer.id}`} className="font-semibold text-[#0F1720] hover:text-[#0F8B7E]">
                {thread.pioneer.name}
              </Link>
              <TierBadge tier={thread.pioneer.college_tier} />
            </div>
            {thread.pioneer.college && (
              <p className="mt-0.5 truncate text-sm text-[#6B7280]">
                {thread.pioneer.college}
              </p>
            )}
          </div>
          <div className="flex-shrink-0 text-right">
            <p className="text-xs text-[#6B7280]">Score</p>
            <p className="text-lg font-bold text-[#0F8B7E]">
              ⭐ {thread.pioneer.pioneer_score}
            </p>
          </div>
        </div>
      </div>

      {/* Journey Sections */}
      {sortedSections.length > 0 && (
        <div className="mt-6 space-y-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#6B7280]">
            Journey Sections
          </p>
          {sortedSections.map((section) => {
            const meta =
              SECTION_META[section.section_type as SectionType] ??
              SECTION_META.background
            return (
              <div
                key={section.id}
                className={`rounded-2xl border-l-4 border-[#E5E7EB] bg-white p-5 shadow-[0_4px_16px_rgba(0,0,0,0.03)] ${meta.borderColor}`}
              >
                <span
                  className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${meta.bgColor} ${meta.textColor} mb-3`}
                >
                  {meta.label}
                </span>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#374151]">
                  {section.content}
                </p>
              </div>
            )
          })}
        </div>
      )}

      {/* Reactions */}
      <div className="mt-6 rounded-3xl border border-[#E5E7EB] bg-white p-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
        <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-[#6B7280]">
          Reactions
        </p>
        <div className="flex flex-wrap gap-3">
          {Object.entries(REACTION_META).map(([key, meta]) => {
            const isActive = activeReaction === key
            return (
              <button
                key={key}
                disabled={reactionPending !== null}
                onClick={() => handleReactionClick(key)}
                className={`flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-semibold transition-all duration-200 focus:outline-none ${
                  isActive
                    ? "bg-[#0F8B7E] text-white border-[#0F8B7E] shadow-[0_4px_12px_rgba(15,139,126,0.2)] cursor-pointer"
                    : "border-[#E5E7EB] bg-[#F7F6F3] text-[#374151] hover:bg-white hover:border-[#0F8B7E]/40 cursor-pointer"
                }`}
              >
                <span>{meta.emoji}</span>
                <span className="font-medium">{meta.label}</span>
                <span className={isActive ? "text-white font-bold" : "text-[#0F8B7E] font-bold"}>
                  {reactionsCount[key] ?? 0}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Footer stats */}
      <div className="mt-4 flex gap-3">
        <button
          onClick={handleBookmarkClick}
          disabled={bookmarkPending}
          className={`flex flex-1 items-center justify-center gap-2 rounded-2xl border p-4 text-sm shadow-[0_4px_16px_rgba(0,0,0,0.03)] transition-all duration-200 focus:outline-none ${
            bookmarked
              ? "border-[#0F8B7E] bg-[#0F8B7E] text-white shadow-[0_4px_12px_rgba(15,139,126,0.2)] font-semibold cursor-pointer"
              : "border-[#E5E7EB] bg-white text-[#374151] hover:border-[#0F8B7E]/40 cursor-pointer font-medium"
          }`}
        >
          <span>🔖</span>
          <span className={bookmarked ? "text-white font-bold" : "text-[#0F1720] font-semibold"}>
            {bookmarkCount}
          </span>
          <span className={bookmarked ? "text-white/90" : "text-[#6B7280]"}>
            {bookmarked ? "Bookmarked" : "Bookmarks"}
          </span>
        </button>
        <div className="flex flex-1 items-center justify-center gap-2 rounded-2xl border border-[#E5E7EB] bg-white p-4 text-sm shadow-[0_4px_16px_rgba(0,0,0,0.03)]">
          <span>❓</span>
          <span className="font-semibold text-[#0F1720]">
            {questionCount !== undefined ? questionCount : thread.question_count}
          </span>
          <span className="text-[#6B7280]">Questions</span>
        </div>
        <div className="flex flex-1 items-center justify-center gap-2 rounded-2xl border border-[#E5E7EB] bg-white p-4 text-sm shadow-[0_4px_16px_rgba(0,0,0,0.03)]">
          <span>🏆</span>
          <span className="font-semibold text-[#0F1720]">
            {totalReactions}
          </span>
          <span className="text-[#6B7280]">Reactions</span>
        </div>
      </div>
    </>
  )
}
