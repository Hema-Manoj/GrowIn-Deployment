"use client"

import { AnimatePresence, motion } from "framer-motion"
import { useDeferredValue, useEffect, useMemo, useState } from "react"
import { UnifiedNavbar } from "@/components/UnifiedNavbar"
import DiscoveryFilterSelect from "../../components/discovery/DiscoveryFilterSelect"
import DiscoverySearchBar from "../../components/discovery/DiscoverySearchBar"
import DiscoveryThreadCard from "../../components/discovery/DiscoveryThreadCard"
import FilterChip from "../../components/discovery/FilterChip"
import { PremiumEmptyState, PremiumErrorState, PremiumLoadingState } from "../../components/ui/premium-state"
import { discoverFreshness, discoverMatchBuckets, discoverRoles } from "../../lib/discover-data"
import type {
  DiscoverFreshness,
  DiscoverMatchBucket,
  DiscoverResponse,
  DiscoverRole,
} from "../../lib/discover-types"
import type { UserProfile } from "../../lib/profile"

type DiscoverFilters = {
  q: string
  role: DiscoverRole
  freshness: DiscoverFreshness
  match: DiscoverMatchBucket
  limit: number
  offset: number
}

type DiscoveryProfile = Pick<UserProfile, "college_tier" | "domain" | "target_role" | "role">

function buildUrl(filters: DiscoverFilters, userProfile: DiscoveryProfile | null) {
  const url = new URL("/api/discover", window.location.origin)

  if (filters.q.trim()) {
    url.searchParams.set("q", filters.q.trim())
  }

  if (userProfile?.college_tier) {
    url.searchParams.set("college_tier", userProfile.college_tier)
  }

  if (userProfile?.domain) {
    url.searchParams.set("domain", userProfile.domain)
  }

  if (userProfile?.target_role) {
    url.searchParams.set("target_role", userProfile.target_role)
  }

  if (filters.role !== "All roles") {
    url.searchParams.set("role", filters.role)
  }

  if (filters.freshness !== "Any freshness") {
    url.searchParams.set("freshness", filters.freshness)
  }

  if (filters.match !== "Any match") {
    url.searchParams.set("match", filters.match)
  }

  url.searchParams.set("limit", String(filters.limit))
  url.searchParams.set("offset", String(filters.offset))

  return url.toString()
}

function LoadingSkeleton() {
  return <PremiumLoadingState variant="feed" />
}

function EmptyState({ onReset, suggestions }: { onReset: () => void; suggestions: DiscoverResponse["suggestions"] }) {
  return (
    <PremiumEmptyState
      title="No matching journeys found"
      message="Try widening your filters or searching by a stronger signal. The platform will surface the closest journeys once the filters align."
      action={{ label: "Reset filters", onClick: onReset }}
      suggestions={(suggestions ?? []).map((item) => ({
        title: item.title,
        description: item.description,
        action: { label: "Use suggestion", onClick: () => onReset() },
      }))}
    />
  )
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <PremiumErrorState
      title="The discovery feed could not be loaded."
      message={message}
      onRetry={onRetry}
      retryLabel="Retry"
    />
  )
}

