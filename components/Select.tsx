"use client"

import { createPortal } from "react-dom"
import { useEffect, useRef, useState } from "react"

type SelectProps = {
  label: string
  options: string[]
  value: string
  onChange: (value: string) => void
  className?: string
}

export default function Select({ label, options, value, onChange, className = "" }: SelectProps) {
  const [open, setOpen] = useState(false)
  const [panelStyle, setPanelStyle] = useState<{ top: number; left: number; width: number } | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const panelRef = useRef<HTMLUListElement | null>(null)

  const updatePanelPosition = () => {
    if (!containerRef.current) {
      return
    }

    const rect = containerRef.current.getBoundingClientRect()
    setPanelStyle({
      top: rect.bottom + 8,
      left: rect.left,
      width: rect.width,
    })
  }

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node

      if (containerRef.current?.contains(target) || panelRef.current?.contains(target)) {
        return
      }

      setOpen(false)
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false)
      }
    }

    function onWindowChange() {
      if (open) {
        updatePanelPosition()
      }
    }

    document.addEventListener("pointerdown", onPointerDown)
    document.addEventListener("keydown", onKeyDown)
    window.addEventListener("resize", onWindowChange)
    window.addEventListener("scroll", onWindowChange, true)

    return () => {
      document.removeEventListener("pointerdown", onPointerDown)
      document.removeEventListener("keydown", onKeyDown)
      window.removeEventListener("resize", onWindowChange)
      window.removeEventListener("scroll", onWindowChange, true)
    }
  }, [open])

  useEffect(() => {
    if (open) {
      updatePanelPosition()
    }
  }, [open, value])

  return (
    <div ref={containerRef} className={`relative w-full overflow-visible ${className}`}>
      <label className="mb-2 block text-xs font-medium tracking-[0.04em] text-[#8E98AD]">{label}</label>

      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="flex w-full items-center justify-between rounded-[1.25rem] border border-[#E5E7EB] bg-[#F7F6F3] px-4 py-3 text-left text-sm text-[#0F1720] shadow-[0_10px_30px_rgba(15,23,42,0.04)] transition hover:border-[#0F8B7E]/40 hover:bg-white focus:outline-none focus:ring-2 focus:ring-[#0F8B7E]/20"
      >
        <span className="truncate">{value}</span>

        <svg
          className={`ml-4 h-5 w-5 flex-shrink-0 text-[#8E98AD] transition-transform duration-200 ${open ? "rotate-180" : "rotate-0"}`}
          viewBox="0 0 20 20"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path d="M6 8l4 4 4-4" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && panelStyle && typeof document !== "undefined"
        ? createPortal(
            <ul
              ref={panelRef}
              role="listbox"
              tabIndex={-1}
              style={{
                position: "fixed",
                top: `${panelStyle.top}px`,
                left: `${panelStyle.left}px`,
                width: `${panelStyle.width}px`,
              }}
              className="z-[1000] max-h-72 overflow-auto rounded-[1.25rem] border border-[#E5E7EB] bg-white/95 py-2 shadow-[0_24px_60px_rgba(15,23,42,0.14)] backdrop-blur-xl"
            >
              {options.map((option) => {
                const selected = option === value

                return (
                  <li
                    key={option}
                    role="option"
                    aria-selected={selected}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      onChange(option)
                      setOpen(false)
                    }}
                    className={`cursor-pointer px-4 py-3 text-sm transition ${
                      selected
                        ? "bg-[#0F8B7E] text-white"
                        : "text-[#0F1720] hover:bg-[#F7F6F3] hover:text-[#0F8B7E]"
                    }`}
                  >
                    {option}
                  </li>
                )
              })}
            </ul>,
            document.body
          )
        : null}
    </div>
  )
}
