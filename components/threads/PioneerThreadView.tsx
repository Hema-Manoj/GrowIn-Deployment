"use client"

import { useEffect, useState } from "react"
import ThreadContentCard, { ThreadDetail } from "./ThreadContentCard"
import ThreadMetricsPanel from "./ThreadMetricsPanel"
import ThreadQuestionInbox from "./ThreadQuestionInbox"
import DiscussionTimeline from "./DiscussionTimeline"
import { fetchThreadQuestions } from "../lib/growin-questions-client"
import { ThreadQuestion } from "../lib/growin-questions"
import { PremiumLoadingState, PremiumErrorState } from "../ui/premium-state"

type PioneerThreadViewProps = {
  thread: ThreadDetail
}

export default function PioneerThreadView({ thread }: PioneerThreadViewProps) {
  const [questions, setQuestions] = useState<ThreadQuestion[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadNonce, setReloadNonce] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)

    fetchThreadQuestions(thread.id)
      .then((payload) => {
        if (!active) return
        setQuestions(payload.questions)
        setLoading(false)
      })
      .catch((err) => {
        if (!active) return
        setError(err instanceof Error ? err.message : "Failed to load questions.")
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [thread.id, reloadNonce])

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      {/* 1. Untouched Thread Content Card */}
      <ThreadContentCard thread={thread} />

      {/* Pioneer management header */}
      <div className="mt-12 mb-6 border-t border-gray-200 pt-8 flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-['DM_Serif_Display',serif] text-[#0F1720]">
            Pioneer Management Console
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            Track metrics, manage learner questions, and review chronological discussion history.
          </p>
        </div>
        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-extrabold bg-teal-950 text-white shadow-sm">
          ROLE: PIONEER (OWNER)
        </span>
      </div>

      {/* Loading and Error States */}
      {loading ? (
        <div className="mt-8">
          <PremiumLoadingState variant="panel" />
        </div>
      ) : error ? (
        <div className="mt-8">
          <PremiumErrorState
            title="Unable to load management tools"
            message={error}
            onRetry={() => setReloadNonce((prev) => prev + 1)}
            retryLabel="Retry loading inbox"
          />
        </div>
      ) : (
        /* 2. Redesign Additive Consoles - Two Column Layout */
        <div className="mt-8 grid gap-8 lg:grid-cols-3">
          {/* Left Column (Wide) - Question Management & Discussion History */}
          <div className="lg:col-span-2 space-y-8">
            <ThreadQuestionInbox
              threadId={thread.id}
              questions={questions}
              onQuestionsUpdated={setQuestions}
            />
            <DiscussionTimeline questions={questions} />
          </div>

          {/* Right Column (Sidebar) - Performance & Quick Health Metrics */}
          <div className="lg:col-span-1">
            <div className="lg:sticky lg:top-8">
              <ThreadMetricsPanel
                totalReactions={thread.total_reactions}
                bookmarkCount={thread.bookmark_count}
                questions={questions}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
