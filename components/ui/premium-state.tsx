"use client"

import Link from "next/link"
import { motion } from "framer-motion"
import type { ReactNode } from "react"

export type PremiumStateAction = {
  label: string
  href?: string
  onClick?: () => void
}

export type PremiumLoadingStateVariant = "feed" | "detail" | "panel"

type PremiumLoadingStateProps = {
  variant?: PremiumLoadingStateVariant
  className?: string
}

type PremiumErrorStateProps = {
  title: string
  message: string
  retryLabel?: string
  onRetry: () => void
  action?: PremiumStateAction
  className?: string
}

type PremiumEmptyStateProps = {
  title: string
  message: string
  action?: PremiumStateAction
  suggestions?: {
    title: string
    description: string
    action?: PremiumStateAction
  }[]
  className?: string
}

const shimmerTransition = {
  duration: 1.4,
  repeat: Number.POSITIVE_INFINITY,
  ease: "linear" as const,
}

const stateTransition = {
  duration: 0.24,
  ease: [0.16, 1, 0.3, 1] as const,
}

function ShimmerBlock({ className }: { className: string }) {
  return (
    <motion.div
      aria-hidden="true"
      className={className}
      style={{
        backgroundImage:
          "linear-gradient(110deg, rgba(229,231,235,0.35) 8%, rgba(255,255,255,0.95) 18%, rgba(229,231,235,0.35) 33%)",
        backgroundSize: "200% 100%",
      }}
      animate={{ backgroundPositionX: ["0%", "200%"] }}
      transition={shimmerTransition}
    />
  )
}

function StateGlow() {
  return (
    <>
      <div className="pointer-events-none absolute -left-8 top-0 h-32 w-32 rounded-full bg-[#0F8B7E]/10 blur-3xl" />
      <div className="pointer-events-none absolute -right-8 bottom-0 h-40 w-40 rounded-full bg-teal-100/70 blur-3xl" />
    </>
  )
}

export function PremiumLoadingState({ variant = "feed", className = "" }: PremiumLoadingStateProps) {
  if (variant === "panel") {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={stateTransition}
        className={`relative overflow-hidden rounded-[2rem] border border-[#E5E7EB] bg-white p-5 shadow-[0_18px_48px_rgba(15,23,42,0.05)] ${className}`}
      >
        <StateGlow />
        <div className="space-y-4">
          <ShimmerBlock className="h-3 w-36 rounded-full" />
          <ShimmerBlock className="h-7 w-5/6 rounded-2xl" />
          <div className="space-y-3">
            <ShimmerBlock className="h-14 rounded-2xl" />
            <ShimmerBlock className="h-14 rounded-2xl" />
            <ShimmerBlock className="h-14 rounded-2xl" />
          </div>
        </div>
      </motion.div>
    )
  }

  if (variant === "detail") {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={stateTransition}
        className={`space-y-8 ${className}`}
      >
        <section className="relative overflow-hidden rounded-[2.5rem] border border-[#E5E7EB] bg-white p-6 shadow-[0_24px_60px_rgba(15,23,42,0.06)] lg:p-8">
          <StateGlow />
          <div className="space-y-5">
            <ShimmerBlock className="h-3 w-44 rounded-full" />
            <ShimmerBlock className="h-12 w-4/5 rounded-3xl" />
            <ShimmerBlock className="h-4 w-2/3 rounded-full" />
            <div className="flex flex-wrap gap-3">
              <ShimmerBlock className="h-10 w-28 rounded-full" />
              <ShimmerBlock className="h-10 w-28 rounded-full" />
              <ShimmerBlock className="h-10 w-32 rounded-full" />
            </div>
          </div>
        </section>

        <section className="grid gap-4 lg:grid-cols-2">
          <ShimmerBlock className="h-72 rounded-[1.75rem] border border-[#E5E7EB] bg-white shadow-[0_18px_48px_rgba(15,23,42,0.05)]" />
          <ShimmerBlock className="h-72 rounded-[1.75rem] border border-[#E5E7EB] bg-white shadow-[0_18px_48px_rgba(15,23,42,0.05)]" />
        </section>

        <section className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
          <ShimmerBlock className="h-[540px] rounded-[2rem] border border-[#E5E7EB] bg-white shadow-[0_18px_48px_rgba(15,23,42,0.05)]" />
          <ShimmerBlock className="h-[540px] rounded-[2rem] border border-[#E5E7EB] bg-white shadow-[0_18px_48px_rgba(15,23,42,0.05)]" />
        </section>
      </motion.div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={stateTransition}
      className={`space-y-6 ${className}`}
    >
      <section className="relative overflow-hidden rounded-[2rem] border border-[#E5E7EB] bg-white p-6 shadow-[0_18px_48px_rgba(15,23,42,0.05)]">
        <StateGlow />
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-end">
          <div className="space-y-4">
            <ShimmerBlock className="h-3 w-40 rounded-full" />
            <ShimmerBlock className="h-10 w-4/5 rounded-2xl" />
            <ShimmerBlock className="h-4 w-3/4 rounded-full" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <ShimmerBlock className="h-12 rounded-2xl" />
            <ShimmerBlock className="h-12 rounded-2xl" />
          </div>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-4">
        <ShimmerBlock className="h-72 rounded-[2rem] border border-[#E5E7EB] bg-white shadow-[0_18px_48px_rgba(15,23,42,0.05)] lg:col-span-2" />
        <ShimmerBlock className="h-72 rounded-[2rem] border border-[#E5E7EB] bg-white shadow-[0_18px_48px_rgba(15,23,42,0.05)]" />
        <ShimmerBlock className="h-72 rounded-[2rem] border border-[#E5E7EB] bg-white shadow-[0_18px_48px_rgba(15,23,42,0.05)]" />
      </section>

      <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <ShimmerBlock className="h-[540px] rounded-[2rem] border border-[#E5E7EB] bg-white shadow-[0_18px_48px_rgba(15,23,42,0.05)]" />
        <ShimmerBlock className="h-[540px] rounded-[2rem] border border-[#E5E7EB] bg-white shadow-[0_18px_48px_rgba(15,23,42,0.05)]" />
      </section>
    </motion.div>
  )
}

