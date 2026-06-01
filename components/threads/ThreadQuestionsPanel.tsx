"use client"

import { FormEvent, useEffect, useRef, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { askQuestion, escalateQuestion, fetchThreadQuestions } from "../lib/growin-questions-client"
import type { ThreadQuestion, QuestionStatus } from "../lib/growin-questions"
import { getQuestionBadgeClass, getQuestionBadgeLabel } from "../lib/growin-questions"
import { PremiumEmptyState, PremiumErrorState, PremiumLoadingState } from "../ui/premium-state"

type ThreadQuestionsPanelProps = {
    thread: {
        slug: string
        title: string
        description: string
        sections: {
            title: string
            body: string
        }[]
        pioneer: {
            name: string
            currentRole: string
            responseTime: string
        }
    }
    sharedQuestions?: ThreadQuestion[]
    setSharedQuestions?: React.Dispatch<React.SetStateAction<ThreadQuestion[]>>
    sharedLoading?: boolean
    setSharedLoading?: React.Dispatch<React.SetStateAction<boolean>>
    sharedError?: string | null
    setSharedError?: React.Dispatch<React.SetStateAction<string | null>>
    sharedReloadNonce?: number
    setSharedReloadNonce?: React.Dispatch<React.SetStateAction<number>>
}

const statusText: Record<QuestionStatus, string> = {
    pending: "Waiting for AI review",
    ai_answered: "AI answered",
    escalated: "Pioneer notified",
    answered: "Answered",
    closed: "Closed",
}

const confidenceLabel = (confidence: number) => `${confidence}% confidence`

function autosizeTextarea(textarea: HTMLTextAreaElement | null) {
    if (!textarea) {
        return
    }

    textarea.style.height = "auto"
    textarea.style.height = `${Math.max(textarea.scrollHeight, 120)}px`
}

export default function ThreadQuestionsPanel({
    thread,
    sharedQuestions,
    setSharedQuestions,
    sharedLoading,
    setSharedLoading,
    sharedError,
    setSharedError,
    sharedReloadNonce,
    setSharedReloadNonce,
}: ThreadQuestionsPanelProps) {
    const [internalQuestions, setInternalQuestions] = useState<ThreadQuestion[]>([])
    const [internalLoading, setInternalLoading] = useState(true)
    const [internalError, setInternalError] = useState<string | null>(null)
    const [internalReloadNonce, setInternalReloadNonce] = useState(0)

    const questions = sharedQuestions !== undefined ? sharedQuestions : internalQuestions
    const setQuestions = setSharedQuestions !== undefined ? setSharedQuestions : setInternalQuestions
    const loading = sharedLoading !== undefined ? sharedLoading : internalLoading
    const setLoading = setSharedLoading !== undefined ? setSharedLoading : setInternalLoading
    const error = sharedError !== undefined ? sharedError : internalError
    const setError = setSharedError !== undefined ? setSharedError : setInternalError
    const reloadNonce = sharedReloadNonce !== undefined ? sharedReloadNonce : internalReloadNonce
    const setReloadNonce = setSharedReloadNonce !== undefined ? setSharedReloadNonce : setInternalReloadNonce

    const [submitting, setSubmitting] = useState(false)
    const [escalatingId, setEscalatingId] = useState<string | null>(null)
    const [notice, setNotice] = useState<{ message: string; isError?: boolean } | null>(null)
    const [questionText, setQuestionText] = useState("")
    const textareaRef = useRef<HTMLTextAreaElement | null>(null)
    const noticeTimerRef = useRef<number | null>(null)

    useEffect(() => {
        if (sharedQuestions !== undefined) {
            return
        }

        let active = true

        setLoading(true)
        setError(null)

        fetchThreadQuestions(thread.slug)
            .then((payload) => {
                if (!active) {
                    return
                }

                setQuestions(payload.questions)
                setLoading(false)
            })
            .catch((fetchError) => {
                if (!active) {
                    return
                }

                setError(fetchError instanceof Error ? fetchError.message : "Unable to load questions")
                setLoading(false)
            })

        return () => {
            active = false
            if (noticeTimerRef.current) {
                window.clearTimeout(noticeTimerRef.current)
            }
        }
    }, [thread.slug, reloadNonce, sharedQuestions])

    useEffect(() => {
        return () => {
            if (noticeTimerRef.current) {
                window.clearTimeout(noticeTimerRef.current)
            }
        }
    }, [])

    const showNotice = (message: string, isError = false) => {
        setNotice({ message, isError })

        if (noticeTimerRef.current) {
            window.clearTimeout(noticeTimerRef.current)
        }

        noticeTimerRef.current = window.setTimeout(() => {
            setNotice(null)
        }, 4000)
    }
    const pollForAiAnswer = (questionId: string, threadSlug: string) => {
        const MAX_ATTEMPTS = 20   // 20 × 3s = 60s max
        const INTERVAL_MS = 3000
        let attempts = 0

        const interval = window.setInterval(async () => {
            attempts++
            try {
                const payload = await fetchThreadQuestions(threadSlug)
                const updated = payload.questions.find((q) => q.id === questionId)

                if (updated && updated.status !== "pending") {
                    setQuestions((current) =>
                        current.map((item) => (item.id === questionId ? updated : item))
                    )
                    window.clearInterval(interval)
                    return
                }
            } catch {
                // silently ignore transient fetch errors during polling
            }

            if (attempts >= MAX_ATTEMPTS) {
                window.clearInterval(interval)
            }
        }, INTERVAL_MS)
    }

    const submitQuestion = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()

        const trimmed = questionText.trim()
        if (!trimmed || submitting) {
            return
        }

        if (trimmed.length < 10) {
            setError("Question must be at least 10 characters.")
            return
        }
        if (trimmed.length > 500) {
            setError("Question must be under 500 characters.")
            return
        }

        const optimisticQuestion: ThreadQuestion = {
            id: `question-${Date.now()}`,
            threadId: thread.slug,
            question: trimmed,
            aiAnswer: "Generating an answer from the thread...",
            pioneerAnswer: "Awaiting the pioneer's reply.",
            confidence: 0,
            status: "pending",
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            escalatedAt: null,
            pioneer: {
                name: thread.pioneer.name,
                role: thread.pioneer.currentRole,
                avatar: thread.pioneer.name
                    .split(" ")
                    .map((part) => part[0])
                    .slice(0, 2)
                    .join("")
                    .toUpperCase(),
                responseTime: thread.pioneer.responseTime.toLowerCase(),
            },
        }

        setSubmitting(true)
        setQuestions((current) => [optimisticQuestion, ...current])
        setQuestionText("")
        autosizeTextarea(textareaRef.current)

        try {
            const response = await askQuestion({
                threadId: thread.slug,
                question: trimmed,
            })

            setQuestions((current) =>
                current.map((item) => (item.id === optimisticQuestion.id ? response.question : item))
            )

            // Start polling if AI answer not ready yet
            if (response.question.status === "pending") {
                pollForAiAnswer(response.question.id, thread.slug)
            }

            showNotice("Question submitted. The pioneer has been notified.")
        } catch (submitError) {
            setQuestions((current) => current.filter((item) => item.id !== optimisticQuestion.id))
            showNotice(
                submitError instanceof Error ? submitError.message : "Unable to submit question",
                true
            )
        } finally {
            setSubmitting(false)
        }
    }

    const escalate = async (questionId: string) => {
        if (escalatingId) {
            return
        }

        const currentQuestion = questions.find((item) => item.id === questionId)
        if (!currentQuestion) {
            return
        }

        setEscalatingId(questionId)
        setQuestions((current) =>
            current.map((item) =>
                item.id === questionId
                    ? {
                        ...item,
                        status: item.status === "answered" ? item.status : "escalated",
                        pioneerAnswer: "Pioneer has been notified.",
                        updatedAt: new Date().toISOString(),
                    }
                    : item
            )
        )

        try {
            const response = await escalateQuestion({ threadId: thread.slug, questionId })
            setQuestions((current) => current.map((item) => (item.id === questionId ? response.question : item)))
            showNotice("Pioneer has been notified.")
        } catch (escalationError) {
            setQuestions((current) => current.map((item) => (item.id === questionId ? currentQuestion : item)))
            showNotice(
                escalationError instanceof Error ? escalationError.message : "Unable to escalate question",
                true
            )
        } finally {
            setEscalatingId(null)
        }
    }

    return (
        <motion.section
            variants={{ hidden: { opacity: 0, y: 16 }, visible: { opacity: 1, y: 0 } }}
            id="ask-pioneer"
            className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm"
        >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.35em] text-teal-700">Q&A preview</p>
                    <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">Ask something specific and compare answers.</h2>
                    <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-600">
                        Use this space to ask the pioneer a practical question about the path, tradeoffs, or timeline.
                    </p>
                </div>
                <div className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.3em] text-slate-500">
                    AI + pioneer
                </div>
            </div>

            {notice ? (
                <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`mt-5 rounded-2xl border px-4 py-3 text-sm font-medium ${notice.isError
                        ? "border-rose-200 bg-rose-50 text-rose-900"
                        : "border-teal-200 bg-teal-50 text-teal-900"
                        }`}
                >
                    {notice.message}
                </motion.div>
            ) : null}

            <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_360px] xl:items-start">
                <div className="space-y-4">
                    <div className="rounded-[2rem] border border-teal-100 bg-gradient-to-br from-teal-50 to-white p-5 shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-[0.35em] text-teal-700">Ask the pioneer</p>
                                <p className="mt-2 text-sm text-slate-600">Your question will sit next to the AI answer so the difference is easy to compare.</p>
                            </div>
                            <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-teal-900 shadow-sm">Learner input</span>
                        </div>

                        <form onSubmit={submitQuestion} className="mt-4 flex flex-col gap-3">
                            <textarea
                                ref={textareaRef}
                                value={questionText}
                                onChange={(event) => {
                                    setQuestionText(event.target.value)
                                    autosizeTextarea(event.target as HTMLTextAreaElement)
                                }}
                                placeholder="Ask a question about the tradeoffs, timeline, or portfolio decisions."
                                className="min-h-28 w-full rounded-3xl border border-slate-200 bg-white dark:bg-slate-900 px-4 py-3 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 outline-none transition-all focus:border-teal-500 dark:focus:border-teal-400 focus:ring-2 focus:ring-teal-500/20 caret-teal-600"
                            />
                            <div className="flex flex-wrap items-center gap-3">
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="rounded-full bg-teal-950 px-5 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                                >
                                    {submitting ? "Generating answer..." : "Submit question"}
                                </button>
                                <p className="text-sm text-slate-500">The AI answer appears instantly, then the pioneer can reply or be escalated.</p>
                            </div>
                        </form>
                    </div>

                    {loading ? (
                        <PremiumLoadingState variant="panel" />
                    ) : error ? (
                        <PremiumErrorState
                            title="The Q&A feed could not be loaded."
                            message={error}
                            onRetry={() => setReloadNonce((value) => value + 1)}
                            retryLabel="Retry questions"
                        />
                    ) : questions.length === 0 ? (
                        <div className="relative overflow-hidden rounded-[2rem] border border-dashed border-[#E5E7EB] bg-white p-8 shadow-[0_12px_30px_rgba(0,0,0,0.02)]">
                            <div className="pointer-events-none absolute -left-8 top-0 h-32 w-32 rounded-full bg-[#0F8B7E]/5 blur-3xl" />
                            <div className="pointer-events-none absolute -right-8 bottom-0 h-32 w-32 rounded-full bg-teal-100/30 blur-3xl" />

                            <div className="relative flex flex-col items-center text-center max-w-xl mx-auto">
                                <span className="text-4xl mb-4">💬</span>
                                <h3 className="font-['DM_Serif_Display',serif] text-2xl text-[#0F1720] font-semibold">
                                    No questions yet
                                </h3>
                                <p className="mt-2 text-sm text-[#6B7280]">
                                    Be the first learner to ask a question! Get instant AI answers compiled from the journey, or escalate it directly to the Pioneer.
                                </p>

                                <div className="mt-6 w-full text-left bg-[#F7F6F3] rounded-2xl p-5 border border-[#E5E7EB]">
                                    <p className="text-xs font-extrabold uppercase tracking-widest text-[#0F8B7E] mb-3">
                                        Be the first learner to ask about:
                                    </p>
                                    <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm text-[#374151] font-semibold">
                                        <li className="flex items-center gap-2">
                                            <span className="text-[#0F8B7E]">✓</span> Study strategy
                                        </li>
                                        <li className="flex items-center gap-2">
                                            <span className="text-[#0F8B7E]">✓</span> Projects & portfolio
                                        </li>
                                        <li className="flex items-center gap-2">
                                            <span className="text-[#0F8B7E]">✓</span> Interview preparation
                                        </li>
                                        <li className="flex items-center gap-2">
                                            <span className="text-[#0F8B7E]">✓</span> Career decisions
                                        </li>
                                        <li className="flex items-center gap-2 col-span-2">
                                            <span className="text-[#0F8B7E]">✓</span> Timeline & pacing
                                        </li>
                                    </ul>
                                </div>

                                <div className="mt-6 w-full text-left">
                                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 pl-1">
                                        Click a chip to autofill your question:
                                    </p>
                                    <div className="flex flex-wrap gap-2">
                                        {[
                                            { label: "📚 Study Strategy", text: "What was your day-to-day study strategy like when preparing for this role?" },
                                            { label: "🚀 Projects", text: "What projects or portfolio work made the biggest impact in your applications?" },
                                            { label: "💼 Interview Prep", text: "How did you structure your interview preparation and practice?" },
                                            { label: "🧭 Career Decisions", text: "How did you decide on this career path and handle the major tradeoffs?" }
                                        ].map((chip) => (
                                            <button
                                                key={chip.label}
                                                type="button"
                                                onClick={() => {
                                                    setQuestionText(chip.text)
                                                    if (textareaRef.current) {
                                                        textareaRef.current.focus()
                                                        setTimeout(() => {
                                                            autosizeTextarea(textareaRef.current)
                                                        }, 50)
                                                    }
                                                }}
                                                className="rounded-full border border-[#E5E7EB] bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-[#0F8B7E] hover:text-[#0F8B7E] hover:bg-[#E8F7F4]/30 cursor-pointer"
                                            >
                                                {chip.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            <AnimatePresence initial={false}>
                                {questions.map((question) => (
                                    <motion.article
                                        key={question.id}
                                        layout
                                        initial={{ opacity: 0, y: 12 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: -8 }}
                                        className="rounded-[1.75rem] border border-slate-200 bg-slate-50 p-5 shadow-sm"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-3">
                                            <p className="text-sm font-semibold text-slate-900">{question.question}</p>
                                            <span className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.25em] ${getQuestionBadgeClass(question.status)}`}>
                                                {getQuestionBadgeLabel(question.status)}
                                            </span>
                                        </div>

                                        <div className="mt-4 grid gap-4 grid-cols-1">
                                            <div className="rounded-2xl border border-teal-100 bg-teal-50 p-4 shadow-[0_12px_30px_rgba(15,139,126,0.08)]">
                                                <div className="flex items-center justify-between gap-3">
                                                    <p className="text-xs uppercase tracking-[0.3em] text-teal-700">AI answer</p>
                                                    <span className="rounded-full bg-white px-2 py-1 text-[11px] font-semibold text-teal-900">{confidenceLabel(question.confidence)}</span>
                                                </div>
                                                <p className="mt-3 text-sm leading-7 text-slate-700">{question.aiAnswer}</p>
                                                <div className="mt-4 flex flex-wrap gap-3">
                                                    <button
                                                        type="button"
                                                        onClick={() => escalate(question.id)}
                                                        disabled={escalatingId === question.id || question.status === "answered" || question.status === "closed"}
                                                        className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-teal-200 hover:text-teal-900 disabled:cursor-not-allowed disabled:opacity-60"
                                                    >
                                                        Not satisfied?
                                                    </button>
                                                    <span className="rounded-full bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-900">
                                                        {statusText[question.status]}
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="rounded-2xl border border-slate-200 bg-white p-4">
                                                <div className="flex items-start gap-3">
                                                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-teal-950 text-sm font-semibold text-white">
                                                        {question.pioneer.avatar}
                                                    </div>
                                                    <div className="flex-1">
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <p className="text-sm font-semibold text-slate-900">{question.pioneer.name}</p>
                                                            <span className="rounded-full bg-slate-100 px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500">
                                                                {question.pioneer.role}
                                                            </span>
                                                        </div>
                                                        <p className="mt-1 text-xs text-slate-500">{question.pioneer.responseTime}</p>
                                                    </div>
                                                </div>
                                                <p className="mt-4 text-sm leading-7 text-slate-700">{question.pioneerAnswer}</p>
                                                <p className="mt-4 text-xs font-medium uppercase tracking-[0.25em] text-slate-400">
                                                    Updated {new Date(question.updatedAt).toLocaleString()}
                                                </p>
                                            </div>
                                        </div>
                                    </motion.article>
                                ))}
                            </AnimatePresence>
                        </div>
                    )}
                </div>

                <aside className="xl:sticky xl:top-8 xl:self-start">
                    <div className="rounded-[2rem] border border-slate-200 bg-white p-5 shadow-sm">
                        <p className="text-xs font-semibold uppercase tracking-[0.35em] text-teal-700">Question status</p>
                        <div className="mt-4 grid gap-3">
                            {(["pending", "ai_answered", "escalated", "answered", "closed"] as QuestionStatus[]).map((status) => (
                                <div key={status} className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
                                    <span className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.25em] ${getQuestionBadgeClass(status)}`}>
                                        {getQuestionBadgeLabel(status)}
                                    </span>
                                    <span className="text-slate-500">{statusText[status]}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </aside>
            </div>
        </motion.section>
    )
}
