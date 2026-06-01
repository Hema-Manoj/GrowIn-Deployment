"use client"

import { ThreadQuestion } from "../lib/growin-questions"

type LearnerQuestionHistoryProps = {
  questions: ThreadQuestion[]
  currentUserId?: string | null
}

export default function LearnerQuestionHistory({
  questions = [],
  currentUserId,
}: LearnerQuestionHistoryProps) {
  // Filter questions to show ONLY those asked by currently logged-in user
  const myQuestions = questions.filter(
    (q) => q.is_own || (currentUserId && q.asker?.id === currentUserId)
  )

  if (myQuestions.length === 0) {
    return null // Return null so it doesn't clutter the page if the user hasn't asked anything
  }

  // Get status badge label and styles as requested
  const getStatusDisplay = (status: string) => {
    switch (status) {
      case "pending":
        return { label: "Pending", styles: "bg-slate-100 text-slate-700 border-slate-200" }
      case "escalated":
        return { label: "Escalated", styles: "bg-amber-100 text-amber-800 border-amber-200" }
      case "closed":
        return { label: "Closed", styles: "bg-gray-100 text-gray-500 border-gray-200" }
      case "answered":
        return { label: "Pioneer Answered", styles: "bg-green-100 text-green-800 border-green-200" }
      case "ai_answered":
        return { label: "AI Answered", styles: "bg-teal-100 text-teal-800 border-teal-200" }
      default:
        return { label: status, styles: "bg-slate-100 text-slate-600 border-slate-200" }
    }
  }

  return (
    <div className="mt-8 rounded-[2rem] border border-[#E5E7EB] bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-4 mb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#0F8B7E]">Track Your Lifecycle</p>
          <h3 className="mt-1 text-xl font-bold tracking-tight text-[#0F1720]">
            My Questions On This Thread
          </h3>
        </div>
        <span className="text-xs text-[#0F8B7E] font-bold bg-[#E8F7F4] border border-teal-100 rounded-full px-3 py-1">
          {myQuestions.length} asked
        </span>
      </div>

      <div className="space-y-6">
        {myQuestions.map((q) => {
          const status = getStatusDisplay(q.status)

          return (
            <div
              key={q.id}
              className="rounded-2xl border border-[#E5E7EB] bg-[#F7F6F3] p-5 shadow-[0_2px_8px_rgba(0,0,0,0.01)] hover:border-[#0F8B7E]/20 hover:bg-white transition-all duration-200"
            >
              {/* Question Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3 pb-3 border-b border-gray-200/50">
                <span className="text-[10px] font-bold text-gray-400">
                  SUBMITTED {new Date(q.createdAt).toLocaleDateString()} at {new Date(q.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
                <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase border ${status.styles}`}>
                  {status.label}
                </span>
              </div>

              {/* The Question */}
              <p className="text-sm font-bold text-[#0F1720] leading-relaxed">
                {q.question}
              </p>

              {/* The Answers Stack */}
              <div className="mt-4 space-y-3">
                {/* AI Answer (Always exists unless completely pending) */}
                {q.aiAnswer && q.status !== "pending" && (
                  <div className="rounded-xl border border-teal-100 bg-teal-50/40 p-3.5">
                    <p className="text-[9px] font-extrabold uppercase tracking-widest text-[#0F8B7E]">
                      🤖 Instant AI Answer
                    </p>
                    <p className="mt-1 text-xs text-slate-700 leading-relaxed font-medium">
                      {q.aiAnswer}
                    </p>
                  </div>
                )}

                {/* Pioneer Answer (If exists and has been authored) */}
                {q.pioneerAnswer && q.pioneerAnswer !== "Awaiting the pioneer's reply." && (
                  <div className="rounded-xl border border-amber-100 bg-amber-50/20 p-3.5 border-l-4 border-l-[#0F8B7E]">
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-[9px] font-extrabold uppercase tracking-widest text-[#0F8B7E]">
                        🌟 Verified Pioneer Answer
                      </p>
                      {q.pioneerAnsweredAt && (
                        <span className="text-[9px] font-semibold text-gray-400">
                          {new Date(q.pioneerAnsweredAt).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#0F1720] leading-relaxed font-semibold">
                      {q.pioneerAnswer}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
