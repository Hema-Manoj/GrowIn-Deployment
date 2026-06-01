"use client"

import { useEffect, useState } from "react"
import { motion } from "framer-motion"
import { PremiumEmptyState, PremiumErrorState, PremiumLoadingState } from "../ui/premium-state"
import DiscoveryThreadCard from "../discovery/DiscoveryThreadCard"
import type { DiscoverJourney } from "../../lib/discover-types"

export default function LearnerRecommendations() {
  const [journeys, setJourneys] = useState<DiscoverJourney[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshIndex, setRefreshIndex] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function fetchRecommendations() {
      setLoading(true)
      setError(null)
      try {
        const response = await fetch("/api/discover?limit=3", {
          signal: controller.signal,
          cache: "no-store",
        })

        if (!response.ok) {
          const payload = (await response.json().catch(() => null)) as { error?: string } | null
          throw new Error(payload?.error ?? "Unable to load recommended journeys")
        }

        const payload = await response.json()
        const items = (payload.threads || payload.results || []) as DiscoverJourney[]
        setJourneys(items)
      } catch (err) {
        if (controller.signal.aborted) return
        setError(err instanceof Error ? err.message : "An unexpected error occurred.")
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void fetchRecommendations()

    return () => controller.abort()
  }, [refreshIndex])

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <h3 className="text-xl font-bold tracking-tight text-[#0F1720] dark:text-[#F3F4F6]">
              Recommended for You
            </h3>
            <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
              AI-mirrored career paths matching your goals
            </p>
          </div>
        </div>
        <PremiumLoadingState variant="panel" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="space-y-6">
        <h3 className="text-xl font-bold tracking-tight text-[#0F1720] dark:text-[#F3F4F6]">
          Recommended for You
        </h3>
        <PremiumErrorState
          title="Could not load recommendations"
          message={error}
          onRetry={() => setRefreshIndex((prev) => prev + 1)}
          retryLabel="Retry loading"
        />
      </div>
    )
  }

  if (journeys.length === 0) {
    return (
      <div className="space-y-6">
        <div className="space-y-1">
          <h3 className="text-xl font-bold tracking-tight text-[#0F1720] dark:text-[#F3F4F6]">
            Recommended for You
          </h3>
          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
            AI-mirrored career paths matching your goals
          </p>
        </div>
        <PremiumEmptyState
          title="No recommendations yet"
          message="We couldn't find matches for your current background. Add more skills to your profile or search for journeys in the Discovery tab!"
          action={{ label: "Go to Discovery", href: "/discovery" }}
        />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <h3 className="text-xl font-bold tracking-tight text-[#0F1720] dark:text-[#F3F4F6]">
            Recommended for You
          </h3>
          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
            AI-mirrored career paths matching your goals
          </p>
        </div>
      </div>

      <motion.div
        initial="hidden"
        animate="visible"
        variants={{
          hidden: { opacity: 1 },
          visible: {
            opacity: 1,
            transition: { staggerChildren: 0.1 },
          },
        }}
        className="grid gap-6"
      >
        {journeys.map((journey) => (
          <motion.div
            key={(journey as any).thread_id || journey.id || journey.slug}
            variants={{
              hidden: { opacity: 0, y: 16 },
              visible: { opacity: 1, y: 0 },
            }}
          >
            <DiscoveryThreadCard thread={journey} />
          </motion.div>
        ))}
      </motion.div>
    </div>
  )
}
