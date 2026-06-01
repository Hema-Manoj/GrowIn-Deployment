"use client"

import Link from "next/link"
import type { ReactNode } from "react"
import { useEffect, useMemo, useState } from "react"
import RouteTransitionFrame from "./route-transition"

const navigation = [
  { href: "/", label: "Home" },
  { href: "/discovery", label: "Discovery" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/thread/tier-3-pm-internship", label: "Thread" },
  { href: "/dashboard", label: "Dashboard" },
]

function getBookmarkCount() {
  if (typeof window === "undefined") {
    return 0
  }

  try {
    const stored = window.localStorage.getItem("growin-bookmarks")
    const parsed = stored ? (JSON.parse(stored) as string[]) : []
    return parsed.length
  } catch {
    return 0
  }
}

export default function SiteShell({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [bookmarkCount, setBookmarkCount] = useState(0)

  useEffect(() => {
    const syncBookmarks = () => setBookmarkCount(getBookmarkCount())

    syncBookmarks()
    window.addEventListener("storage", syncBookmarks)
    window.addEventListener("growin-bookmarks-updated", syncBookmarks as EventListener)

    return () => {
      window.removeEventListener("storage", syncBookmarks)
      window.removeEventListener("growin-bookmarks-updated", syncBookmarks as EventListener)
    }
  }, [])

  const menuItems = useMemo(
    () => [
      { href: "/dashboard", label: `Dashboard (${bookmarkCount})` },
      { href: "/discovery", label: "Discovery" },
      { href: "/leaderboard", label: "Leaderboard" },
    ],
    [bookmarkCount]
  )

  return (
    <div className="min-h-screen bg-transparent text-slate-900">
      <header className="sticky top-0 z-50 border-b border-white/70 bg-white/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link href="/" className="text-lg font-semibold tracking-[0.35em] text-teal-700">
            GROWIN
          </Link>

          <label className="hidden flex-1 items-center gap-3 rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-sm text-slate-500 shadow-sm lg:flex">
            <span>Search career paths</span>
            <input
              type="search"
              placeholder="Search threads, roles, pioneers"
              className="w-full bg-transparent text-slate-700 outline-none placeholder:text-slate-400"
            />
          </label>

          <nav className="hidden items-center gap-2 lg:flex">
            {navigation.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-full px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-teal-50 hover:text-teal-900"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="relative ml-auto hidden items-center gap-3 lg:flex">
            <button
              type="button"
              onClick={() => setNotificationsOpen((value) => !value)}
              className="rounded-full border border-slate-200 bg-white px-3 py-2 text-lg shadow-sm transition hover:border-teal-200"
              aria-label="Notifications"
            >
              🔔
            </button>

            {notificationsOpen ? (
              <div className="absolute right-0 top-14 w-72 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-400">
                    Notifications
                  </p>
                  <button
                    type="button"
                    onClick={() => setNotificationsOpen(false)}
                    className="rounded-full px-2 py-1 text-sm font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                    aria-label="Close notifications"
                  >
                    ×
                  </button>
                </div>
                <div className="mt-3 space-y-3 text-sm text-slate-700">
                  <div className="rounded-xl bg-slate-50 px-3 py-2">
                    Pioneer reply ready for a bookmarked thread.
                  </div>
                  <div className="rounded-xl bg-slate-50 px-3 py-2">
                    Your new discovery filters matched 3 fresh threads.
                  </div>
                </div>
              </div>
            ) : null}

            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((value) => !value)}
                className="flex items-center gap-3 rounded-full border border-slate-200 bg-white px-3 py-2 shadow-sm transition hover:border-teal-200"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-900 text-sm font-semibold text-white">
                  B
                </span>
                <span className="text-sm font-medium text-slate-700">Learner</span>
              </button>

              {menuOpen ? (
                <div className="absolute right-0 top-14 w-56 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
                  <div className="flex items-start justify-between gap-3">
                    <p className="px-3 py-2 text-xs font-semibold uppercase tracking-[0.3em] text-slate-400">
                      Menu
                    </p>
                    <button
                      type="button"
                      onClick={() => setMenuOpen(false)}
                      className="rounded-full px-2 py-1 text-sm font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                      aria-label="Close menu"
                    >
                      ×
                    </button>
                  </div>
                  {menuItems.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="block rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-teal-50 hover:text-teal-900"
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          <button
            type="button"
            className="ml-auto rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm lg:hidden"
            onClick={() => setMobileNavOpen((value) => !value)}
          >
            {mobileNavOpen ? "Close" : "Menu"}
          </button>
        </div>

        {mobileNavOpen ? (
          <div className="border-t border-slate-200 bg-white px-4 py-4 lg:hidden sm:px-6">
            <label className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500">
              <span>Search</span>
              <input
                type="search"
                placeholder="Search threads"
                className="w-full bg-transparent text-slate-700 outline-none placeholder:text-slate-400"
              />
            </label>

            <div className="mt-3 grid gap-2">
              {navigation.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-2xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-700"
                >
                  {item.label}
                </Link>
              ))}
            </div>

            <div className="mt-3 flex items-center justify-between rounded-2xl border border-slate-200 px-4 py-3">
              <div>
                <p className="text-sm font-medium text-slate-900">Notifications</p>
                <p className="text-xs text-slate-500">Pioneer replies and thread updates</p>
              </div>
              <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-900">
                {bookmarkCount} saved
              </span>
            </div>
          </div>
        ) : null}
      </header>

      <RouteTransitionFrame>{children}</RouteTransitionFrame>
    </div>
  )
}