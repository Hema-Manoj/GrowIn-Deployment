"use client"

import { ThreadQuestion } from "../lib/growin-questions"

type DiscussionTimelineProps = {
  questions: ThreadQuestion[]
}

export default function DiscussionTimeline({ questions }: DiscussionTimelineProps) {
  // Sort chronologically (oldest first)
  const sortedQuestions = [...questions].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  )

  function getInitials(name: string) {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2)
  }

  return (
    <div className="rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.02)]">
      <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-4 mb-6">
        <h3 className="text-sm font-bold uppercase tracking-wider text-[#0F8B7E] flex items-center gap-2">
          <span>💬</span> Full Discussion Timeline
        </h3>
        <span className="text-xs text-gray-500 font-semibold bg-[#F7F6F3] border border-[#E5E7EB] rounded-full px-2.5 py-0.5">
          {sortedQuestions.length} entries
        </span>
      </div>

      {sortedQuestions.length === 0 ? (
        <div className="text-center py-12 border border-dashed border-gray-200 rounded-2xl bg-[#F7F6F3]">
          <span className="text-3xl">💬</span>
          <p className="mt-3 text-sm font-medium text-gray-500">No discussions yet on this thread</p>
        </div>
      ) : (
        <div className="relative border-l border-gray-200 ml-4 pl-6 space-y-8 py-2">
          {sortedQuestions.map((q, index) => {
            const askerName = q.asker?.name || "Anonymous Learner"
            const askerAvatar = q.asker?.avatar_url
            const hasPioneerAnswer = q.pioneerAnswer && q.pioneerAnswer !== "Awaiting the pioneer's reply."

            return (
              <div key={q.id} className="relative group">
                {/* Timeline Connector Dot */}
                <div className="absolute -left-[31px] top-1.5 flex h-4 w-4 items-center justify-center rounded-full border border-white bg-[#0F8B7E] ring-4 ring-teal-50 transition-all group-hover:scale-110" />

                {/* Timeline Entry Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#0F8B7E]">
                      #{index + 1}
                    </span>
                    <span className="text-xs text-gray-400 font-medium">
                      {new Date(q.createdAt).toLocaleDateString()} at {new Date(q.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                  <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                    q.status === "escalated" ? "bg-amber-100 text-amber-800 border border-amber-200" :
                    q.status === "ai_answered" ? "bg-teal-50 text-teal-700 border border-teal-200" :
                    q.status === "answered" ? "bg-green-50 text-green-700 border border-green-200" :
                    "bg-gray-100 text-gray-600 border border-gray-200"
                  }`}>
                    {q.status === "escalated" ? "Escalated" :
                     q.status === "ai_answered" ? "AI Answered" :
                     q.status === "answered" ? "Pioneer Answered" : "Closed"}
                  </span>
                </div>

                {/* Main Entry Card */}
                <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_2px_8px_rgba(0,0,0,0.01)] hover:border-gray-300 transition-all">
                  {/* The Question */}
                  <div className="flex gap-3 mb-4">
                    {askerAvatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={askerAvatar}
                        alt={askerName}
                        className="h-8 w-8 rounded-full object-cover border border-[#E5E7EB] flex-shrink-0"
                      />
                    ) : (
                      <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-teal-950 text-[10px] font-bold text-white uppercase">
                        {getInitials(askerName)}
                      </div>
                    )}
                    <div>
                      <p className="text-xs font-bold text-gray-400">LEARNER QUESTION</p>
                      <p className="mt-0.5 text-sm font-semibold text-[#0F1720]">
                        {q.question}
                      </p>
                    </div>
                  </div>

                  {/* Answers Stack */}
                  <div className="grid gap-3 grid-cols-1 mt-4 pt-4 border-t border-[#F7F6F3]">
                    {/* AI Answer Column */}
                    <div className="rounded-xl border border-teal-100 bg-teal-50/30 p-3.5">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-[9px] font-bold uppercase tracking-widest text-[#0F8B7E]">
                          🤖 AI RESPONSE
                        </span>
                        {q.confidence > 0 && (
                          <span className="bg-white px-1.5 py-0.5 rounded text-[9px] font-bold text-teal-800 border border-teal-100 shadow-sm">
                            {q.confidence}% confidence
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed font-medium">
                        {q.aiAnswer || "Generating answer..."}
                      </p>
                    </div>

                    {/* Pioneer Answer Column */}
                    <div className={`rounded-xl border p-3.5 ${
                      hasPioneerAnswer 
                        ? "border-[#E5E7EB] bg-[#F7F6F3]" 
                        : "border-dashed border-gray-200 bg-gray-50/50"
                    }`}>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-[9px] font-bold uppercase tracking-widest text-slate-500">
                          🌟 PIONEER RESPONSE
                        </span>
                        {q.pioneerAnsweredAt && (
                          <span className="text-[9px] font-semibold text-gray-400">
                            {new Date(q.pioneerAnsweredAt).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                      <p className={`text-xs leading-relaxed font-medium ${
                        hasPioneerAnswer ? "text-[#0F1720]" : "text-gray-400 italic"
                      }`}>
                        {hasPioneerAnswer ? q.pioneerAnswer : "Awaiting response from Pioneer."}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
