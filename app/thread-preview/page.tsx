"use client";
import { createClient } from "@/lib/supabase/client";
import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";

type SectionKey =
    | "background"
    | "goal"
    | "timeline"
    | "what_worked"
    | "what_failed"
    | "gap"
    | "advice";

type Visibility = "public" | "private";

const SECTIONS: SectionKey[] = [
    "background", "goal", "timeline", "what_worked", "what_failed", "gap", "advice",
];

const SECTION_META: Record<SectionKey, { label: string; number: string; hint: string }> = {
    background: { label: "Background", number: "01", hint: "Who you are and where you started" },
    goal: { label: "Goal", number: "02", hint: "What you were trying to achieve" },
    timeline: { label: "Timeline", number: "03", hint: "How the journey unfolded over time" },
    what_worked: { label: "What Worked", number: "04", hint: "The moves that actually paid off" },
    what_failed: { label: "What Failed", number: "05", hint: "The honest lessons from what didn't work" },
    gap: { label: "The Gap", number: "06", hint: "What you wish you knew much earlier" },
    advice: { label: "Advice", number: "07", hint: "What you'd tell someone starting today" },
};

const VISIBILITY_OPTIONS: { value: Visibility; label: string; icon: string; desc: string }[] = [
    { value: "public", label: "Public", icon: "🌐", desc: "Anyone can read this thread" },
    { value: "private", label: "Private", icon: "🔒", desc: "Only you can see this" },
];

