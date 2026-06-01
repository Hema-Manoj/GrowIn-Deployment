"use client"

import { AnimatePresence } from "framer-motion"
import { usePathname } from "next/navigation"
import type { ReactNode } from "react"
import { RouteTransition } from "../ui/premium-state"

type RouteTransitionFrameProps = {
  children: ReactNode
}

export default function RouteTransitionFrame({ children }: RouteTransitionFrameProps) {
  const pathname = usePathname()

  return (
    <AnimatePresence mode="wait" initial={false}>
      <RouteTransition key={pathname}>{children}</RouteTransition>
    </AnimatePresence>
  )
}