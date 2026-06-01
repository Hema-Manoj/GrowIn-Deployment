"use client"

import { useEffect, useMemo, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { PremiumEmptyState, PremiumErrorState, PremiumLoadingState } from "../ui/premium-state"

type GapConsensusProps = {
  className?: string
  targetRole?: string
  collegeTier?: string
}

type GapSkill = {
  id: string
  label: string
  description: string
  score: number
}

type GapStrategy = {
  id: string
  title: string
  description: string
  impact: string
}

type GapConsensusData = {
  targetRole: string
  collegeTier: string
  matchedThreadsCount: number
  confidenceScore: number
  topSkillGaps: GapSkill[]
  topStrategies: GapStrategy[]
}

type GapConsensusApiItem = {
  id?: string
  label?: string
  title?: string
  name?: string
  description?: string
  summary?: string
  score?: number
  percentage?: number
  percent?: number
  impact?: string
}

type GapConsensusApiResponse = {
  targetRole?: string
  collegeTier?: string
  matchedThreadsCount?: number
  matched_threads_count?: number
  confidenceScore?: number
  confidence_score?: number
  topSkillGaps?: GapConsensusApiItem[]
  top_skill_gaps?: GapConsensusApiItem[]
  topStrategies?: GapConsensusApiItem[]
  top_strategies?: GapConsensusApiItem[]
}

const defaultTargetRole = "SDE-2"
const defaultCollegeTier = "tier3"

function clampScore(value: number) {
  return Math.min(100, Math.max(0, Math.round(value)))
}

function normalizeText(value: unknown, fallback: string) {
  return typeof value === "string" && value.trim().length > 0 ? value : fallback
}

function normalizeScore(value: unknown) {
  if (typeof value !== "number" || Number.isNaN(value)) {
    return 0
  }

  return clampScore(value)
}

function normalizeGapConsensus(payload: GapConsensusApiResponse, targetRole: string, collegeTier: string): GapConsensusData {
  const topSkillGaps = (payload.topSkillGaps ?? payload.top_skill_gaps ?? []).map((item, index) => ({
    id: normalizeText(item.id, `gap-${index}`),
    label: normalizeText(item.label ?? item.title ?? item.name, `Skill gap ${index + 1}`),
    description: normalizeText(item.description ?? item.summary, "No description available."),
    score: normalizeScore(item.score ?? item.percentage ?? item.percent),
  }))

  const topStrategies = (payload.topStrategies ?? payload.top_strategies ?? []).map((item, index) => ({
    id: normalizeText(item.id, `strategy-${index}`),
    title: normalizeText(item.title ?? item.label ?? item.name, `Strategy ${index + 1}`),
    description: normalizeText(item.description ?? item.summary, "No strategy summary available."),
    impact: normalizeText(item.impact, "High impact"),
  }))

  return {
    targetRole: normalizeText(payload.targetRole, targetRole),
    collegeTier: normalizeText(payload.collegeTier, collegeTier),
    matchedThreadsCount: Math.max(0, Math.round(payload.matchedThreadsCount ?? payload.matched_threads_count ?? 0)),
    confidenceScore: clampScore(payload.confidenceScore ?? payload.confidence_score ?? 0),
    topSkillGaps,
    topStrategies,
  }
}

function LoadingSkeleton() {
  return <PremiumLoadingState variant="detail" />
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <PremiumErrorState title="The AI consensus feed could not be loaded." message={message} onRetry={onRetry} retryLabel="Retry" />
}

function EmptyState({ targetRole, collegeTier }: { targetRole: string; collegeTier: string }) {
  return (
    <PremiumEmptyState
      title={`We could not synthesize gaps for ${targetRole}.`}
      message={`The API returned no matched threads for a ${collegeTier} profile. Try a different target role, tier, or wait until the dataset is populated.`}
      suggestions={[
        {
          title: "Use a different role",
          description: "Narrow the role definition to surface stronger matching threads.",
        },
        {
          title: "Try another tier",
          description: "Switch college tier to widen the matching pool.",
        },
      ]}
    />
  )
}

export default function GapConsensus({
  className = "",
  targetRole = defaultTargetRole,
  collegeTier = defaultCollegeTier,
}: GapConsensusProps) {
  const prefersReducedMotion = useReducedMotion()
  const [open, setOpen] = useState(true)
  const [retryKey, setRetryKey] = useState(0)
  // "idle" = not yet requested by user; no API call is made until the user clicks Generate
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle")
  const [data, setData] = useState<GapConsensusData | null>(null)
  const [errorMessage, setErrorMessage] = useState("We could not reach the gap consensus endpoint.")

  const endpoint = useMemo(
    () => `/api/gap_consensus?target_role=${encodeURIComponent(targetRole)}&college_tier=${encodeURIComponent(collegeTier)}`,
    [targetRole, collegeTier]
  )

  useEffect(() => {
    // Do NOT auto-fetch on mount or on refresh.
    // The API is only called when the user explicitly triggers generation (status === "loading").
    if (status === "idle") return

    const controller = new AbortController()

    async function loadConsensus() {
      try {
        const response = await fetch(endpoint, {
          signal: controller.signal,
          headers: {
            Accept: "application/json",
          },
        })

        if (!response.ok) {
          // Try to parse structured error responses. For known 'soft' 422 cases
          // (insufficient_data / no_section_content) show the empty state instead
          // of surfacing an error to the user.
          try {
            const errBody = (await response.json()) as { error?: string; message?: string; thread_count?: number }
            const code = errBody.error ?? ''
            if (response.status === 422 && (code === 'insufficient_data' || code === 'no_section_content')) {
              const emptyData: GapConsensusData = {
                targetRole: targetRole,
                collegeTier: collegeTier,
                matchedThreadsCount: errBody.thread_count ?? 0,
                confidenceScore: 0,
                topSkillGaps: [],
                topStrategies: [],
              }
              setData(emptyData)
              setStatus('success')
              return
            }

            const detail = errBody.message ?? errBody.error ?? `Request failed with status ${response.status}.`
            throw new Error(detail)
          } catch {
            // If parsing fails, fall back to throwing a generic HTTP error
            throw new Error(`Request failed with status ${response.status}.`)
          }
        }

        const payload = (await response.json()) as GapConsensusApiResponse
        setData(normalizeGapConsensus(payload, targetRole, collegeTier))
        setStatus("success")
      } catch (error) {
        if (controller.signal.aborted) {
          return
        }

        setData(null)
        setStatus("error")

        let msg = "An unexpected error occurred."
        if (error instanceof Error) {
          const m = error.message ?? ''
          if (m.includes('status 422') || m.includes('insufficient_data') || m.includes('no_section_content')) {
            msg = 'Insufficient data in this field.'
          } else {
            msg = m
          }
        }

        setErrorMessage(msg)
      }
    }

    void loadConsensus()

    return () => controller.abort()
  // retryKey is incremented by the Retry button inside ErrorState;
  // including it here lets that existing retry flow continue to work.
  }, [endpoint, retryKey, status, targetRole, collegeTier])

  // Called when the user clicks the Generate button or the Retry button.
  function handleGenerate() {
    setData(null)
    setStatus("loading")
  }

  const summaryChips = data
    ? [
        { label: "Matched threads", value: data.matchedThreadsCount.toLocaleString() },
        { label: "Confidence", value: `${data.confidenceScore}%` },
        { label: "Skill gaps", value: `${data.topSkillGaps.length}` },
      ]
    : []

  const motionTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.38, ease: [0.16, 1, 0.3, 1] as const }

  return (
    <section className={`rounded-[2rem] bg-[#F7F6F3] ${className}`}>
      <div className="relative overflow-hidden rounded-[2rem] border border-[#E5E7EB] bg-white shadow-[0_30px_90px_rgba(15,23,42,0.08)]">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-[radial-gradient(circle_at_top_right,rgba(15,139,126,0.15),transparent_55%)]" />
        <div className="pointer-events-none absolute -right-8 top-20 h-36 w-36 rounded-full bg-[#0F8B7E]/8 blur-3xl" />
        <div className="border-b border-[#E5E7EB] bg-[linear-gradient(180deg,rgba(15,139,126,0.08),rgba(255,255,255,0))] px-5 py-5 sm:px-6">
          <div className="space-y-5">
            <div className="max-w-3xl space-y-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-3 py-1 text-xs font-semibold uppercase tracking-[0.35em] text-[#0F8B7E] shadow-sm">
                AI gap consensus
              </div>

              <div>
                <h2 className="font-display text-3xl font-normal tracking-tight text-[#0F1720] sm:text-4xl">
                  Skill gap synthesis for {data?.targetRole ?? targetRole}
                </h2>
                <p className="mt-3 max-w-2xl text-sm leading-7 text-[#6B7280] sm:text-base">
                  A focused view of the highest-signal gaps and strategies surfaced from similar learners, tuned for {data?.collegeTier ?? collegeTier} profiles.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              {data ? (
                <>
                  <div className="grid grid-cols-3 gap-3">
                    {summaryChips.map((chip) => (
                      <motion.div
                        key={chip.label}
                        initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ ...motionTransition, delay: 0.04 }}
                        className="rounded-3xl border border-[#E5E7EB] bg-[#F7F6F3] px-4 py-3 text-left shadow-sm"
                      >
                        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-[#6B7280]">{chip.label}</p>
                        <p className="mt-2 text-xl font-semibold text-[#0F1720]">{chip.value}</p>
                      </motion.div>
                    ))}
                  </div>

                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls="gap-consensus-details"
                    onClick={() => setOpen((value) => !value)}
                    className="self-start rounded-full border border-[#E5E7EB] bg-white px-4 py-2.5 text-sm font-semibold text-[#0F1720] shadow-sm transition hover:border-[#0F8B7E] hover:text-[#0F8B7E]"
                  >
                    {open ? "Collapse" : "Expand"}
                  </button>
                </>
              ) : null}
            </div>
          </div>
        </div>

        {status === "idle" ? (
          <div className="flex flex-col items-center justify-center gap-4 px-6 py-14">
            <p className="text-sm text-[#6B7280] text-center max-w-sm">
              AI analysis is generated on demand to conserve resources. Click below to synthesize your personalised skill gap report.
            </p>
            <button
              id="generate-gap-consensus-btn"
              type="button"
              onClick={handleGenerate}
              className="inline-flex items-center gap-2 rounded-full bg-[#0F8B7E] px-6 py-3 text-sm font-bold text-white shadow-[0_4px_24px_rgba(15,139,126,0.28)] transition hover:bg-[#0c7368] hover:-translate-y-0.5 active:translate-y-0"
            >
              <span>✦</span>
              Generate Skill Gap Analysis
            </button>
          </div>
        ) : null}

        {status === "loading" ? <LoadingSkeleton /> : null}

        {status === "error" ? <ErrorState message={errorMessage} onRetry={handleGenerate} /> : null}

        {status === "success" && data && data.topSkillGaps.length === 0 && data.topStrategies.length === 0 ? (
          <EmptyState targetRole={data.targetRole} collegeTier={data.collegeTier} />
        ) : null}

        {status === "success" && data && (data.topSkillGaps.length > 0 || data.topStrategies.length > 0) ? (
          <div id="gap-consensus-details" className="p-5 sm:p-6">
            <AnimatePresence mode="wait" initial={false}>
              {open ? (
                <motion.div
                  key="expanded"
                  layout
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                  transition={motionTransition}
                  className="space-y-5"
                >
                  <motion.div layout className="space-y-4 rounded-[1.875rem] border border-[#E5E7EB] bg-[#F7F6F3] p-5 sm:p-6">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.32em] text-[#6B7280]">Top skill gaps</p>
                        <p className="mt-2 text-sm leading-6 text-[#6B7280]">Priority areas ranked by signal strength and repeated patterns across matched learners.</p>
                      </div>
                      <div className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#0F8B7E] shadow-sm ring-1 ring-[#E5E7EB]">
                        {data.confidenceScore}% confidence
                      </div>
                    </div>

                    <div className="space-y-3">
                      {data.topSkillGaps.length > 0 ? (
                        data.topSkillGaps.map((gap, index) => (
                          <motion.article
                            key={gap.id}
                            layout
                            initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ ...motionTransition, delay: index * 0.05 }}
                            whileHover={prefersReducedMotion ? undefined : { y: -4 }}
                            className="rounded-3xl border border-[#E5E7EB] bg-white p-5 shadow-[0_14px_40px_rgba(15,23,42,0.04)] transition-shadow duration-300 hover:shadow-[0_22px_60px_rgba(15,23,42,0.08)]"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <h3 className="font-display text-[1.65rem] font-normal leading-tight text-[#0F1720]">{gap.label}</h3>
                                <p className="mt-2 text-sm leading-6 text-[#6B7280]">{gap.description}</p>
                              </div>
                              <div className="rounded-full bg-[#F7F6F3] px-3 py-1 text-sm font-semibold text-[#0F8B7E] ring-1 ring-[#E5E7EB]">
                                {gap.score}%
                              </div>
                            </div>

                            <div className="mt-4 h-2 rounded-full bg-[#E5E7EB]">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${gap.score}%` }}
                                transition={motionTransition}
                                className="h-2 rounded-full bg-[#0F8B7E] shadow-[0_0_18px_rgba(15,139,126,0.28)]"
                              />
                            </div>
                          </motion.article>
                        ))
                      ) : (
                        <div className="rounded-2xl border border-dashed border-[#E5E7EB] bg-white p-5 text-sm leading-7 text-[#6B7280]">
                          No skill gaps were returned by the API.
                        </div>
                      )}
                    </div>
                  </motion.div>

                  <motion.div layout className="space-y-4 rounded-[1.875rem] border border-[#E5E7EB] bg-[#F7F6F3] p-5 sm:p-6">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.32em] text-[#6B7280]">Top strategies</p>
                        <p className="mt-2 text-sm leading-6 text-[#6B7280]">Actions that consistently appear in high-confidence journeys.</p>
                      </div>

                      <div className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#0F1720] shadow-sm ring-1 ring-[#E5E7EB]">
                        {data.matchedThreadsCount.toLocaleString()} matched threads
                      </div>
                    </div>

                    <div className="space-y-3">
                      {data.topStrategies.length > 0 ? (
                        data.topStrategies.map((strategy, index) => (
                          <motion.article
                            key={strategy.id}
                            layout
                            initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ ...motionTransition, delay: index * 0.05 }}
                            whileHover={prefersReducedMotion ? undefined : { y: -4 }}
                            className="rounded-3xl border border-[#E5E7EB] bg-white p-5 shadow-[0_14px_40px_rgba(15,23,42,0.04)] transition-shadow duration-300 hover:shadow-[0_22px_60px_rgba(15,23,42,0.08)]"
                          >
                            <div className="flex items-start justify-between gap-4">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#0F8B7E]/10 text-xs font-semibold text-[#0F8B7E]">
                                    0{index + 1}
                                  </span>
                                  <h3 className="font-display text-[1.65rem] font-normal leading-tight text-[#0F1720]">{strategy.title}</h3>
                                </div>
                                <p className="mt-3 text-sm leading-6 text-[#6B7280]">{strategy.description}</p>
                              </div>
                              <span className="rounded-full bg-[#F7F6F3] px-3 py-1 text-xs font-semibold text-[#0F8B7E] ring-1 ring-[#E5E7EB]">
                                {strategy.impact}
                              </span>
                            </div>
                          </motion.article>
                        ))
                      ) : (
                        <div className="rounded-2xl border border-dashed border-[#E5E7EB] bg-white p-5 text-sm leading-7 text-[#6B7280]">
                          No strategy recommendations were returned by the API.
                        </div>
                      )}
                    </div>
                  </motion.div>

                  <motion.div
                    layout
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={motionTransition}
                    className="rounded-[1.875rem] border border-[#E5E7EB] bg-white p-5 shadow-sm sm:p-6"
                  >
                    <p className="text-xs font-semibold uppercase tracking-[0.32em] text-[#6B7280]">Consensus signal</p>
                    <p className="mt-3 font-display text-[2rem] font-normal leading-tight text-[#0F1720] sm:text-[2.35rem]">
                      The strongest signal is not more content. It is tighter execution around the few gaps that repeatedly show up in similar journeys.
                    </p>
                    <p className="mt-3 max-w-xl text-sm leading-7 text-[#6B7280]">
                      High confidence means the patterns are repeated often enough to be useful, but still specific enough to stay personalized.
                    </p>
                  </motion.div>
                </motion.div>
              ) : (
                <motion.div
                  key="collapsed"
                  layout
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                  transition={motionTransition}
                  className="grid gap-4 md:grid-cols-3"
                >
                  {summaryChips.map((chip) => (
                    <motion.div
                      key={chip.label}
                      layout
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={motionTransition}
                      className="rounded-[1.875rem] border border-[#E5E7EB] bg-[#F7F6F3] p-5 shadow-sm"
                    >
                      <p className="text-xs font-semibold uppercase tracking-[0.32em] text-[#6B7280]">{chip.label}</p>
                      <p className="mt-3 font-display text-4xl font-normal tracking-tight text-[#0F1720]">{chip.value}</p>
                    </motion.div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>

            <footer className="mt-5 flex flex-col gap-3 border-t border-[#E5E7EB] pt-4 text-sm text-[#6B7280] sm:flex-row sm:items-center sm:justify-between">
              <p>Synthesized from {data.matchedThreadsCount.toLocaleString()} matched threads.</p>
              <p>
                Confidence score: <span className="font-semibold text-[#0F1720]">{data.confidenceScore}%</span>
              </p>
            </footer>
          </div>
        ) : null}
      </div>
    </section>
  )
}
