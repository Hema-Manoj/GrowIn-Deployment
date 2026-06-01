"use client"

import { useState } from "react"
import { ThreadQuestion } from "../lib/growin-questions"
import { answerQuestion, closeQuestion } from "../lib/growin-questions-client"

type ThreadQuestionInboxProps = {
  threadId: string
  questions: ThreadQuestion[]
  onQuestionsUpdated: (updatedQuestions: ThreadQuestion[]) => void
}

export default function ThreadQuestionInbox({
  threadId,
  questions,
  onQuestionsUpdated,
}: ThreadQuestionInboxProps) {
  const [activeTab, setActiveTab] = useState<"escalated" | "ai_answered" | "answered" | "closed">("escalated")
  const [answeringQId, setAnsweringQId] = useState<string | null>(null)
  const [replyText, setReplyText] = useState("")
  const [submittingReply, setSubmittingReply] = useState(false)
  const [closingQId, setClosingQId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Filter questions into groups
  const escalatedQ = questions.filter(q => q.status === "escalated")
  const aiAnsweredQ = questions.filter(q => q.status === "ai_answered" || q.status === "pending")
  const answeredQ = questions.filter(q => q.status === "answered")
  const closedQ = questions.filter(q => q.status === "closed")

  const getGroupList = () => {
    switch (activeTab) {
      case "escalated": return escalatedQ
      case "ai_answered": return aiAnsweredQ
      case "answered": return answeredQ
      case "closed": return closedQ
      default: return escalatedQ
    }
  }

  const activeQuestions = getGroupList()

  const handleAnswerSubmit = async (questionId: string) => {
    const trimmed = replyText.trim()
    if (!trimmed || trimmed.length < 10 || submittingReply) {
      setError("Answer must be at least 10 characters.")
      return
    }

    setSubmittingReply(true)
    setError(null)

    try {
      const response = await answerQuestion({
        threadId,
        questionId,
        answer: trimmed,
      })

      // Update parent questions state safely
      const updatedList = questions.map(q => {
        if (q.id === questionId) {
          return {
            ...q,
            ...response.question,
            question: response.question.question ?? q.question,
            threadId: response.question.threadId ?? q.threadId,
            aiAnswer: (response.question.aiAnswer && response.question.aiAnswer !== "Generating an answer...") 
              ? response.question.aiAnswer 
              : q.aiAnswer,
            asker: response.question.asker?.id ? response.question.asker : q.asker,
            createdAt: response.question.createdAt ?? q.createdAt,
          }
        }
        return q
      })
      onQuestionsUpdated(updatedList)
      
      // Reset state
      setAnsweringQId(null)
      setReplyText("")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit answer.")
    } finally {
      setSubmittingReply(false)
    }
  }

  const handleCloseQuestion = async (questionId: string) => {
    if (closingQId) return
    setClosingQId(questionId)
    setError(null)

    try {
      const response = await closeQuestion({
        threadId,
        questionId,
      })

      const updatedList = questions.map(q => {
        if (q.id === questionId) {
          return {
            ...q,
            ...response.question,
            question: response.question.question ?? q.question,
            threadId: response.question.threadId ?? q.threadId,
            aiAnswer: (response.question.aiAnswer && response.question.aiAnswer !== "Generating an answer...") 
              ? response.question.aiAnswer 
              : q.aiAnswer,
            asker: response.question.asker?.id ? response.question.asker : q.asker,
            createdAt: response.question.createdAt ?? q.createdAt,
          }
        }
        return q
      })
      onQuestionsUpdated(updatedList)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to close question.")
    } finally {
      setClosingQId(null)
    }
  }

  function getInitials(name: string) {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2)
  }

  // Get descriptive status labels
  const tabMeta = [
    { key: "escalated" as const, label: "Needs Response", count: escalatedQ.length, color: "text-amber-600 bg-amber-50 border-amber-200" },
    { key: "ai_answered" as const, label: "AI Review Completed", count: aiAnsweredQ.length, color: "text-teal-700 bg-teal-50 border-teal-200" },
    { key: "answered" as const, label: "Answered", count: answeredQ.length, color: "text-green-700 bg-green-50 border-green-200" },
    { key: "closed" as const, label: "Closed", count: closedQ.length, color: "text-gray-500 bg-gray-50 border-gray-200" },
  ]

  return (
    <div className="rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-[0_8px_30px_rgba(0,0,0,0.02)]">
      <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-4 mb-4">
        <h3 className="text-sm font-bold uppercase tracking-wider text-[#0F8B7E] flex items-center gap-2">
          <span>📥</span> Question Management Inbox
        </h3>
        <span className="text-xs text-gray-500 font-semibold bg-[#F7F6F3] border border-[#E5E7EB] rounded-full px-2.5 py-0.5">
          {questions.length} total questions
        </span>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800">
          {error}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 mb-6">
        {tabMeta.map(tab => (
          <button
            key={tab.key}
            onClick={() => {
              setActiveTab(tab.key)
              setAnsweringQId(null)
              setError(null)
            }}
            className={`flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold transition-all ${
              activeTab === tab.key
                ? "bg-[#0F8B7E] text-white border-[#0F8B7E] shadow-sm scale-102"
                : "bg-white text-gray-600 border-[#E5E7EB] hover:border-[#0F8B7E]/40"
            }`}
          >
            <span>{tab.label}</span>
            <span className={`inline-flex items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
              activeTab === tab.key ? "bg-white/25 text-white" : "bg-gray-100 text-gray-700"
            }`}>
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Questions list */}
      <div className="space-y-4">
        {activeQuestions.length === 0 ? (
          <div className="text-center py-12 border border-dashed border-gray-200 rounded-2xl bg-[#F7F6F3]">
            <span className="text-3xl">📭</span>
            <p className="mt-3 text-sm font-medium text-gray-500">No questions in this section</p>
          </div>
        ) : (
          activeQuestions.map(q => {
            const authorName = q.asker?.name || "Anonymous Learner"
            const authorAvatar = q.asker?.avatar_url
            const showNeedsResponse = q.status === "escalated"

            return (
              <div
                key={q.id}
                className={`rounded-2xl border bg-white p-5 shadow-[0_2px_8px_rgba(0,0,0,0.01)] transition-all ${
                  answeringQId === q.id ? "border-[#0F8B7E] ring-1 ring-[#0F8B7E]/20" : "border-[#E5E7EB]"
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  {/* Asker avatar and metadata */}
                  <div className="flex items-center gap-3">
                    {authorAvatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={authorAvatar}
                        alt={authorName}
                        className="h-9 w-9 rounded-full object-cover border border-[#E5E7EB]"
                      />
                    ) : (
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-950 text-xs font-bold text-white uppercase">
                        {getInitials(authorName)}
                      </div>
                    )}
                    <div>
                      <p className="text-sm font-bold text-[#0F1720]">{authorName}</p>
                      <p className="text-[10px] text-gray-500 font-medium">
                        Asked {new Date(q.createdAt).toLocaleDateString()} at {new Date(q.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>

                  {/* Badges */}
                  <div className="flex flex-wrap gap-2">
                    {showNeedsResponse && (
                      <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-800 border border-amber-200">
                        🚨 Needs Response
                      </span>
                    )}
                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                      q.status === "escalated" ? "bg-amber-50 text-amber-700 border border-amber-200" :
                      q.status === "ai_answered" ? "bg-teal-50 text-teal-700 border border-teal-200" :
                      q.status === "answered" ? "bg-green-50 text-green-700 border border-green-200" :
                      "bg-gray-50 text-gray-500 border border-gray-200"
                    }`}>
                      {q.status === "escalated" ? "Escalated" :
                       q.status === "ai_answered" ? "AI Answered" :
                       q.status === "answered" ? "Answered" : "Closed"}
                    </span>
                  </div>
                </div>

                {/* Question content */}
                <p className="mt-4 text-sm font-semibold leading-relaxed text-[#0F1720]">
                  {q.question}
                </p>

                {/* AI Answer preview (if any and not answered by Pioneer yet) */}
                {q.aiAnswer && q.status !== "answered" && q.status !== "closed" && (
                  <div className="mt-3.5 rounded-xl border border-teal-100 bg-teal-50/50 p-4">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-[#0F8B7E]">AI Suggested Answer</p>
                    <p className="mt-1 text-xs text-slate-700 leading-relaxed italic">{q.aiAnswer}</p>
                  </div>
                )}

                {/* Pioneer Answer preview (if answered already) */}
                {q.pioneerAnswer && (
                  <div className="mt-3.5 rounded-xl border border-[#E5E7EB] bg-[#F7F6F3] p-4">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-[#0F8B7E]">Your Answer</p>
                    <p className="mt-1 text-xs text-[#0F1720] leading-relaxed font-medium">{q.pioneerAnswer}</p>
                    {q.pioneerAnsweredAt && (
                      <p className="mt-2 text-[9px] font-semibold text-gray-400">
                        Answered on {new Date(q.pioneerAnsweredAt).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                )}

                {/* Inline Action Buttons */}
                <div className="mt-4 flex flex-wrap items-center justify-end gap-2.5 pt-3.5 border-t border-[#F7F6F3]">
                  {q.status !== "closed" && (
                    <button
                      type="button"
                      disabled={closingQId === q.id}
                      onClick={() => handleCloseQuestion(q.id)}
                      className="rounded-full border border-gray-200 bg-white px-4 py-2 text-xs font-bold text-gray-600 transition hover:bg-gray-50 hover:border-gray-300 disabled:opacity-50"
                    >
                      {closingQId === q.id ? "Closing..." : "Close Question"}
                    </button>
                  )}

                  {showNeedsResponse && answeringQId !== q.id && (
                    <button
                      type="button"
                      onClick={() => {
                        setAnsweringQId(q.id)
                        setReplyText(q.pioneerAnswer && q.pioneerAnswer !== "Awaiting the pioneer's reply." ? q.pioneerAnswer : "")
                      }}
                      className="rounded-full bg-[#0F8B7E] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#0c7368] hover:-translate-y-0.5 shadow-sm"
                    >
                      Answer Question
                    </button>
                  )}
                </div>

                {/* Answering Form (inline expanded) */}
                {answeringQId === q.id && (
                  <div className="mt-4 rounded-xl border border-[#0F8B7E]/20 bg-teal-50/20 p-4">
                    <label className="block text-xs font-bold text-teal-900 uppercase tracking-wider mb-2">
                      Write your reply as Pioneer
                    </label>
                    <textarea
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Share your practical expertise, lessons learned, or advice..."
                      className="w-full min-h-24 rounded-xl border border-[#E5E7EB] bg-white text-slate-900 placeholder-slate-400 outline-none transition focus:border-[#0F8B7E] focus:ring-1 focus:ring-[#0F8B7E]/20"
                    />
                    <div className="mt-3 flex items-center justify-end gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setAnsweringQId(null)
                          setReplyText("")
                          setError(null)
                        }}
                        className="rounded-full border border-gray-200 bg-white px-3.5 py-1.5 text-xs font-bold text-gray-600 hover:bg-gray-50"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={submittingReply || replyText.trim().length < 10}
                        onClick={() => handleAnswerSubmit(q.id)}
                        className="rounded-full bg-teal-950 px-4 py-1.5 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {submittingReply ? "Submitting..." : "Submit Answer"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
