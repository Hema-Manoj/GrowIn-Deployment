"use client"

import { motion } from "framer-motion"

type DiscoverySearchBarProps = {
  value: string
  onChange: (value: string) => void
  liveLabel: string
}

export default function DiscoverySearchBar({ value, onChange, liveLabel }: DiscoverySearchBarProps) {
  return (
    <motion.label
      whileFocus={{ scale: 1.01 }}
      className="group relative flex min-h-[72px] items-center gap-4 rounded-[1.75rem] border border-[#E5E7EB] bg-white px-5 py-4 shadow-[0_18px_40px_rgba(15,23,42,0.05)] transition focus-within:border-[#0F8B7E]/40 focus-within:shadow-[0_20px_60px_rgba(15,139,126,0.16)]"
    >
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#0F8B7E]/10 text-lg text-[#0F8B7E]">
        ⌕
      </span>

      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold uppercase tracking-[0.35em] text-[#0F8B7E]">Discovery search</p>
        <input
          type="search"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Search journeys, roles, mentors, case studies"
          className="mt-1 w-full bg-transparent text-lg font-medium text-[#0F1720] outline-none placeholder:text-[#9CA3AF]"
        />
      </div>

      <div className="rounded-full border border-[#E5E7EB] bg-[#F7F6F3] px-3 py-2 text-xs font-semibold uppercase tracking-[0.25em] text-[#6B7280]">
        {liveLabel}
      </div>
    </motion.label>
  )
}