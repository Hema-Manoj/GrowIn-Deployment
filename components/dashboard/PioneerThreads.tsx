"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { motion } from "framer-motion"
import { PremiumEmptyState, PremiumErrorState, PremiumLoadingState } from "../ui/premium-state"

type DraftThreadCard = {
  thread_id: string
  title: string
  status: string
  domain: string | null
  target_role: string | null
  company: string | null
  college_tier: string | null
  section_count: number
  created_at: string
}

type PublishedThreadCard = {
  thread_id: string
  title: string
  company: string | null
  role: string | null
  target_role: string | null
  domain: string | null
  college_tier: string | null
  timeline_months: number | null
  thread_preview: string | null
  skillset_tags: string[]
  total_reactions: number
  bookmark_count: number
  question_count: number
  thread_score: number
  freshness: number
  published_at: string | null
}

type MineResponse = {
  published: PublishedThreadCard[]
  drafts: DraftThreadCard[]
  total: number
}

export default function PioneerThreads() {
  const [activeTab, setActiveTab] = useState<"published" | "drafts">("published")
  const [data, setData] = useState<MineResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshIndex, setRefreshIndex] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function fetchPioneerThreads() {
      setLoading(true)
      setError(null)
      try {
        const response = await fetch("/api/threads?view=mine", {
          signal: controller.signal,
          cache: "no-store",
        })

        if (!response.ok) {
          const payload = (await response.json().catch(() => null)) as { error?: string } | null
          throw new Error(payload?.error ?? "Unable to load your career journeys")
        }

        const payload = (await response.json()) as MineResponse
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

    void fetchPioneerThreads()

    return () => controller.abort()
  }, [refreshIndex])

  if (loading) {
    return <PremiumLoadingState variant="panel" />
  }

  if (error) {
    return (
      <PremiumErrorState
        title="Could not load your journeys"
        message={error}
        onRetry={() => setRefreshIndex((prev) => prev + 1)}
        retryLabel="Retry loading"
      />
    )
  }

  const publishedThreads = data?.published || []
  const draftThreads = data?.drafts || []

  return (
    <div className="space-y-6">
      
      {/* Tabs Switcher and Create Thread CTA */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-[#E5E7EB] dark:border-[#334155] pb-4">
        <div className="flex gap-2 p-1 bg-[#F7F6F3] dark:bg-[#0F172A] rounded-full border border-[#E5E7EB] dark:border-[#334155]">
          <button
            onClick={() => setActiveTab("published")}
            className={`px-5 py-2 rounded-full text-xs font-bold transition-all ${
              activeTab === "published"
                ? "bg-[#0F8B7E] text-white shadow-sm"
                : "text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#0F1720] dark:hover:text-white"
            }`}
          >
            Published ({publishedThreads.length})
          </button>
          <button
            onClick={() => setActiveTab("drafts")}
            className={`px-5 py-2 rounded-full text-xs font-bold transition-all ${
              activeTab === "drafts"
                ? "bg-[#0F8B7E] text-white shadow-sm"
                : "text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#0F1720] dark:hover:text-white"
            }`}
          >
            Drafts ({draftThreads.length})
          </button>
        </div>

        <Link
          href="/interview"
          className="w-full sm:w-auto text-center px-5 py-2.5 rounded-full bg-[#0F8B7E] hover:bg-[#0c7368] text-xs font-bold text-white transition-all shadow-sm flex items-center justify-center gap-2 group"
        >
          <span className="text-sm font-semibold">+</span> Create New Thread
        </Link>
      </div>

      {activeTab === "published" ? (
        publishedThreads.length === 0 ? (
          <PremiumEmptyState
            title="No published journeys"
            message="Share your career journey so that hundreds of aspiring learners can trace your footprints, learn from your background, and avoid gaps."
            action={{ label: "Start a Career Interview", href: "/interview" }}
          />
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="grid gap-6 md:grid-cols-2"
          >
            {publishedThreads.map((thread) => (
              <motion.article
                key={thread.thread_id}
                whileHover={{ y: -4 }}
                className="overflow-hidden rounded-3xl border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#1E293B] p-6 shadow-[0_10px_30px_rgba(0,0,0,0.02)] transition-all duration-300 flex flex-col justify-between"
              >
                <div>
                  <div className="flex flex-wrap gap-2">
                    <span className="rounded-full bg-[#E8F7F4] dark:bg-[#0F8B7E]/20 px-2.5 py-0.5 text-[10px] font-bold text-[#0F8B7E] dark:text-[#34D399]">
                      {thread.domain}
                    </span>
                    {thread.college_tier && (
                      <span className="rounded-full border border-[#E5E7EB] dark:border-[#334155] bg-[#F7F6F3] dark:bg-[#0F172A] px-2.5 py-0.5 text-[10px] font-bold text-[#6B7280] dark:text-[#9CA3AF]">
                        {thread.college_tier.toUpperCase()}
                      </span>
                    )}
                  </div>

                  <h4 className="mt-4 text-lg font-bold text-[#0F1720] dark:text-white leading-snug line-clamp-2">
                    {thread.title}
                  </h4>

                  <p className="mt-2 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                    {thread.role} {thread.company && `at ${thread.company}`}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-[#E5E7EB] dark:border-[#334155]">
                  <div className="grid grid-cols-3 gap-2 text-center bg-[#F7F6F3] dark:bg-[#0F172A] rounded-2xl p-3 mb-4">
                    <div>
                      <p className="text-[10px] uppercase font-bold text-[#9CA3AF]">Reactions</p>
                      <p className="text-sm font-bold text-[#0F1720] dark:text-white mt-0.5">
                        {thread.total_reactions}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase font-bold text-[#9CA3AF]">Saves</p>
                      <p className="text-sm font-bold text-[#0F1720] dark:text-white mt-0.5">
                        {thread.bookmark_count}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase font-bold text-[#9CA3AF]">Questions</p>
                      <p className="text-sm font-bold text-[#0F1720] dark:text-white mt-0.5">
                        {thread.question_count}
                      </p>
                    </div>
                  </div>

                  <div className="flex justify-between items-center gap-4">
                    <span className="text-[10px] text-[#9CA3AF] font-semibold">
                      Score weight: {thread.thread_score}
                    </span>
                    <Link
                      href={`/thread/${thread.thread_id}`}
                      className="text-xs font-bold text-[#0F8B7E] dark:text-[#34D399] hover:underline flex items-center gap-1 group"
                    >
                      View details <span className="transition-transform group-hover:translate-x-0.5">→</span>
                    </Link>
                  </div>
                </div>
              </motion.article>
            ))}
          </motion.div>
        )
      ) : (
        draftThreads.length === 0 ? (
          <PremiumEmptyState
            title="No draft journeys"
            message="Any career interviews you start but do not publish will appear here as drafts. You can resume them at any time."
            action={{ label: "Start a Career Interview", href: "/interview" }}
          />
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="grid gap-6 md:grid-cols-2"
          >
            {draftThreads.map((thread) => {
              // Calculate completion percentage: assuming typical thread has 5 sections
              const maxSections = 5
              const completionPercentage = Math.min(100, Math.round((thread.section_count / maxSections) * 100))

              return (
                <motion.article
                  key={thread.thread_id}
                  whileHover={{ y: -4 }}
                  className="overflow-hidden rounded-3xl border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#1E293B] p-6 shadow-[0_10px_30px_rgba(0,0,0,0.02)] transition-all duration-300 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex flex-wrap gap-2">
                      <span className="rounded-full bg-[#E8F7F4] dark:bg-[#0F8B7E]/20 px-2.5 py-0.5 text-[10px] font-bold text-[#0F8B7E] dark:text-[#34D399]">
                        {thread.domain || "General"}
                      </span>
                      <span className="rounded-full border border-orange-200 dark:border-orange-500/20 bg-orange-50 dark:bg-orange-500/10 px-2.5 py-0.5 text-[10px] font-bold text-orange-600 dark:text-orange-400">
                        In Progress ({completionPercentage}%)
                      </span>
                    </div>

                    <h4 className="mt-4 text-lg font-bold text-[#0F1720] dark:text-white leading-snug line-clamp-2">
                      {thread.title || "(Untitled Career Journey)"}
                    </h4>

                    <p className="mt-2 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                      Target: {thread.target_role || "Dream Job"}
                    </p>
                  </div>

                  <div className="mt-6 pt-4 border-t border-[#E5E7EB] dark:border-[#334155] space-y-4">
                    {/* Completion bar */}
                    <div className="space-y-1.5">
                      <div className="flex justify-between items-center text-[10px] font-bold text-[#6B7280] dark:text-[#9CA3AF]">
                        <span>Section Progress</span>
                        <span>{thread.section_count} / {maxSections} blocks</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#F7F6F3] dark:bg-[#0F172A] w-full overflow-hidden">
                        <div
                          className="h-full bg-orange-500 rounded-full"
                          style={{ width: `${completionPercentage}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex justify-between items-center gap-4">
                      <span className="text-[10px] text-[#9CA3AF]">
                        Started {new Date(thread.created_at).toLocaleDateString()}
                      </span>
                      <Link
                        href={`/interview?session_id=${thread.thread_id}`}
                        className="text-xs font-bold text-orange-600 dark:text-orange-400 hover:underline flex items-center gap-1 group"
                      >
                        Resume interview <span className="transition-transform group-hover:translate-x-0.5">→</span>
                      </Link>
                    </div>
                  </div>
                </motion.article>
              )
            })}
          </motion.div>
        )
      )}
    </div>
  )
}
