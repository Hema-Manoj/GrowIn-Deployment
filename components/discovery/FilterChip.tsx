"use client"

import { motion } from "framer-motion"

type FilterChipProps = {
  label: string
  onRemove: () => void
}

export default function FilterChip({ label, onRemove }: FilterChipProps) {
  return (
    <motion.button
      type="button"
      layout
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.92 }}
      whileHover={{ y: -1 }}
      whileTap={{ scale: 0.97 }}
      onClick={onRemove}
      className="inline-flex items-center gap-2 rounded-full border border-[#0F8B7E]/20 bg-[#0F8B7E] px-3 py-2 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(15,139,126,0.14)] transition hover:bg-[#0c7368]"
    >
      <span>{label}</span>
      <span className="text-base leading-none">×</span>
    </motion.button>
  )
}