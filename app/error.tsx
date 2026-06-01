"use client"

import { useEffect } from "react"
import { PremiumErrorState } from "../components/ui/premium-state"

type ErrorProps = {
  error: Error & { digest?: string }
  reset: () => void
}

export default function Error({ error, reset }: ErrorProps) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <main className="mx-auto flex min-h-[60vh] max-w-3xl items-center px-4 py-10 sm:px-6 lg:px-8">
      <PremiumErrorState
        title="We could not load this view."
        message="Try again to reload the page state and continue discovery."
        onRetry={reset}
        retryLabel="Retry"
        action={{ label: "Refresh page", onClick: () => window.location.reload() }}
      />
    </main>
  )
}
