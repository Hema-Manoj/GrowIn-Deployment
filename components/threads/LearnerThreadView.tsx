"use client"

import { useEffect, useState } from "react"
import ThreadContentCard, { ThreadDetail } from "./ThreadContentCard"
import ThreadQuestionsPanel from "./ThreadQuestionsPanel"
import LearnerQuestionHistory from "./LearnerQuestionHistory"
import { fetchThreadQuestions } from "../lib/growin-questions-client"
import { ThreadQuestion } from "../lib/growin-questions"

type LearnerThreadViewProps = {
  thread: ThreadDetail
  currentUser: { id: string } | null
}

export default function LearnerThreadView({ thread, currentUser }: LearnerThreadViewProps) {
  // Lifted Q&A state to bind both panels for instant reactive synchronization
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

  const sortedSections = [...(thread.sections ?? [])].sort(
    (a, b) => a.order_index - b.order_index
  )

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      {/* 1. Original Untouched Thread Content */}
      <ThreadContentCard thread={thread} questionCount={questions.length} />

      {/* 2. Interactive Ask Pioneer & Q&A Panel with Shared Lifted State */}
      <div className="mt-8">
        <ThreadQuestionsPanel
          thread={{
            slug: thread.id,
            title: thread.title,
            description: thread.thread_preview || "",
            sections: sortedSections.map((s) => ({
              title: s.section_type,
              body: s.content,
            })),
            pioneer: {
              name: thread.pioneer.name,
              currentRole: thread.role || "Mentor",
              responseTime: "Usually in 24 hours",
            },
          }}
          sharedQuestions={questions}
          setSharedQuestions={setQuestions}
          sharedLoading={loading}
          setSharedLoading={setLoading}
          sharedError={error}
          setSharedError={setError}
          sharedReloadNonce={reloadNonce}
          setSharedReloadNonce={setReloadNonce}
        />
      </div>

      {/* 3. Additive Learner Question History and Lifecycle Tracker */}
      <LearnerQuestionHistory 
        questions={questions} 
        currentUserId={currentUser?.id} 
      />
    </div>
  )
}