export default function ThreadPreviewPage() {
    const router = useRouter();

    const [thread, setThread] = useState<Record<SectionKey, string> | null>(null);
    const [edited, setEdited] = useState<Record<SectionKey, string> | null>(null);
    const [editingKey, setEditingKey] = useState<SectionKey | null>(null);
    const [visibility, setVisibility] = useState<Visibility>("public");
    const [isDark, setIsDark] = useState(true);
    const [isPublishing, setIsPublishing] = useState(false);
    const [saveIndicator, setSaveIndicator] = useState<SectionKey | null>(null);
    const [title, setTitle] = useState("");
    const [titleError, setTitleError] = useState(false);
    const textareaRefs = useRef<Partial<Record<SectionKey, HTMLTextAreaElement>>>({});

    // Load from sessionStorage
    useEffect(() => {
        try {
            const raw = sessionStorage.getItem("thread_draft");
            if (raw) {
                const parsed = JSON.parse(raw) as Record<SectionKey, string>;
                setThread(parsed);
                setEdited({ ...parsed });
            }
        } catch {
            // malformed — will show empty state
        }
    }, []);

    // Auto-resize textarea as user types
    useEffect(() => {
        if (editingKey) {
            const ta = textareaRefs.current[editingKey];
            if (ta) {
                ta.style.height = "auto";
                ta.style.height = ta.scrollHeight + "px";
                ta.focus();
                // Move cursor to end
                const len = ta.value.length;
                ta.setSelectionRange(len, len);
            }
        }
    }, [editingKey]);

    const handleClickText = (key: SectionKey) => {
        setEditingKey(key);
    };

    const handleBlur = useCallback((key: SectionKey) => {
        setEditingKey(null);
        // Flash save indicator
        setSaveIndicator(key);
        setTimeout(() => setSaveIndicator(null), 1800);
    }, []);

    const handleChange = useCallback((key: SectionKey, value: string) => {
        setEdited((prev) => prev ? { ...prev, [key]: value } : prev);
    }, []);

    const handleKeyDown = (e: React.KeyboardEvent, key: SectionKey) => {
        if (e.key === "Escape") {
            // Revert on Escape
            setEdited((prev) => prev && thread ? { ...prev, [key]: thread[key] } : prev);
            setEditingKey(null);
        }
    };

    const handlePublish = async () => {
        if (!title.trim()) {
            setTitleError(true);
            document.getElementById("tp-title-input")?.scrollIntoView({ behavior: "smooth", block: "center" });
            return;
        }
        if (!edited) return;
        setIsPublishing(true);

        try {
            const supabase = createClient();
            const { data: { user }, error: sessionError } = await supabase.auth.getUser();
            if (sessionError || !user) {
                alert("You must be logged in to publish.");
                setIsPublishing(false);
                return;
            }

            const jsonHeaders = { "Content-Type": "application/json" };

            // Step 1 — create draft
            const createRes = await fetch("/api/threads", {
                method: "POST",
                credentials: "include",
                headers: jsonHeaders,
                body: JSON.stringify({ title: title.trim() }),
            });
            if (!createRes.ok) throw new Error("Failed to create thread");
            const { id: threadId } = await createRes.json();

            // Step 2 — save sections
            const sections = SECTIONS.map((key, index) => ({
                section_type: key,
                content: edited[key],
                order_index: index,
            }));
            const draftRes = await fetch(`/api/threads/${threadId}/draft`, {
                method: "POST",
                credentials: "include",
                headers: jsonHeaders,
                body: JSON.stringify({ sections }),
            });
            if (!draftRes.ok) throw new Error("Failed to save draft sections");

            // Step 3 — publish
            const publishRes = await fetch(`/api/threads/${threadId}/publish`, {
                method: "POST",
                credentials: "include",
                headers: jsonHeaders,
                body: JSON.stringify({ is_visible: visibility === "public" }),
            });
            if (!publishRes.ok) throw new Error("Failed to publish thread");

            const { thread_id } = await publishRes.json();
            router.push(`/thread/${thread_id}`);

        } catch (err) {
            console.error("Publish failed:", err);
            alert("Something went wrong while publishing. Please try again.");
            setIsPublishing(false);
        }
    };
    const wordCount = (text: string) =>
        text.trim().split(/\s+/).filter(Boolean).length;

    const totalWords = edited
        ? SECTIONS.reduce((acc, k) => acc + wordCount(edited[k] ?? ""), 0)
        : 0;

    if (!thread || !edited) {
        return (
            <div className={`tp-root ${isDark ? "tp-dark" : "tp-light"}`}>
                <div className="tp-empty">
                    <p className="tp-empty-text">No thread draft found.</p>
                    <button className="tp-btn-ghost" onClick={() => router.push("/interview")}>
                        ← Back to interview
                    </button>
                </div>
                <style>{CSS}</style>
            </div>
        );
    }

    return (
        <div className={`tp-root ${isDark ? "tp-dark" : "tp-light"}`}>

            {/* ── Nav ── */}
            <header className="tp-nav">
                <div className="tp-nav-inner">
                    <span className="tp-logo">GrowIn</span>
                    <div className="tp-nav-right">
                        <span className="tp-nav-label">Thread Preview</span>

                        {/* Theme toggle */}
                        <button
                            className="tp-icon-btn"
                            onClick={() => setIsDark((d) => !d)}
                            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
                        >
                            {isDark ? (
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <circle cx="12" cy="12" r="5" />
                                    <line x1="12" y1="1" x2="12" y2="3" /><line x1="12" y1="21" x2="12" y2="23" />
                                    <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" /><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                                    <line x1="1" y1="12" x2="3" y2="12" /><line x1="21" y1="12" x2="23" y2="12" />
                                    <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" /><line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
                                </svg>
                            ) : (
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                                </svg>
                            )}
                        </button>
                    </div>
                </div>
            </header>

            {/* ── Hero header ── */}
            <div className="tp-hero">
                <div className="tp-hero-inner">
                    <div className="tp-hero-meta">
                        <span className="tp-chip">Draft</span>
                        <span className="tp-hero-words">{totalWords.toLocaleString()} words · 7 sections</span>
                    </div>
                    <h1 className="tp-hero-title">Review your thread</h1>
                    <p className="tp-hero-sub">
                        Give your thread a title, then click any section to edit.
                    </p>

                    {/* Title input */}
                    <div className={`tp-title-wrap ${titleError ? "tp-title-wrap--error" : ""}`}>
                        <input
                            id="tp-title-input"
                            type="text"
                            className="tp-title-input"
                            placeholder="Give your thread a title…"
                            value={title}
                            maxLength={100}
                            onChange={(e) => {
                                setTitle(e.target.value);
                                if (titleError) setTitleError(false);
                            }}
                            autoComplete="off"
                            spellCheck
                        />
                        <div className="tp-title-footer">
                            {titleError && (
                                <span className="tp-title-error">A title is required before publishing</span>
                            )}
                            <span className={`tp-title-count ${title.length >= 90 ? "tp-title-count--warn" : ""}`}>
                                {title.length}/100
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* ── Main content ── */}
            <main className="tp-main">
                <div className="tp-layout">

                    {/* Left — section cards */}
                    <div className="tp-cards">
                        {SECTIONS.map((key, i) => {
                            const meta = SECTION_META[key];
                            const isEditing = editingKey === key;
                            const isSaved = saveIndicator === key;
                            const text = edited[key] ?? "";

                            return (
                                <article
                                    key={key}
                                    className={`tp-card ${isEditing ? "tp-card--editing" : ""}`}
                                    style={{ animationDelay: `${i * 55}ms` }}
                                >
                                    {/* Card header */}
                                    <div className="tp-card-header">
                                        <div className="tp-card-label-group">
                                            <span className="tp-card-number">{meta.number}</span>
                                            <div>
                                                <h2 className="tp-card-label">{meta.label}</h2>
                                                <p className="tp-card-hint">{meta.hint}</p>
                                            </div>
                                        </div>
                                        <div className="tp-card-actions">
                                            {isSaved && (
                                                <span className="tp-saved-badge">
                                                    <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
                                                        <path d="M2 6L5 9L10 3" stroke="#0F8B7E" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                                                    </svg>
                                                    Saved
                                                </span>
                                            )}
                                            <span className="tp-word-count">{wordCount(text)}w</span>
                                        </div>
                                    </div>

                                    {/* Editable body */}
                                    <div
                                        className={`tp-card-body ${!isEditing ? "tp-card-body--clickable" : ""}`}
                                        onClick={() => !isEditing && handleClickText(key)}
                                    >
                                        {isEditing ? (
                                            <textarea
                                                ref={(el) => { if (el) textareaRefs.current[key] = el; }}
                                                className="tp-editor"
                                                value={text}
                                                onChange={(e) => handleChange(key, e.target.value)}
                                                onBlur={() => handleBlur(key)}
                                                onKeyDown={(e) => handleKeyDown(e, key)}
                                                spellCheck
                                            />
                                        ) : (
                                            <p className="tp-card-text">{text}</p>
                                        )}
                                    </div>

                                    {isEditing && (
                                        <p className="tp-edit-hint">Click outside or press Esc to finish · Esc to revert</p>
                                    )}
                                </article>
                            );
                        })}
                    </div>

                    {/* Right — sticky publish panel */}
                    <aside className="tp-sidebar">
                        <div className="tp-panel">

                            {/* Visibility */}
                            <div className="tp-panel-section">
                                <h3 className="tp-panel-title">Visibility</h3>
                                <div className="tp-vis-group">
                                    {VISIBILITY_OPTIONS.map((opt) => (
                                        <button
                                            key={opt.value}
                                            className={`tp-vis-btn ${visibility === opt.value ? "tp-vis-btn--active" : ""}`}
                                            onClick={() => setVisibility(opt.value)}
                                        >
                                            <span className="tp-vis-icon">{opt.icon}</span>
                                            <span className="tp-vis-info">
                                                <span className="tp-vis-label">{opt.label}</span>
                                                <span className="tp-vis-desc">{opt.desc}</span>
                                            </span>
                                            {visibility === opt.value && (
                                                <svg className="tp-vis-check" width="14" height="14" viewBox="0 0 14 14" fill="none">
                                                    <path d="M2.5 7L5.5 10L11.5 4" stroke="#0F8B7E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                                </svg>
                                            )}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Thread stats */}
                            <div className="tp-panel-section tp-panel-section--stats">
                                <h3 className="tp-panel-title">Summary</h3>
                                <div className="tp-stats">
                                    <div className="tp-stat">
                                        <span className="tp-stat-val">{totalWords.toLocaleString()}</span>
                                        <span className="tp-stat-label">Total words</span>
                                    </div>
                                    <div className="tp-stat">
                                        <span className="tp-stat-val">7</span>
                                        <span className="tp-stat-label">Sections</span>
                                    </div>
                                    <div className="tp-stat">
                                        <span className="tp-stat-val">~{Math.ceil(totalWords / 200)}m</span>
                                        <span className="tp-stat-label">Read time</span>
                                    </div>
                                </div>
                            </div>

                            {/* Publish */}
                            <button
                                className={`tp-publish-btn ${isPublishing ? "tp-publish-btn--loading" : ""}`}
                                onClick={handlePublish}
                                disabled={isPublishing}
                            >
                                {isPublishing ? (
                                    <>
                                        <span className="tp-spinner" />
                                        Publishing…
                                    </>
                                ) : (
                                    <>
                                        Publish Thread
                                        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                                            <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                                        </svg>
                                    </>
                                )}
                            </button>

                            <p className="tp-publish-note">
                                {visibility === "private"
                                    ? "This thread will only be visible to you."
                                    : "This thread will be visible to everyone on GrowIn."}
                            </p>
                        </div>
                    </aside>
                </div>
            </main>

            <style>{CSS}</style>
        </div>
    );
}

const CSS = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&family=DM+Serif+Display:ital@0;1&display=swap');

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  /* ── Shared tokens ───────────────────────────────────── */
  :root {
    --accent:       #0F8B7E;
    --accent-light: #E8F7F4;
    --accent-dark:  rgba(15,139,126,0.18);
    --r-sm:   8px; --r-md: 14px; --r-lg: 24px; --r-full: 9999px;
  }

  /* ── Dark ────────────────────────────────────────────── */
  .tp-dark {
    --bg:         #0B1120;
    --surface:    #1E293B;
    --surface-2:  #243044;
    --text:       #F3F4F6;
    --text-muted: #9CA3AF;
    --text-faint: #6B7280;
    --border:     #334155;
    --nav-bg:     rgba(11,17,32,0.84);
    --shadow-sm:  0 8px 30px rgba(0,0,0,0.25);
    --shadow-lg:  0 12px 40px rgba(0,0,0,0.4);
  }

  /* ── Light ───────────────────────────────────────────── */
  .tp-light {
    --bg:         #F7F6F3;
    --surface:    #FFFFFF;
    --surface-2:  #F0EEE9;
    --text:       #0F1720;
    --text-muted: #6B7280;
    --text-faint: #9CA3AF;
    --border:     #E5E7EB;
    --nav-bg:     rgba(247,246,243,0.88);
    --shadow-sm:  0 8px 30px rgba(0,0,0,0.06);
    --shadow-lg:  0 12px 40px rgba(0,0,0,0.09);
  }

  /* ── Root ────────────────────────────────────────────── */
  .tp-root {
    min-height: 100vh; background: var(--bg); color: var(--text);
    font-family: 'DM Sans', sans-serif; font-size: 15px;
    transition: background 0.25s ease, color 0.25s ease;
  }

  /* ── Nav ─────────────────────────────────────────────── */
  .tp-nav {
    position: sticky; top: 0; z-index: 30;
    background: var(--nav-bg);
    backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px);
    border-bottom: 1px solid var(--border);
    transition: background 0.25s ease, border-color 0.25s ease;
  }
  .tp-nav-inner {
    max-width: 1060px; margin: 0 auto; padding: 14px 32px;
    display: flex; align-items: center; justify-content: space-between;
  }
  .tp-logo {
    font-family: 'DM Serif Display', serif; font-size: 22px;
    color: var(--text); letter-spacing: -0.3px;
  }
  .tp-nav-right { display: flex; align-items: center; gap: 14px; }
  .tp-nav-label {
    font-size: 13px; font-weight: 500; color: var(--text-muted);
    letter-spacing: 0.01em;
  }

  .tp-icon-btn {
    width: 34px; height: 34px; border-radius: var(--r-full);
    border: 1px solid var(--border); background: var(--surface);
    color: var(--text-muted); display: flex; align-items: center;
    justify-content: center; cursor: pointer;
    transition: all 0.2s ease;
  }
  .tp-icon-btn:hover {
    color: var(--accent); border-color: var(--accent);
    background: var(--accent-light); box-shadow: 0 0 0 3px var(--accent-dark);
    transform: scale(1.08);
  }

  /* ── Hero ────────────────────────────────────────────── */
  .tp-hero {
    border-bottom: 1px solid var(--border);
    background: var(--surface);
    transition: background 0.25s ease, border-color 0.25s ease;
  }
  .tp-hero-inner {
    max-width: 1060px; margin: 0 auto; padding: 40px 32px 36px;
  }
  .tp-hero-meta {
    display: flex; align-items: center; gap: 12px; margin-bottom: 14px;
  }
  .tp-chip {
    font-size: 11px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase;
    color: var(--accent); background: var(--accent-dark);
    border: 1px solid rgba(15,139,126,0.25);
    padding: 3px 10px; border-radius: var(--r-full);
  }
  .tp-hero-words { font-size: 13px; color: var(--text-muted); }
  .tp-hero-title {
    font-family: 'DM Serif Display', serif; font-size: 2rem;
    color: var(--text); letter-spacing: -0.4px; margin-bottom: 8px;
  }
  .tp-hero-sub { font-size: 15px; color: var(--text-muted); line-height: 1.6; margin-bottom: 24px; }

  /* ── Title input ─────────────────────────────────────── */
  .tp-title-wrap {
    margin-top: 4px;
    border: 1.5px solid var(--border);
    border-radius: var(--r-md);
    background: var(--surface);
    transition: border-color 0.2s ease, box-shadow 0.2s ease, background 0.25s ease;
    overflow: hidden;
  }
  .tp-title-wrap:focus-within {
    border-color: var(--accent);
    box-shadow: 0 0 0 3px var(--accent-dark);
  }
  .tp-title-wrap--error {
    border-color: #F87171;
    box-shadow: 0 0 0 3px rgba(248,113,113,0.15);
  }

  .tp-title-input {
    width: 100%; padding: 16px 20px 12px;
    font-family: 'DM Serif Display', serif;
    font-size: 1.4rem; color: var(--text);
    background: transparent; border: none; outline: none;
    letter-spacing: -0.3px; line-height: 1.3;
    transition: color 0.25s ease;
  }
  .tp-title-input::placeholder { color: var(--text-faint); font-style: italic; }

  .tp-title-footer {
    display: flex; align-items: center; justify-content: space-between;
    padding: 0 20px 10px; min-height: 24px;
  }
  .tp-title-error {
    font-size: 12px; color: #F87171; animation: tp-fadeup 0.2s ease;
  }
  .tp-title-count {
    font-size: 11px; color: var(--text-faint);
    margin-left: auto; font-variant-numeric: tabular-nums;
    transition: color 0.2s ease;
  }
  .tp-title-count--warn { color: #F59E0B; }

  /* ── Layout ──────────────────────────────────────────── */
  .tp-main { max-width: 1060px; margin: 0 auto; padding: 40px 32px 80px; }
  .tp-layout {
    display: grid; grid-template-columns: 1fr 300px; gap: 32px; align-items: start;
  }

  @media (max-width: 780px) {
    .tp-layout { grid-template-columns: 1fr; }
    .tp-sidebar { position: static !important; }
  }

  /* ── Section cards ───────────────────────────────────── */
  .tp-cards { display: flex; flex-direction: column; gap: 16px; }

  .tp-card {
    background: var(--surface); border: 1px solid var(--border);
    border-radius: var(--r-lg); padding: 28px 28px 24px;
    box-shadow: var(--shadow-sm);
    animation: tp-fadeup 0.4s ease both;
    transition: background 0.25s ease, border-color 0.25s ease,
                box-shadow 0.2s ease, transform 0.2s ease;
  }
  .tp-card:hover { box-shadow: var(--shadow-lg); transform: translateY(-1px); }
  .tp-card--editing {
    border-color: var(--accent);
    box-shadow: 0 0 0 3px var(--accent-dark), var(--shadow-lg);
    transform: none;
  }

  @keyframes tp-fadeup {
    from { opacity: 0; transform: translateY(10px); }
    to   { opacity: 1; transform: translateY(0); }
  }

  .tp-card-header {
    display: flex; align-items: flex-start; justify-content: space-between;
    margin-bottom: 18px;
  }
  .tp-card-label-group { display: flex; align-items: flex-start; gap: 14px; }
  .tp-card-number {
    font-family: 'DM Serif Display', serif; font-size: 13px;
    color: var(--accent); opacity: 0.7; margin-top: 2px; flex-shrink: 0;
    font-variant-numeric: tabular-nums;
  }
  .tp-card-label {
    font-family: 'DM Serif Display', serif; font-size: 1.15rem;
    color: var(--text); letter-spacing: -0.2px; margin-bottom: 3px;
  }
  .tp-card-hint { font-size: 12px; color: var(--text-faint); }

  .tp-card-actions { display: flex; align-items: center; gap: 10px; flex-shrink: 0; }

  .tp-saved-badge {
    display: flex; align-items: center; gap: 4px;
    font-size: 11px; font-weight: 600; color: var(--accent);
    animation: tp-fadeup 0.2s ease;
  }

  .tp-word-count {
    font-size: 11px; font-weight: 600; letter-spacing: 0.04em;
    color: var(--text-faint); background: var(--surface-2);
    padding: 3px 8px; border-radius: var(--r-full);
    transition: background 0.25s ease;
  }

  /* Editable text area */
  .tp-card-body { border-radius: var(--r-sm); transition: background 0.15s ease; }
  .tp-card-body--clickable {
    cursor: text; padding: 12px 14px; margin: -12px -14px;
    border-radius: var(--r-md);
  }
  .tp-card-body--clickable:hover { background: var(--surface-2); }

  .tp-card-text {
    font-size: 15px; line-height: 1.75; color: var(--text);
    white-space: pre-wrap; word-break: break-word;
  }

  .tp-editor {
    width: 100%; font-size: 15px; line-height: 1.75;
    font-family: 'DM Sans', sans-serif; color: var(--text);
    background: transparent; border: none; outline: none;
    resize: none; overflow: hidden; min-height: 80px;
    transition: color 0.25s ease;
  }

  .tp-edit-hint {
    font-size: 11px; color: var(--text-faint);
    margin-top: 10px; letter-spacing: 0.02em;
  }

  /* ── Sidebar ─────────────────────────────────────────── */
  .tp-sidebar { position: sticky; top: 86px; }

  .tp-panel {
    background: var(--surface); border: 1px solid var(--border);
    border-radius: var(--r-lg); padding: 24px;
    box-shadow: var(--shadow-sm);
    transition: background 0.25s ease, border-color 0.25s ease;
  }

  .tp-panel-section { margin-bottom: 24px; }
  .tp-panel-section--stats { padding-top: 20px; border-top: 1px solid var(--border); }

  .tp-panel-title {
    font-size: 11px; font-weight: 700; letter-spacing: 0.08em;
    text-transform: uppercase; color: var(--text-faint);
    margin-bottom: 12px;
  }

  /* Visibility buttons */
  .tp-vis-group { display: flex; flex-direction: column; gap: 8px; }
  .tp-vis-btn {
    display: flex; align-items: center; gap: 10px;
    padding: 10px 12px; border-radius: var(--r-md);
    border: 1px solid var(--border); background: transparent;
    cursor: pointer; text-align: left; width: 100%;
    transition: all 0.15s ease; color: var(--text);
    font-family: 'DM Sans', sans-serif;
  }
  .tp-vis-btn:hover { border-color: var(--accent); background: var(--accent-dark); }
  .tp-vis-btn--active {
    border-color: var(--accent); background: var(--accent-dark);
    box-shadow: 0 0 0 2px var(--accent-dark);
  }
  .tp-vis-icon { font-size: 16px; flex-shrink: 0; line-height: 1; }
  .tp-vis-info { display: flex; flex-direction: column; gap: 1px; flex: 1; }
  .tp-vis-label { font-size: 13px; font-weight: 600; color: var(--text); }
  .tp-vis-desc { font-size: 11px; color: var(--text-muted); }
  .tp-vis-check { flex-shrink: 0; color: var(--accent); }

  /* Stats */
  .tp-stats { display: grid; grid-template-columns: repeat(3,1fr); gap: 8px; }
  .tp-stat {
    background: var(--surface-2); border-radius: var(--r-sm);
    padding: 12px 8px; text-align: center;
    transition: background 0.25s ease;
  }
  .tp-stat-val {
    display: block; font-family: 'DM Serif Display', serif;
    font-size: 1.3rem; color: var(--text); letter-spacing: -0.3px;
  }
  .tp-stat-label {
    display: block; font-size: 10px; font-weight: 600;
    letter-spacing: 0.06em; text-transform: uppercase; color: var(--text-faint);
    margin-top: 3px;
  }

  /* Publish button */
  .tp-publish-btn {
    width: 100%; display: flex; align-items: center; justify-content: center;
    gap: 8px; padding: 14px 20px; border-radius: var(--r-full);
    background: var(--accent); color: white; border: none;
    font-size: 15px; font-weight: 600; font-family: 'DM Sans', sans-serif;
    cursor: pointer; margin-top: 20px;
    box-shadow: 0 4px 20px rgba(15,139,126,0.35);
    transition: all 0.2s ease;
  }
  .tp-publish-btn:hover:not(:disabled) {
    transform: translateY(-1px); box-shadow: 0 8px 28px rgba(15,139,126,0.45);
  }
  .tp-publish-btn--loading { opacity: 0.75; cursor: not-allowed; }

  .tp-spinner {
    width: 15px; height: 15px; border: 2px solid rgba(255,255,255,0.35);
    border-top-color: white; border-radius: 50%;
    animation: tp-spin 0.7s linear infinite;
  }
  @keyframes tp-spin { to { transform: rotate(360deg); } }

  .tp-publish-note {
    font-size: 12px; color: var(--text-faint); text-align: center;
    margin-top: 10px; line-height: 1.5;
  }

  /* Ghost button */
  .tp-btn-ghost {
    padding: 10px 20px; border-radius: var(--r-full);
    border: 1px solid var(--border); background: transparent;
    color: var(--text-muted); font-size: 14px; font-family: 'DM Sans', sans-serif;
    cursor: pointer; transition: all 0.2s;
  }
  .tp-btn-ghost:hover { border-color: var(--accent); color: var(--accent); }

  /* Empty state */
  .tp-empty {
    display: flex; flex-direction: column; align-items: center;
    justify-content: center; gap: 16px; min-height: 100vh;
  }
  .tp-empty-text { font-size: 16px; color: var(--text-muted); }
`;