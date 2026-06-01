"use client"

import Link from "next/link"
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import { motion } from "framer-motion"
import type { Thread } from "../lib/growin-data"
import {
  addBookmark,
  copyToClipboard,
  readStoredIds,
  removeBookmark,
  setStoredIdPresence,
  submitReaction,
} from "../lib/growin-interactions"

type ThreadCardProps = {
  thread: Thread
}

function subscribeToBookmarks(callback: () => void) {
  const handler = () => callback()

  window.addEventListener("storage", handler)
  window.addEventListener("growin-bookmarks-updated", handler)

  return () => {
    window.removeEventListener("storage", handler)
    window.removeEventListener("growin-bookmarks-updated", handler)
  }
}

export default function ThreadCard({
  thread,
}: ThreadCardProps) {
  const [bookmarked, setBookmarked] = useState(false)
  const bookmarkedFromStore = useSyncExternalStore(
    subscribeToBookmarks,
    () => readStoredIds("growin-bookmarks").includes(thread.slug),
    () => false
  )
  const [bookmarkCount, setBookmarkCount] = useState(thread.bookmarks)
  const [bookmarkPending, setBookmarkPending] = useState(false)
  const [liked, setLiked] = useState(false)
  const [insightful, setInsightful] = useState(false)
  const [likes, setLikes] = useState(thread.likes)
  const [insights, setInsights] = useState(thread.insights)
  const [reactionPending, setReactionPending] = useState<"like" | "insightful" | null>(null)
  const [shareCopied, setShareCopied] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const shareTimerRef = useRef<number | null>(null)
  const errorTimerRef = useRef<number | null>(null)

  const freshnessWidth = useMemo(() => `${thread.freshnessValue}%`, [thread.freshnessValue])

  useEffect(() => {
    setBookmarked(bookmarkedFromStore)
  }, [bookmarkedFromStore])

  useEffect(() => {
    return () => {
      if (shareTimerRef.current) {
        window.clearTimeout(shareTimerRef.current)
      }

      if (errorTimerRef.current) {
        window.clearTimeout(errorTimerRef.current)
      }
    }
  }, [])

  const showError = (message: string) => {
    if (errorTimerRef.current) {
      window.clearTimeout(errorTimerRef.current)
    }

    setErrorMessage(message)
    errorTimerRef.current = window.setTimeout(() => {
      setErrorMessage(null)
    }, 3000)
  }

  const toggleBookmark = async () => {
    if (bookmarkPending) {
      return
    }

    const nextActive = !bookmarked
    const previousCount = bookmarkCount

    setBookmarkPending(true)
    setBookmarked(nextActive)
    setBookmarkCount((current) => current + (nextActive ? 1 : -1))
    setStoredIdPresence("growin-bookmarks", thread.slug, nextActive)

    try {
      const response = nextActive ? await addBookmark(thread.slug) : await removeBookmark(thread.slug)
      setBookmarkCount(response.bookmarks)
      setBookmarked(response.bookmarked)
      setStoredIdPresence("growin-bookmarks", thread.slug, response.bookmarked)
      setErrorMessage(null)
    } catch {
      setBookmarked(!nextActive)
      setBookmarkCount(previousCount)
      setStoredIdPresence("growin-bookmarks", thread.slug, !nextActive)
      showError("Could not update bookmark. Please try again.")
    } finally {
      setBookmarkPending(false)
    }
  }

  const toggleReaction = async (reaction: "like" | "insightful") => {
    if (reactionPending) {
      return
    }

    const isActive = reaction === "like" ? liked : insightful
    const nextActive = !isActive
    const previousLikes = likes
    const previousInsights = insights
    const previousLiked = liked
    const previousInsightful = insightful

    setReactionPending(reaction)

    if (reaction === "like") {
      setLiked(nextActive)
      setLikes((value) => value + (nextActive ? 1 : -1))
    } else {
      setInsightful(nextActive)
      setInsights((value) => value + (nextActive ? 1 : -1))
    }

    try {
      const response = await submitReaction(thread.slug, reaction, nextActive)
      setLikes(response.likes)
      setInsights(response.insights)
      setErrorMessage(null)
    } catch {
      setLiked(previousLiked)
      setInsightful(previousInsightful)
      setLikes(previousLikes)
      setInsights(previousInsights)
      showError("Reaction could not be saved. Please try again.")
    } finally {
      setReactionPending(null)
    }
  }

  const toggleLike = () => toggleReaction("like")

  const toggleInsightful = () => toggleReaction("insightful")

  const shareThread = async () => {
    try {
      await copyToClipboard(window.location.href)
      setShareCopied(true)

      if (shareTimerRef.current) {
        window.clearTimeout(shareTimerRef.current)
      }

      shareTimerRef.current = window.setTimeout(() => {
        setShareCopied(false)
      }, 1500)
    } catch {
      showError("Could not copy the thread link.")
    }
  }

  const reactionButtonClass = (active: boolean) =>
    active
      ? "bg-teal-950 text-white shadow-[0_12px_24px_rgba(15,139,126,0.18)]"
      : "border border-slate-200 text-slate-700 hover:border-teal-200 hover:text-teal-900"

  return (
    <motion.article
      whileHover={{ y: -4 }}
      transition={{ type: "spring", stiffness: 260, damping: 24 }}
      className="relative overflow-hidden rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-xl"
    >
      {errorMessage ? (
        <div className="absolute right-4 top-4 z-10 rounded-2xl border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-700 shadow-lg">
          {errorMessage}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-full bg-teal-950 px-4 py-1 text-sm font-medium text-white">
            Career Thread
          </span>
          <span className="rounded-full bg-teal-50 px-3 py-1 text-sm font-semibold text-teal-900">
            {thread.similarity}% match
          </span>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-medium text-slate-600">
            {thread.freshness}
          </span>
        </div>

        <button
          type="button"
          onClick={toggleBookmark}
          disabled={bookmarkPending}
          className={`rounded-full px-4 py-2 text-sm font-medium transition ${
            bookmarked ? "bg-teal-950 text-white" : "border border-slate-200 bg-white text-slate-700 hover:border-teal-200 hover:text-teal-900"
          }`}
        >
          {bookmarkPending ? "Saving..." : bookmarked ? "Bookmarked" : "Bookmark"}
        </button>
      </div>

      <div className="mt-5 flex items-center gap-3 text-sm text-slate-500">
        <span className="font-medium text-slate-900">{thread.author}</span>
        <span>•</span>
        <span>{thread.role}</span>
        <span>•</span>
        <span>{thread.domain}</span>
      </div>

      <h2 className="mt-4 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
        {thread.title}
      </h2>

      <p className="mt-3 text-sm leading-7 text-slate-600 sm:text-base">{thread.description}</p>

      <div className="mt-5 flex flex-wrap gap-2">
        {thread.tags.map((tag) => (
          <span key={tag} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
            {tag}
          </span>
        ))}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Likes</p>
          <div className="mt-2 flex items-center gap-3">
            <motion.button
              type="button"
              onClick={toggleLike}
              disabled={reactionPending === "like"}
              whileTap={{ scale: 0.97 }}
              whileHover={{ y: -2 }}
              className={`rounded-full px-3 py-2 text-sm font-medium transition ${reactionButtonClass(liked)}`}
            >
              Like ❤️
            </motion.button>
            <span className="text-lg font-semibold text-slate-950">{likes}</span>
          </div>
        </div>

        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Found insightful</p>
          <div className="mt-2 flex items-center gap-3">
            <motion.button
              type="button"
              onClick={toggleInsightful}
              disabled={reactionPending === "insightful"}
              whileTap={{ scale: 0.97 }}
              whileHover={{ y: -2 }}
              className={`rounded-full px-3 py-2 text-sm font-medium transition ${reactionButtonClass(insightful)}`}
            >
              Insightful 💡
            </motion.button>
            <span className="text-lg font-semibold text-slate-950">{insights}</span>
          </div>
        </div>

        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Freshness</p>
          <div className="mt-2 h-2 rounded-full bg-slate-100">
            <div className="h-2 rounded-full bg-teal-500" style={{ width: freshnessWidth }} />
          </div>
          <p className="mt-2 text-sm text-slate-600">{thread.freshnessValue}% fresh</p>
        </div>

        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Bookmarks</p>
          <div className="mt-2 flex items-center gap-3">
            <motion.button
              type="button"
              onClick={toggleBookmark}
              disabled={bookmarkPending}
              whileTap={{ scale: 0.97 }}
              whileHover={{ y: -2 }}
              className={`rounded-full px-3 py-2 text-sm font-medium transition ${reactionButtonClass(bookmarked)}`}
            >
              {bookmarked ? "Bookmarked 🔖" : "Bookmark 🔖"}
            </motion.button>
            <span className="text-lg font-semibold text-slate-950">{bookmarkCount}</span>
          </div>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-5 text-sm text-slate-500">
          <span>{thread.comments} questions</span>
          <span>{bookmarkCount} saves</span>
          <span>{thread.matchLabel}</span>
        </div>

        <Link
          href={`/thread/${thread.slug}`}
          className="rounded-full bg-teal-950 px-5 py-3 text-sm font-medium text-white transition hover:bg-teal-800"
        >
          View thread
        </Link>
      </div>
      {shareCopied ? (
        <div className="mt-4 inline-flex rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-900">
          Copied!
        </div>
      ) : null}
    </motion.article>
  )
}