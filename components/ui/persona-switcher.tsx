"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { getActivePersonaClient } from "@/lib/supabase/personas";

export function PersonaSwitcher() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [activePersona, setActivePersona] = useState<"learner" | "pioneer">("learner");
  const [available, setAvailable] = useState<{ learner: boolean; pioneer: boolean }>({
    learner: false,
    pioneer: false,
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setMounted(true);
    const checkPersonas = async () => {
      try {
        const supabase = createClient();
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) return;

        const currentUserId = session.user.id;

        // Resolve active persona from cookie resolver
        const currentActive = getActivePersonaClient();
        setActivePersona(currentActive);

        // Check profile tables presence
        const [learnerRes, pioneerRes] = await Promise.all([
          supabase.from("learner_profiles").select("user_id").eq("user_id", currentUserId).maybeSingle(),
          supabase.from("pioneer_profiles").select("user_id").eq("user_id", currentUserId).maybeSingle(),
        ]);

        setAvailable({
          learner: !!learnerRes.data,
          pioneer: !!pioneerRes.data,
        });
      } catch (err) {
        console.error("Error loading switcher profiles:", err);
      } finally {
        setIsLoading(false);
      }
    };

    checkPersonas();
  }, []);

  const handleSwitch = async (targetPersona: "learner" | "pioneer") => {
    if (targetPersona === activePersona) return;
    setIsLoading(true);
    try {
      const res = await fetch("/api/switch-persona", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ persona: targetPersona }),
      });

      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || "Failed to switch persona");
      }

      // Hard reload refresh to completely re-synchronize cookies and purge react context memory leaks
      window.location.href = targetPersona === "learner" ? "/learner-dashboard" : "/pioneer-dashboard";
    } catch (err: any) {
      alert(err.message || "An error occurred while switching role.");
      setIsLoading(false);
    }
  };

  if (!mounted || isLoading) {
    return (
      <div className="h-9 px-4 rounded-full bg-[#E5E7EB]/50 dark:bg-[#1E293B]/50 animate-pulse border border-[#E5E7EB] dark:border-[#334155] flex items-center justify-center text-xs font-semibold text-[#6B7280]">
        Syncing...
      </div>
    );
  }

  // Case 1: User has both Learner and Pioneer profiles
  if (available.learner && available.pioneer) {
    return (
      <div className="inline-flex items-center gap-1.5 p-1 rounded-full bg-white dark:bg-[#1E293B] border border-[#E5E7EB] dark:border-[#334155] shadow-sm">
        <button
          onClick={() => handleSwitch("learner")}
          className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all duration-300 ${
            activePersona === "learner"
              ? "bg-[#0F8B7E] text-white shadow-sm"
              : "text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#0F1720] dark:hover:text-white"
          }`}
        >
          Learner
        </button>
        <button
          onClick={() => handleSwitch("pioneer")}
          className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all duration-300 ${
            activePersona === "pioneer"
              ? "bg-[#0F8B7E] text-white shadow-sm"
              : "text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#0F1720] dark:hover:text-white"
          }`}
        >
          Pioneer
        </button>
      </div>
    );
  }

  // Case 2: Only Pioneer profile exists
  if (available.pioneer && !available.learner) {
    return (
      <div className="flex items-center gap-3">
        <span className="text-xs font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider bg-[#E5E7EB]/40 dark:bg-[#1E293B]/40 px-3 py-1.5 rounded-full border border-[#E5E7EB]/50 dark:border-[#334155]/50">
          PIONEER ONLY
        </span>
        <Link
          href="/onboarding/learner"
          className="text-xs font-bold text-[#0F8B7E] dark:text-[#34D399] hover:underline flex items-center gap-1 hover:-translate-y-0.5 transition-all duration-200"
        >
          + Setup Learner View
        </Link>
      </div>
    );
  }

  // Case 3: Only Learner profile exists
  if (available.learner && !available.pioneer) {
    return (
      <div className="flex items-center gap-3">
        <span className="text-xs font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider bg-[#E5E7EB]/40 dark:bg-[#1E293B]/40 px-3 py-1.5 rounded-full border border-[#E5E7EB]/50 dark:border-[#334155]/50">
          LEARNER ONLY
        </span>
        <Link
          href="/onboarding/pioneer"
          className="text-xs font-bold text-[#0F8B7E] dark:text-[#34D399] hover:underline flex items-center gap-1 hover:-translate-y-0.5 transition-all duration-200"
        >
          + Setup Pioneer View
        </Link>
      </div>
    );
  }

  return null;
}
