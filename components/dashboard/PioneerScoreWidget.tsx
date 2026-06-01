"use client"

import { useEffect, useState } from "react"
import { motion } from "framer-motion"
import { PremiumErrorState, PremiumLoadingState } from "../ui/premium-state"

type ScoreActivity = {
  id: string
  event_type: string
  delta: number
  created_at: string
  label: string
}

type ScoreBreakdown = {
  thread_published: number
  question_answered: number
  reaction_received: number
  follower_gained: number
  thread_bookmarked: number
  thread_unpublished: number
  reaction_removed: number
  follower_lost: number
}

type PioneerScoreResponse = {
  total_score: number
  weekly_score: number
  rank: number | null
  breakdown: ScoreBreakdown
  recent_activity: ScoreActivity[]
}

export default function PioneerScoreWidget() {
  const [data, setData] = useState<PioneerScoreResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshIndex, setRefreshIndex] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function fetchScoreDetails() {
      setLoading(true)
      setError(null)
      try {
        const response = await fetch("/api/pioneer_score", {
          signal: controller.signal,
          cache: "no-store",
        })

        if (!response.ok) {
          const payload = (await response.json().catch(() => null)) as { error?: string } | null
          throw new Error(payload?.error ?? "Unable to load your pioneer score details")
        }

        const payload = (await response.json()) as PioneerScoreResponse
        setData(payload)
      } catch (err) {
        if (controller.signal.aborted) return
        setError(err instanceof Error ? err.message : "An unexpected error occurred.")
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void fetchScoreDetails()

    return () => controller.abort()
  }, [refreshIndex])

  if (loading) {
    return <PremiumLoadingState variant="panel" className="mt-4" />
  }

  if (error) {
    return (
      <PremiumErrorState
        title="Could not load your score ledger"
        message={error}
        onRetry={() => setRefreshIndex((prev) => prev + 1)}
        retryLabel="Retry loading"
      />
    )
  }

  if (!data) return null

  const breakdownLabels: { key: keyof ScoreBreakdown; label: string; color: string }[] = [
    { key: "thread_published", label: "Published Threads", color: "bg-[#0F8B7E]" },
    { key: "question_answered", label: "Answers Provided", color: "bg-emerald-500" },
    { key: "reaction_received", label: "Reactions Received", color: "bg-indigo-500" },
    { key: "thread_bookmarked", label: "Bookmarks/Saves", color: "bg-amber-500" },
    { key: "follower_gained", label: "Followers Gained", color: "bg-pink-500" },
  ]

  // Calculate sum of positive score parts to show breakdown ratios
  const sumPositive = breakdownLabels.reduce((sum, item) => sum + Math.max(0, data.breakdown[item.key] || 0), 0)

  return (
    <div className="space-y-6">
      
      {/* 1. Metric cards grid */}
      <div className="grid grid-cols-3 gap-4">
        
        {/* Total Score Card */}
        <div className="relative overflow-hidden rounded-3xl border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#1E293B] p-4 text-left shadow-[0_8px_30px_rgba(0,0,0,0.01)]">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-12 bg-[radial-gradient(circle_at_top_right,rgba(15,139,126,0.08),transparent_55%)]" />
          <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#6B7280] dark:text-[#9CA3AF]">
            Total Score
          </p>
          <p className="mt-2 text-2xl font-bold text-[#0F8B7E] dark:text-[#34D399]">
            {data.total_score}
          </p>
        </div>

        {/* Weekly Gains Card */}
        <div className="relative overflow-hidden rounded-3xl border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#1E293B] p-4 text-left shadow-[0_8px_30px_rgba(0,0,0,0.01)]">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-12 bg-[radial-gradient(circle_at_top_right,rgba(16,185,129,0.08),transparent_55%)]" />
          <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#6B7280] dark:text-[#9CA3AF]">
            Weekly Gains
          </p>
          <p className="mt-2 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {data.weekly_score >= 0 ? `+${data.weekly_score}` : data.weekly_score}
          </p>
        </div>

        {/* Leaderboard Rank Card */}
        <div className="relative overflow-hidden rounded-3xl border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#1E293B] p-4 text-left shadow-[0_8px_30px_rgba(0,0,0,0.01)]">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-12 bg-[radial-gradient(circle_at_top_right,rgba(99,102,241,0.08),transparent_55%)]" />
          <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#6B7280] dark:text-[#9CA3AF]">
            Leaderboard
          </p>
          <p className="mt-2 text-2xl font-bold text-indigo-600 dark:text-indigo-400">
            {data.rank ? `#${data.rank}` : "Unranked"}
          </p>
        </div>

      </div>

      {/* 2. Score Breakdown list */}
      <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-5 border border-[#E5E7EB] dark:border-[#334155] space-y-4">
        <h4 className="text-xs font-bold text-[#0F1720] dark:text-white uppercase tracking-wider">
          Score Breakdown
        </h4>

        <div className="space-y-3">
          {breakdownLabels.map((item) => {
            const score = data.breakdown[item.key] || 0
            const percentage = sumPositive > 0 ? Math.max(0, Math.round((score / sumPositive) * 100)) : 0

            return (
              <div key={item.key} className="space-y-1">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-semibold text-[#6B7280] dark:text-[#9CA3AF]">
                    {item.label}
                  </span>
                  <span className="font-bold text-[#0F1720] dark:text-white">
                    {score >= 0 ? `+${score}` : score} ({percentage}%)
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-[#F7F6F3] dark:bg-[#0F172A] w-full overflow-hidden">
                  <div
                    className={`h-full ${item.color} rounded-full`}
                    style={{ width: `${percentage}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* 3. Recent Ledger Events feed */}
      <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-5 border border-[#E5E7EB] dark:border-[#334155] space-y-4">
        <h4 className="text-xs font-bold text-[#0F1720] dark:text-white uppercase tracking-wider">
          Recent Activity Ledger
        </h4>

        {data.recent_activity.length === 0 ? (
          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] italic text-center py-4">
            No score events registered yet.
          </p>
        ) : (
          <div className="space-y-3 max-h-[220px] overflow-y-auto pr-1">
            {data.recent_activity.map((activity) => (
              <div
                key={activity.id}
                className="flex justify-between items-center p-3 rounded-2xl bg-[#F7F6F3] dark:bg-[#0F172A] border border-[#E5E7EB] dark:border-[#334155] text-xs transition-all duration-300"
              >
                <div className="space-y-0.5 min-w-0 flex-1">
                  <p className="font-bold text-[#0F1720] dark:text-white truncate">
                    {activity.label}
                  </p>
                  <p className="text-[10px] text-[#9CA3AF]">
                    {new Date(activity.created_at).toLocaleDateString()}
                  </p>
                </div>
                <span
                  className={`ml-3 font-extrabold text-sm px-2.5 py-0.5 rounded-full ${
                    activity.delta >= 0
                      ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                      : "bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400"
                  }`}
                >
                  {activity.delta >= 0 ? `+${activity.delta}` : activity.delta}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  )
}
