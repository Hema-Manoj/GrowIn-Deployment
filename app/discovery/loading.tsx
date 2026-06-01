import { PremiumLoadingState } from "../../components/ui/premium-state"

export default function Loading() {
  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 xl:px-10">
      <PremiumLoadingState variant="feed" />
    </main>
  )
}