export function PremiumErrorState({
  title,
  message,
  retryLabel = "Retry",
  onRetry,
  action,
  className = "",
}: PremiumErrorStateProps) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={stateTransition}
      className={`relative overflow-hidden rounded-[2rem] border border-rose-200 bg-white p-8 shadow-[0_18px_48px_rgba(15,23,42,0.04)] ${className}`}
    >
      <StateGlow />
      <p className="text-xs font-semibold uppercase tracking-[0.35em] text-rose-700">Something needs attention</p>
      <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#0F1720]">{title}</h2>
      <p className="mt-3 max-w-2xl text-sm leading-7 text-[#6B7280]">{message}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={onRetry}
          className="rounded-full bg-[#0F1720] px-5 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-slate-800"
        >
          {retryLabel}
        </button>
        {action ? (
          action.href ? (
            <Link
              href={action.href}
              className="rounded-full border border-[#E5E7EB] bg-white px-5 py-3 text-sm font-semibold text-[#0F1720] transition hover:-translate-y-0.5 hover:border-[#0F8B7E]/30 hover:text-[#0F8B7E]"
            >
              {action.label}
            </Link>
          ) : (
            <button
              type="button"
              onClick={action.onClick}
              className="rounded-full border border-[#E5E7EB] bg-white px-5 py-3 text-sm font-semibold text-[#0F1720] transition hover:-translate-y-0.5 hover:border-[#0F8B7E]/30 hover:text-[#0F8B7E]"
            >
              {action.label}
            </button>
          )
        ) : null}
      </div>
    </motion.section>
  )
}

export function PremiumEmptyState({
  title,
  message,
  action,
  suggestions = [],
  className = "",
}: PremiumEmptyStateProps) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={stateTransition}
      className={`relative overflow-hidden rounded-[2rem] border border-dashed border-[#E5E7EB] bg-white p-8 shadow-[0_18px_48px_rgba(15,23,42,0.04)] ${className}`}
    >
      <StateGlow />
      <div className="relative max-w-3xl">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-[#F7F6F3] px-3 py-1 text-xs font-semibold uppercase tracking-[0.35em] text-[#0F8B7E] shadow-sm">
          Empty state
        </div>
        <h2 className="mt-4 text-3xl font-semibold tracking-tight text-[#0F1720]">{title}</h2>
        <p className="mt-3 max-w-2xl text-sm leading-7 text-[#6B7280]">{message}</p>

        {suggestions.length > 0 ? (
          <div className="mt-6 grid gap-4 lg:grid-cols-3">
            {suggestions.map((suggestion) => {
              const content = (
                <>
                  <p className="text-sm font-semibold text-[#0F1720]">{suggestion.title}</p>
                  <p className="mt-2 text-sm leading-6 text-[#6B7280]">{suggestion.description}</p>
                </>
              )

              return suggestion.action?.href ? (
                <Link
                  key={suggestion.title}
                  href={suggestion.action.href}
                  className="rounded-[1.5rem] border border-[#E5E7EB] bg-[#F7F6F3] p-4 text-left transition hover:-translate-y-0.5 hover:border-[#0F8B7E]/30 hover:bg-white"
                >
                  {content}
                </Link>
              ) : (
                <button
                  key={suggestion.title}
                  type="button"
                  onClick={suggestion.action?.onClick}
                  className="rounded-[1.5rem] border border-[#E5E7EB] bg-[#F7F6F3] p-4 text-left transition hover:-translate-y-0.5 hover:border-[#0F8B7E]/30 hover:bg-white"
                >
                  {content}
                </button>
              )
            })}
          </div>
        ) : null}

        {action ? (
          <div className="mt-6">
            {action.href ? (
              <Link
                href={action.href}
                className="inline-flex rounded-full bg-[#0F8B7E] px-5 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[#0c7368]"
              >
                {action.label}
              </Link>
            ) : (
              <button
                type="button"
                onClick={action.onClick}
                className="inline-flex rounded-full bg-[#0F8B7E] px-5 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[#0c7368]"
              >
                {action.label}
              </button>
            )}
          </div>
        ) : null}
      </div>
    </motion.section>
  )
}

type RouteTransitionProps = {
  children: ReactNode
}

export function RouteTransition({ children }: RouteTransitionProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={stateTransition}
      className="min-h-full"
    >
      {children}
    </motion.div>
  )
}