export default function DiscoveryPage() {
  const [search, setSearch] = useState("")
  const [role, setRole] = useState<DiscoverRole>("All roles")
  const [freshness, setFreshness] = useState<DiscoverFreshness>("Any freshness")
  const [match, setMatch] = useState<DiscoverMatchBucket>("Any match")
  const [pageData, setPageData] = useState<DiscoverResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [profileLoading, setProfileLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [offset, setOffset] = useState(0)
  const [refreshIndex, setRefreshIndex] = useState(0)
  const [userProfile, setUserProfile] = useState<DiscoveryProfile | null>(null)

  const deferredSearch = useDeferredValue(search)
  const limit = 100

  useEffect(() => {
    setOffset(0)
  }, [search, role, freshness, match])

  useEffect(() => {
    const controller = new AbortController()

    async function loadUserProfile() {
      setProfileLoading(true)
      setPageData(null)
      setError(null)

      try {
        const response = await fetch("/api/users/me", {
          cache: "no-store",
          signal: controller.signal,
        })

        if (!response.ok) {
          throw new Error("Failed to load user profile")
        }

        const data = (await response.json()) as UserProfile
        if (!controller.signal.aborted) {
          setUserProfile({
            college_tier: data.college_tier,
            domain: data.domain,
            target_role: data.target_role,
            role: data.role,
          })
        }
      } catch (profileError) {
        if (controller.signal.aborted) {
          return
        }

        setUserProfile(null)
        setPageData(null)
        setError(profileError instanceof Error ? profileError.message : "Failed to load user profile")
        setLoading(false)
      } finally {
        if (!controller.signal.aborted) {
          setProfileLoading(false)
        }
      }
    }

    void loadUserProfile()

    return () => controller.abort()
  }, [refreshIndex])

  const filters = useMemo<DiscoverFilters>(
    () => ({
      q: deferredSearch,
      role,
      freshness,
      match,
      limit,
      offset,
    }),
    [deferredSearch, role, freshness, match, offset]
  )

  useEffect(() => {
    if (profileLoading || !userProfile) {
      return
    }

    const controller = new AbortController()

    async function loadDiscovery() {
      setLoading(true)
      setError(null)

      try {
        const response = await fetch(buildUrl(filters, userProfile), {
          cache: "no-store",
          signal: controller.signal,
        })

        if (!response.ok) {
          const payload = (await response.json().catch(() => null)) as { error?: string } | null
          throw new Error(payload?.error ?? "Unable to load discovery journeys")
        }

        const payload = (await response.json()) as DiscoverResponse
        if (!controller.signal.aborted) {
          setPageData(payload)
        }
      } catch (fetchError) {
        if (controller.signal.aborted) {
          return
        }

        setError(fetchError instanceof Error ? fetchError.message : "Unable to load discovery journeys")
        setPageData(null)
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void loadDiscovery()

    return () => controller.abort()
  }, [filters, refreshIndex, profileLoading, userProfile])

  const activeFilters = [
    role !== "All roles" ? { label: role, clear: () => setRole("All roles") } : null,
    freshness !== "Any freshness" ? { label: freshness, clear: () => setFreshness("Any freshness") } : null,
    match !== "Any match" ? { label: match, clear: () => setMatch("Any match") } : null,
  ].filter(Boolean) as { label: string; clear: () => void }[]

  const totalResults = pageData?.total ?? 0
  const results = pageData?.results ?? pageData?.threads ?? []
  const hasMore = pageData?.hasMore ?? false
  const suggestions = pageData?.suggestions ?? []

  const resetFilters = () => {
    setSearch("")
    setRole("All roles")
    setFreshness("Any freshness")
    setMatch("Any match")
    setOffset(0)
  }

  const liveLabel = search.trim() ? `Searching ${search.trim()}` : `Live feed • ${totalResults} matches`

  return (
    <div className="min-h-screen bg-[#F7F6F3] text-[#0F1720] flex flex-col">
      <UnifiedNavbar />
      <main className="flex-grow">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 xl:px-10">
          <section className="rounded-[2.25rem] border border-[#E5E7EB] bg-white p-6 shadow-[0_24px_60px_rgba(15,23,42,0.06)] lg:p-8">
            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px] xl:items-end">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.35em] text-[#0F8B7E]">Discovery</p>
                <h1 className="mt-3 text-4xl font-semibold tracking-tight text-[#0F1720] sm:text-5xl">
                  Intelligent journey search for learners building their next move.
                </h1>
                <p className="mt-4 max-w-3xl text-sm leading-7 text-[#6B7280] sm:text-base">
                  Search by keyword while onboarding data personalizes the feed automatically behind the scenes.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
                <div className="rounded-[1.5rem] border border-[#E5E7EB] bg-[#F7F6F3] p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#6B7280]">Matched journeys</p>
                  <p className="mt-2 text-3xl font-semibold text-[#0F1720]">{totalResults}</p>
                </div>
              </div>
            </div>

            <div className="mt-6">
              <DiscoverySearchBar value={search} onChange={setSearch} liveLabel={liveLabel} />
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <AnimatePresence initial={false}>
                {activeFilters.map((chip) => (
                  <FilterChip key={chip.label} label={chip.label} onRemove={chip.clear} />
                ))}
              </AnimatePresence>
              {activeFilters.length > 0 ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-full border border-[#E5E7EB] bg-white px-4 py-2 text-sm font-semibold text-[#0F1720] transition hover:border-[#0F8B7E]/30 hover:text-[#0F8B7E]"
                >
                  Clear all
                </button>
              ) : null}
            </div>
          </section>

          <section className="mt-8">

            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-3 text-sm text-[#6B7280]">
                <span className="rounded-full bg-[#0F8B7E]/10 px-3 py-1 font-semibold text-[#0F8B7E]">
                  {loading || profileLoading ? "Loading search" : `${totalResults} journeys`}
                </span>
              </div>

              {loading || profileLoading ? (
                <LoadingSkeleton />
              ) : error ? (
                <ErrorState message={error} onRetry={() => setRefreshIndex((value) => value + 1)} />
              ) : results.length === 0 ? (
                <EmptyState onReset={resetFilters} suggestions={suggestions} />
              ) : (
                <motion.div
                  key={`${userProfile?.college_tier ?? "none"}-${userProfile?.domain ?? "none"}-${role}-${freshness}-${match}-${offset}-${search}`}
                  initial="hidden"
                  animate="visible"
                  variants={{ hidden: { opacity: 1 }, visible: { opacity: 1, transition: { staggerChildren: 0.07 } } }}
                  className="grid gap-6"
                >
                  {results.map((thread) => (
                    <motion.div key={thread.thread_id ?? thread.id} variants={{ hidden: { opacity: 0, y: 16 }, visible: { opacity: 1, y: 0 } }}>
                      <DiscoveryThreadCard thread={thread} />
                    </motion.div>
                  ))}
                </motion.div>
              )}

              {hasMore ? (
                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    onClick={() => setOffset((value) => value + limit)}
                    className="rounded-full border border-[#E5E7EB] bg-white px-5 py-3 text-sm font-semibold text-[#0F1720] shadow-[0_10px_24px_rgba(15,23,42,0.04)] transition hover:-translate-y-0.5 hover:border-[#0F8B7E]/30 hover:text-[#0F8B7E]"
                  >
                    Load more
                  </button>
                </div>
              ) : null}
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}