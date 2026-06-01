"use client"

import { ThreadQuestion } from "../lib/growin-questions"

type ThreadMetricsPanelProps = {
  totalReactions: number | undefined
  bookmarkCount: number | undefined
  questions: ThreadQuestion[]
}

export default function ThreadMetricsPanel({
  totalReactions = 0,
  bookmarkCount = 0,
  questions = [],
}: ThreadMetricsPanelProps) {
  // Calculations based on actual Q&A lifecycle state in database
  const questionsAsked = questions.length
  
  // A question has an AI answer if its status is anything other than "pending"
  const questionsAnsweredByAI = questions.filter(q => q.status !== "pending").length
  
  // A question is answered by a pioneer if its status is "answered"
  const questionsAnsweredByPioneer = questions.filter(q => q.status === "answered").length
  
  // Pending pioneer responses are those with "escalated" status
  const pendingPioneerResponses = questions.filter(q => q.status === "escalated").length
  
  // Resolved questions are those that are "answered" or "closed"
  const resolvedQuestions = questions.filter(q => q.status === "answered" || q.status === "closed").length

  // Quick Health Summary Metrics
  const aiCoveragePct = questionsAsked > 0 
    ? Math.round((questionsAnsweredByAI / questionsAsked) * 100) 
    : 0

  return (
    <div className="space-y-6">
      {/* Section A: Thread Performance */}
      <div className="rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.02)]">
        <h3 className="text-sm font-bold uppercase tracking-wider text-[#0F8B7E] mb-4 flex items-center gap-2">
          <span>📊</span> Thread Performance
        </h3>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-2 lg:grid-cols-2">

          {/* Total Reactions */}
          <div className="rounded-2xl bg-[#F7F6F3] p-4 border border-[#E5E7EB]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">Total Reactions</p>
            <p className="mt-1.5 text-2xl font-bold text-[#0F1720]">{totalReactions}</p>
          </div>

          {/* Bookmarks / Saves */}
          <div className="rounded-2xl bg-[#F7F6F3] p-4 border border-[#E5E7EB]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">Bookmarks / Saves</p>
            <p className="mt-1.5 text-2xl font-bold text-[#0F1720]">{bookmarkCount}</p>
          </div>

          {/* Questions Asked */}
          <div className="rounded-2xl bg-[#F7F6F3] p-4 border border-[#E5E7EB]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">Questions Asked</p>
            <p className="mt-1.5 text-2xl font-bold text-[#0F1720]">{questionsAsked}</p>
          </div>

          {/* Questions Answered by AI */}
          <div className="rounded-2xl bg-[#F7F6F3] p-4 border border-[#E5E7EB]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">Answered by AI</p>
            <p className="mt-1.5 text-2xl font-bold text-teal-800">{questionsAnsweredByAI}</p>
          </div>

          {/* Questions Answered by Pioneer */}
          <div className="rounded-2xl bg-[#F7F6F3] p-4 border border-[#E5E7EB]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">Answered by Pioneer</p>
            <p className="mt-1.5 text-2xl font-bold text-[#0F8B7E]">{questionsAnsweredByPioneer}</p>
          </div>

          {/* Pending Pioneer Responses */}
          <div className="rounded-2xl bg-[#F7F6F3] p-4 border border-[#E5E7EB]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">Pending Responses</p>
            <p className="mt-1.5 text-2xl font-bold text-amber-600">{pendingPioneerResponses}</p>
          </div>

          {/* Resolved Questions */}
          <div className="rounded-2xl bg-[#F7F6F3] p-4 border border-[#E5E7EB]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">Resolved Questions</p>
            <p className="mt-1.5 text-2xl font-bold text-green-700">{resolvedQuestions}</p>
          </div>
        </div>
      </div>

      {/* Section D: Quick Health Summary */}
      <div className="rounded-3xl border border-[#E5E7EB] bg-gradient-to-br from-teal-50 to-white p-6 shadow-[0_8px_30px_rgba(15,139,126,0.03)] border-l-4 border-l-[#0F8B7E]">
        <h3 className="text-sm font-bold uppercase tracking-wider text-[#0F8B7E] mb-4 flex items-center gap-2">
          <span>🩺</span> Quick Health Summary
        </h3>
        <div className="space-y-3.5">
          <div className="flex justify-between items-center text-sm border-b border-teal-100/50 pb-2">
            <span className="text-[#6B7280] font-medium">Questions Pending</span>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
              {pendingPioneerResponses} needs attention
            </span>
          </div>

          <div className="flex justify-between items-center text-sm border-b border-teal-100/50 pb-2">
            <span className="text-[#6B7280] font-medium">Questions Resolved</span>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-green-100 text-green-800">
              {resolvedQuestions} resolved
            </span>
          </div>

          <div className="flex justify-between items-center text-sm border-b border-teal-100/50 pb-2">
            <span className="text-[#6B7280] font-medium">AI Coverage</span>
            <span className="text-sm font-bold text-teal-900">
              {aiCoveragePct}% coverage
            </span>
          </div>

          <div className="flex justify-between items-center text-sm">
            <span className="text-[#6B7280] font-medium">Pioneer Response Count</span>
            <span className="text-sm font-bold text-[#0F1720]">
              {questionsAnsweredByPioneer} replies
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
