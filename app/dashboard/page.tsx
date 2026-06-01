"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { getActivePersonaClient } from "@/lib/supabase/personas"
import { PremiumLoadingState } from "@/components/ui/premium-state"

export default function DashboardRedirectPage() {
  const router = useRouter()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    const activePersona = getActivePersonaClient()
    if (activePersona === "pioneer") {
      router.replace("/pioneer-dashboard")
    } else {
      router.replace("/learner-dashboard")
    }
  }, [router])

  return (
    <div className="min-h-screen bg-[#F7F6F3] dark:bg-[#0B1120] flex items-center justify-center p-6">
      <div className="w-full max-w-md space-y-4 text-center">
        <div className="w-12 h-12 rounded-xl bg-[#0F8B7E] flex items-center justify-center text-white font-bold text-lg mx-auto shadow-sm animate-pulse mb-6">
          G
        </div>
        <h2 className="text-xl font-bold text-[#0F1720] dark:text-white">
          Loading Dashboard...
        </h2>
        <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] max-w-xs mx-auto">
          Synchronizing your active persona session and preparing your workspace.
        </p>
        <div className="pt-4 max-w-xs mx-auto">
          <PremiumLoadingState variant="panel" />
        </div>
      </div>
    </div>
  )
}

