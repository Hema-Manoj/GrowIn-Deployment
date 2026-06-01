"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";

type Role = "user" | "assistant";

interface Message {
    role: Role;
    content: string;
    isStreaming?: boolean;
}

type SectionKey =
    | "background"
    | "goal"
    | "timeline"
    | "what_worked"
    | "what_failed"
    | "gap"
    | "advice";

interface FollowUpQueue {
    gap: string | null;
    cue: string | null;
}

const SECTIONS: SectionKey[] = [
    "background", "goal", "timeline", "what_worked", "what_failed", "gap", "advice",
];

const SECTION_LABELS: Record<SectionKey, string> = {
    background: "Background", goal: "Goal", timeline: "Timeline",
    what_worked: "What Worked", what_failed: "What Failed", gap: "The Gap", advice: "Advice",
};

const FRAMING_MESSAGES: Partial<Record<SectionKey, string>> = {
    what_failed: "What didn't work is often the most valuable part of a thread. Be honest — this is what saves others months of wasted effort.",
    gap: "This one's subtle — not what you tried and failed, but what you didn't even know you needed until much later.",
};

function extractJSON(text: string): Record<string, string> | null {
    try {
        const match = text.match(/\{[\s\S]*\}/);
        if (!match) return null;
        const parsed = JSON.parse(match[0]);
        const keys: SectionKey[] = ["background", "goal", "timeline", "what_worked", "what_failed", "gap", "advice"];
        const hasAll = keys.every((k) => typeof parsed[k] === "string" && parsed[k].length > 0);
        return hasAll ? parsed : null;
    } catch {
        return null;
    }
}

function wordCount(text: string): number {
    return text.trim().split(/\s+/).filter(Boolean).length;
}

export default function InterviewPage() {
    const router = useRouter();

    const [messages, setMessages] = useState<Message[]>([]);
    const [currentSection, setCurrentSection] = useState(0);
    const [isStreaming, setIsStreaming] = useState(false);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [inputValue, setInputValue] = useState("");
    const [interviewComplete, setInterviewComplete] = useState(false);
    const [threadJSON, setThreadJSON] = useState<Record<string, string> | null>(null);
    const [inputError, setInputError] = useState("");
    const [pendingFraming, setPendingFraming] = useState<string | null>(null);
    const [hasStarted, setHasStarted] = useState(false);
    const [followUpQueue, setFollowUpQueue] = useState<FollowUpQueue>({ gap: null, cue: null });
    const [followUpStage, setFollowUpStage] = useState<"idle" | "gap" | "cue">("idle");
    const [isDark, setIsDark] = useState(true);

    // VOICE states
    const [isListening, setIsListening] = useState(false);
    const [isTranscribing, setIsTranscribing] = useState(false);
    const [voiceError, setVoiceError] = useState<string | null>(null);
    const [recordingDuration, setRecordingDuration] = useState(0);

    // ── Refs ──────────────────────────────────────────────────────────────────
    const followUpStageRef = useRef<"idle" | "gap" | "cue">("idle");
    const followUpQueueRef = useRef<FollowUpQueue>({ gap: null, cue: null });
    const completedSectionsRef = useRef<Record<string, string>>({});
    const currentStaticAnswer = useRef<string>("");
    const currentSectionRef = useRef<number>(0);
    const staticAnsweredRef = useRef<boolean>(false);
    const currentFollowUpSectionRef = useRef<number>(0);
    const awaitingRepromptRef = useRef<boolean>(false);

    const bottomRef = useRef<HTMLDivElement>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    // VOICE refs
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<Blob[]>([]);
    const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages]);

    useEffect(() => {
        const ta = textareaRef.current;
        if (!ta) return;
        ta.style.height = "auto";
        ta.style.height = Math.min(ta.scrollHeight, 160) + "px";
    }, [inputValue]);

    useEffect(() => {
        if (hasStarted) return;
        setHasStarted(true);
        streamAIResponse([], { sectionComplete: false, sectionIndex: 0 });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // VOICE: cleanup on unmount
    useEffect(() => {
        return () => {
            mediaRecorderRef.current?.stop();
            if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
        };
    }, []);

    // ── Sync setters ──────────────────────────────────────────────────────────
    const setFollowUpStageSync = useCallback((stage: "idle" | "gap" | "cue") => {
        followUpStageRef.current = stage;
        setFollowUpStage(stage);
    }, []);

    const setFollowUpQueueSync = useCallback((queue: FollowUpQueue) => {
        followUpQueueRef.current = queue;
        setFollowUpQueue(queue);
    }, []);

    const saveCompletedSection = useCallback((sectionKey: string, answer: string) => {
        completedSectionsRef.current = { ...completedSectionsRef.current, [sectionKey]: answer };
    }, []);

    const advanceSection = useCallback(() => {
        const nextIdx = currentSectionRef.current + 1;
        if (nextIdx < SECTIONS.length) {
            currentSectionRef.current = nextIdx;
            setCurrentSection(nextIdx);
            staticAnsweredRef.current = false;
            awaitingRepromptRef.current = false;
            const framing = FRAMING_MESSAGES[SECTIONS[nextIdx]];
            if (framing) setPendingFraming(framing);
        }
        return nextIdx;
    }, []);

    // ── Voice: send audio to Groq Whisper ─────────────────────────────────────
    const transcribeAudio = useCallback(async (audioBlob: Blob) => {
        setIsTranscribing(true);
        setVoiceError(null);
        try {
            const mimeType = audioBlob.type || "audio/webm";
            const extension = mimeType.includes("mp4") ? "mp4" : "webm";
            const file = new File([audioBlob], `recording.${extension}`, { type: mimeType });

            const formData = new FormData();
            formData.append("audio", file);

            const res = await fetch("/api/transcribe", {
                method: "POST",
                body: formData,
            });

            if (!res.ok) throw new Error("Transcription failed");
            const data = await res.json();

            if (data.transcript) {
                setInputValue((prev) => {
                    const existing = prev.trim();
                    return existing ? existing + " " + data.transcript.trim() : data.transcript.trim();
                });
                setTimeout(() => textareaRef.current?.focus(), 50);
            }
        } catch {
            setVoiceError("Transcription failed — please type your answer.");
        } finally {
            setIsTranscribing(false);
        }
    }, []);

    // ── Voice: start recording ─────────────────────────────────────────────────
    const startListening = useCallback(async () => {
        setVoiceError(null);
        setRecordingDuration(0);
        audioChunksRef.current = [];

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

            const mimeType = MediaRecorder.isTypeSupported("audio/webm")
                ? "audio/webm"
                : "audio/mp4";

            const mediaRecorder = new MediaRecorder(stream, { mimeType });

            mediaRecorder.ondataavailable = (e) => {
                if (e.data.size > 0) {
                    audioChunksRef.current.push(e.data);
                }
            };

            mediaRecorder.onstop = () => {
                stream.getTracks().forEach((track) => track.stop());
                if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
                setIsListening(false);
                setRecordingDuration(0);

                const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
                if (audioBlob.size > 0) {
                    transcribeAudio(audioBlob);
                }
            };

            mediaRecorder.start();
            mediaRecorderRef.current = mediaRecorder;
            setIsListening(true);

            recordingTimerRef.current = setInterval(() => {
                setRecordingDuration((d) => d + 1);
            }, 1000);

        } catch (err: unknown) {
            const error = err as { name?: string };
            if (error.name === "NotAllowedError") {
                setVoiceError("Microphone access denied. Please allow mic access in your browser.");
            } else {
                setVoiceError("Could not access microphone.");
            }
        }
    }, [transcribeAudio]);

    // ── Voice: stop recording ──────────────────────────────────────────────────
    const stopListening = useCallback(() => {
        mediaRecorderRef.current?.stop();
    }, []);

    const toggleVoice = useCallback(() => {
        if (isListening) {
            stopListening();
        } else {
            startListening();
        }
    }, [isListening, startListening, stopListening]);

    // ── AI streaming ──────────────────────────────────────────────────────────
    const streamAIResponse = useCallback(async (
        history: Message[],
        options: {
            followUpQuestion?: string;
            sectionComplete?: boolean;
            sectionIndex?: number;
            isFinalSection?: boolean;
        } = {}
    ) => {
        if (options.isFinalSection) {
            const draft = { ...completedSectionsRef.current } as Record<string, string>;
            setCurrentSection(SECTIONS.length - 1);
            setThreadJSON(draft);
            setInterviewComplete(true);
            return;
        }

        setIsStreaming(true);
        const placeholderIndex = history.length;

        setMessages((prev) => [
            ...prev,
            { role: "assistant", content: "", isStreaming: true },
        ]);

        try {
            const res = await fetch("/api/interview-chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    messages: history.map(({ role, content }) => ({ role, content })),
                    currentSection: options.sectionIndex ?? currentSectionRef.current,
                    followUpQuestion: options.followUpQuestion ?? null,
                    sectionComplete: options.sectionComplete ?? false,
                }),
            });

            if (!res.ok || !res.body) throw new Error("Stream failed");

            const reader = res.body.getReader();
            const decoder = new TextDecoder();
            let fullText = "";

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                const chunk = decoder.decode(value, { stream: true });
                fullText += chunk;

                setMessages((prev) => {
                    const updated = [...prev];
                    updated[placeholderIndex] = { role: "assistant", content: fullText, isStreaming: true };
                    return updated;
                });
            }

            setMessages((prev) => {
                const updated = [...prev];
                updated[placeholderIndex] = { role: "assistant", content: fullText, isStreaming: false };
                return updated;
            });

            const parsed = extractJSON(fullText);
            if (parsed) {
                const draft = { ...completedSectionsRef.current } as Record<string, string>;
                setCurrentSection(SECTIONS.length - 1);
                setThreadJSON(draft);
                setInterviewComplete(true);
                return;
            }

        } catch {
            setMessages((prev) => {
                const updated = [...prev];
                updated[placeholderIndex] = {
                    role: "assistant",
                    content: "Something went wrong. Please try refreshing.",
                    isStreaming: false,
                };
                return updated;
            });
        } finally {
            setIsStreaming(false);
        }
    }, []);

    const runExtractCues = useCallback(async (
        pioneerResponse: string,
        history: Message[],
        sectionIndex: number,
    ) => {
        setIsAnalyzing(true);
        const section = SECTIONS[sectionIndex];
        currentFollowUpSectionRef.current = sectionIndex;

        try {
            const res = await fetch("/api/extract-cues", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    section,
                    response: pioneerResponse,
                    priorSections: completedSectionsRef.current,
                }),
            });

            const data = await res.json();

            if (data.reprompt_needed) {
                awaitingRepromptRef.current = true;
                setMessages((prev) => [
                    ...prev,
                    { role: "assistant", content: data.reprompt_question },
                ]);
                return;
            }

            awaitingRepromptRef.current = false;

            const queue: FollowUpQueue = {
                gap: data.gap_needed ? data.gap_question : null,
                cue: data.cue_needed ? data.cue_question : null,
            };

            setFollowUpQueueSync(queue);

            if (queue.gap) {
                setFollowUpStageSync("gap");
                await streamAIResponse(history, { followUpQuestion: queue.gap, sectionIndex });
            } else if (queue.cue) {
                setFollowUpStageSync("cue");
                await streamAIResponse(history, { followUpQuestion: queue.cue, sectionIndex });
            } else {
                saveCompletedSection(section, pioneerResponse);
                setFollowUpStageSync("idle");
                setFollowUpQueueSync({ gap: null, cue: null });
                const completedIdx = sectionIndex;
                const nextIdx = advanceSection();
                const isFinalSection = nextIdx >= SECTIONS.length;
                await streamAIResponse(history, { sectionComplete: true, sectionIndex: completedIdx, isFinalSection });
            }

        } catch (error) {
            console.error("Extract cues failed, falling back to advance section:", error);
            saveCompletedSection(section, pioneerResponse);
            setFollowUpStageSync("idle");
            setFollowUpQueueSync({ gap: null, cue: null });
            const completedIdx = sectionIndex;
            advanceSection();
            await streamAIResponse(history, { sectionComplete: true, sectionIndex: completedIdx });
        } finally {
            setIsAnalyzing(false);
        }
    }, [saveCompletedSection, advanceSection, streamAIResponse, setFollowUpStageSync, setFollowUpQueueSync]);

    const handleSend = useCallback(async () => {
        const trimmed = inputValue.trim();
        if (!trimmed) return;
        if (wordCount(trimmed) < 10) {
            setInputError("Please write at least 10 words so we can capture your story properly.");
            return;
        }

        setInputError("");
        setVoiceError(null);
        setInputValue("");

        const userMessage: Message = { role: "user", content: trimmed };
        const newHistory = [...messages, userMessage];
        setMessages(newHistory);

        const sectionIndex = followUpStageRef.current === "idle"
            ? currentSectionRef.current
            : currentFollowUpSectionRef.current;

        if (followUpStageRef.current === "idle") {
            if (!staticAnsweredRef.current) {
                staticAnsweredRef.current = true;
                currentStaticAnswer.current = trimmed;
                await runExtractCues(trimmed, newHistory, sectionIndex);
            } else if (awaitingRepromptRef.current) {
                currentStaticAnswer.current = trimmed;
                await runExtractCues(trimmed, newHistory, sectionIndex);
            } else {
                await streamAIResponse(newHistory, { sectionIndex, sectionComplete: false });
            }
        } else if (followUpStageRef.current === "gap") {
            currentStaticAnswer.current += `\n\n${trimmed}`;
            if (followUpQueueRef.current.cue) {
                setFollowUpStageSync("cue");
                await streamAIResponse(newHistory, {
                    followUpQuestion: followUpQueueRef.current.cue,
                    sectionIndex,
                });
            } else {
                saveCompletedSection(SECTIONS[sectionIndex], currentStaticAnswer.current);
                setFollowUpStageSync("idle");
                setFollowUpQueueSync({ gap: null, cue: null });
                const completedIdx = sectionIndex;
                const nextIdx = advanceSection();
                const isFinalSection = nextIdx >= SECTIONS.length;
                await streamAIResponse(newHistory, { sectionComplete: true, sectionIndex: completedIdx, isFinalSection });
            }
        } else if (followUpStageRef.current === "cue") {
            currentStaticAnswer.current += `\n\n${trimmed}`;
            saveCompletedSection(SECTIONS[sectionIndex], currentStaticAnswer.current);
            setFollowUpStageSync("idle");
            setFollowUpQueueSync({ gap: null, cue: null });
            const completedIdx = sectionIndex;
            const nextIdx = advanceSection();
            const isFinalSection = nextIdx >= SECTIONS.length;
            await streamAIResponse(newHistory, { sectionComplete: true, sectionIndex: completedIdx, isFinalSection });
        }
    }, [
        inputValue, messages, followUpStage, followUpQueue,
        runExtractCues, saveCompletedSection, advanceSection,
        streamAIResponse, setFollowUpStageSync, setFollowUpQueueSync,
    ]);

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    const handleGoToPreview = () => {
        if (threadJSON) {
            sessionStorage.setItem("thread_draft", JSON.stringify(threadJSON));
            router.push("/thread-preview");
        }
    };

    const progressPct = ((currentSection + 1) / SECTIONS.length) * 100;
    const isBusy = isStreaming || isAnalyzing;
    const micDisabled = isBusy || isTranscribing || !!pendingFraming;

    return (
        <div className={`gi-root ${isDark ? "gi-dark" : "gi-light"}`}>
            <header className="gi-nav">
                <div className="gi-nav-inner">
                    <span className="gi-logo">GrowIn</span>
                    <div className="gi-nav-right">
                        {isAnalyzing && <span className="gi-analyzing-badge">analyzing…</span>}
                        {isTranscribing && <span className="gi-analyzing-badge">transcribing…</span>}
                        <span className="gi-section-pill">{SECTION_LABELS[SECTIONS[currentSection]]}</span>
                        <span className="gi-step-count">{currentSection + 1} of {SECTIONS.length}</span>
                        <button
                            className="gi-theme-toggle"
                            onClick={() => setIsDark((d) => !d)}
                            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
                        >
                            {isDark ? (
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <circle cx="12" cy="12" r="5" />
                                    <line x1="12" y1="1" x2="12" y2="3" /><line x1="12" y1="21" x2="12" y2="23" />
                                    <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" /><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                                    <line x1="1" y1="12" x2="3" y2="12" /><line x1="21" y1="12" x2="23" y2="12" />
                                    <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" /><line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
                                </svg>
                            ) : (
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                                </svg>
                            )}
                        </button>
                    </div>
                </div>
            </header>

            <div className="gi-progress-wrap">
                <div className="gi-progress-bar">
                    <div className="gi-progress-fill" style={{ width: `${progressPct}%` }} />
                </div>
                <div className="gi-pips">
                    {SECTIONS.map((s, i) => (
                        <div
                            key={s}
                            className={`gi-pip ${i < currentSection ? "gi-pip--done" : ""} ${i === currentSection ? "gi-pip--active" : ""}`}
                            title={SECTION_LABELS[s]}
                        >
                            {i < currentSection ? (
                                <svg width="8" height="8" viewBox="0 0 8 8" fill="none">
                                    <path d="M1.5 4L3.5 6L6.5 2" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                            ) : null}
                        </div>
                    ))}
                </div>
            </div>

            <main className="gi-messages">
                <div className="gi-messages-inner">
                    {messages
                        .filter((_, i) => !(interviewComplete && i === messages.length - 1))
                        .map((msg, i) => (
                            <div key={i} className={`gi-row ${msg.role === "user" ? "gi-row--user" : "gi-row--ai"}`}>
                                {msg.role === "assistant" && <div className="gi-avatar">G</div>}
                                <div className={`gi-bubble ${msg.role === "user" ? "gi-bubble--user" : "gi-bubble--ai"}`}>
                                    {msg.content}
                                    {msg.isStreaming && <span className="gi-cursor">▋</span>}
                                </div>
                            </div>
                        ))}

                    {isBusy && (messages.length === 0 || messages[messages.length - 1]?.role === "user") && (
                        <div className="gi-row gi-row--ai">
                            <div className="gi-avatar">G</div>
                            <div className="gi-bubble gi-bubble--ai gi-bubble--typing">
                                <span /><span /><span />
                            </div>
                        </div>
                    )}

                    {followUpStage !== "idle" && !isBusy && (
                        <div className="gi-followup-tag">
                            {followUpStage === "gap" ? "↳ clarifying question" : "↳ going deeper"}
                        </div>
                    )}

                    {pendingFraming && !isBusy && (
                        <div className="gi-framing">
                            <div className="gi-framing-icon">✦</div>
                            <p className="gi-framing-text">{pendingFraming}</p>
                            <button className="gi-framing-btn" onClick={() => setPendingFraming(null)}>
                                Got it, continue
                            </button>
                        </div>
                    )}

                    {interviewComplete && (
                        <div className="gi-complete">
                            <div className="gi-complete-icon">
                                <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
                                    <circle cx="14" cy="14" r="13" stroke="#0F8B7E" strokeWidth="1.5" />
                                    <path d="M8.5 14L12.5 18L19.5 10" stroke="#0F8B7E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                            </div>
                            <h2 className="gi-complete-title">Your thread is ready.</h2>
                            <p className="gi-complete-sub">
                                We captured your full journey across all 7 sections. Review and edit before publishing.
                            </p>
                            <button className="gi-btn-primary" onClick={handleGoToPreview}>
                                Preview &amp; Edit Thread →
                            </button>
                        </div>
                    )}

                    <div ref={bottomRef} />
                </div>
            </main>

            {!interviewComplete && (
                <footer className="gi-input-area">
                    <div className="gi-input-wrap">
                        {inputError && <p className="gi-input-error">{inputError}</p>}
                        {voiceError && !inputError && <p className="gi-input-error gi-voice-error">{voiceError}</p>}

                        {isListening && (
                            <div className="gi-listening-bar">
                                <div className="gi-listening-waves">
                                    <span /><span /><span /><span /><span />
                                </div>
                                <span className="gi-listening-label">
                                    Recording… {recordingDuration}s · tap mic to stop
                                </span>
                            </div>
                        )}

                        {isTranscribing && (
                            <div className="gi-cleaning-bar">
                                <span className="gi-cleaning-dot" />
                                <span className="gi-cleaning-label">Transcribing…</span>
                            </div>
                        )}

                        <div className={`gi-input-card ${isBusy || !!pendingFraming ? "gi-input-card--disabled" : ""} ${isListening ? "gi-input-card--listening" : ""}`}>
                            <textarea
                                ref={textareaRef}
                                className="gi-textarea"
                                placeholder={isListening ? "Recording… tap mic to stop" : "Share your story here… (Shift+Enter for new line)"}
                                value={inputValue}
                                onChange={(e) => {
                                    setInputValue(e.target.value);
                                    if (inputError) setInputError("");
                                }}
                                onKeyDown={handleKeyDown}
                                disabled={isBusy || !!pendingFraming || isTranscribing}
                                rows={1}
                            />

                            <button
                                className={`gi-mic ${isListening ? "gi-mic--active" : ""} ${isTranscribing ? "gi-mic--cleaning" : ""} ${micDisabled && !isListening ? "gi-mic--off" : ""}`}
                                onClick={toggleVoice}
                                disabled={micDisabled && !isListening}
                                aria-label={isListening ? "Stop recording" : "Start voice input"}
                                title={isListening ? "Stop recording" : "Speak your answer"}
                            >
                                {isTranscribing ? (
                                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="gi-spin">
                                        <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.5" strokeDasharray="20 18" />
                                    </svg>
                                ) : isListening ? (
                                    <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
                                        <rect x="2" y="2" width="10" height="10" rx="2" />
                                    </svg>
                                ) : (
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                                        <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                                        <line x1="12" y1="19" x2="12" y2="23" />
                                        <line x1="8" y1="23" x2="16" y2="23" />
                                    </svg>
                                )}
                            </button>

                            <button
                                className={`gi-send ${!inputValue.trim() || isBusy || isTranscribing ? "gi-send--off" : ""}`}
                                onClick={handleSend}
                                disabled={isBusy || !inputValue.trim() || isTranscribing}
                                aria-label="Send"
                            >
                                <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                                    <path d="M2.5 9L15.5 2.5L9 15.5L8 10L2.5 9Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
                                </svg>
                            </button>
                        </div>
                        <p className="gi-hint">
                            Minimum 10 words · Enter to send · Shift+Enter for new line · Mic to speak
                        </p>
                    </div>
                </footer>
            )}

            <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&family=DM+Serif+Display:ital@0;1&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        :root {
          --accent: #0F8B7E; --accent-light: #E8F7F4; --accent-dark: rgba(15,139,126,0.18);
          --r-sm: 8px; --r-md: 14px; --r-lg: 24px; --r-full: 9999px;
        }
        .gi-dark {
          --bg: #0B1120; --surface: #1E293B; --text: #F3F4F6; --text-muted: #9CA3AF;
          --border: #334155; --nav-bg: rgba(11,17,32,0.82); --input-bg: rgba(11,17,32,0.88);
          --shadow-bubble: 0 8px 30px rgba(0,0,0,0.25); --shadow-card: 0 12px 40px rgba(0,0,0,0.35);
          --scrollbar: #334155;
        }
        .gi-light {
          --bg: #F7F6F3; --surface: #FFFFFF; --text: #0F1720; --text-muted: #6B7280;
          --border: #E5E7EB; --nav-bg: rgba(247,246,243,0.85); --input-bg: rgba(247,246,243,0.92);
          --shadow-bubble: 0 8px 30px rgba(0,0,0,0.06); --shadow-card: 0 12px 40px rgba(0,0,0,0.09);
          --scrollbar: #D1D5DB;
        }
        .gi-root { display: flex; flex-direction: column; height: 100vh; background: var(--bg); color: var(--text); font-family: 'DM Sans', sans-serif; font-size: 15px; overflow: hidden; transition: background 0.25s ease, color 0.25s ease; }
        .gi-nav { position: sticky; top: 0; z-index: 20; background: var(--nav-bg); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); border-bottom: 1px solid var(--border); flex-shrink: 0; transition: background 0.25s ease, border-color 0.25s ease; }
        .gi-nav-inner { max-width: 760px; margin: 0 auto; padding: 14px 28px; display: flex; align-items: center; justify-content: space-between; }
        .gi-logo { font-family: 'DM Serif Display', serif; font-size: 22px; color: var(--text); letter-spacing: -0.3px; transition: color 0.25s ease; }
        .gi-nav-right { display: flex; align-items: center; gap: 12px; }
        .gi-analyzing-badge { font-size: 11px; font-weight: 500; color: var(--text-muted); letter-spacing: 0.04em; animation: gi-pulse 1.4s ease-in-out infinite; }
        @keyframes gi-pulse { 0%,100%{opacity:0.4} 50%{opacity:1} }
        .gi-section-pill { font-size: 11px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: var(--accent); background: var(--accent-dark); border: 1px solid rgba(15,139,126,0.25); padding: 4px 12px; border-radius: var(--r-full); }
        .gi-step-count { font-size: 13px; color: var(--text-muted); font-variant-numeric: tabular-nums; transition: color 0.25s ease; }
        .gi-theme-toggle { width: 34px; height: 34px; border-radius: var(--r-full); border: 1px solid var(--border); background: var(--surface); color: var(--text-muted); display: flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease, transform 0.15s ease; }
        .gi-theme-toggle:hover { color: var(--accent); border-color: var(--accent); background: var(--accent-light); box-shadow: 0 0 0 3px var(--accent-dark); transform: scale(1.08); }
        .gi-progress-wrap { position: relative; flex-shrink: 0; }
        .gi-progress-bar { height: 2px; background: var(--border); transition: background 0.25s ease; }
        .gi-progress-fill { height: 100%; background: var(--accent); transition: width 0.5s cubic-bezier(0.4,0,0.2,1); }
        .gi-pips { position: absolute; top: 50%; left: 0; right: 0; transform: translateY(-50%); display: flex; justify-content: space-evenly; padding: 0 40px; pointer-events: none; }
        .gi-pip { width: 16px; height: 16px; border-radius: 50%; background: var(--surface); border: 1.5px solid var(--border); display: flex; align-items: center; justify-content: center; transition: all 0.3s ease; }
        .gi-pip--done { background: var(--accent); border-color: var(--accent); }
        .gi-pip--active { background: var(--bg); border-color: var(--accent); border-width: 2px; box-shadow: 0 0 0 3px var(--accent-dark); }
        .gi-messages { flex: 1; overflow-y: auto; scroll-behavior: smooth; }
        .gi-messages::-webkit-scrollbar { width: 4px; }
        .gi-messages::-webkit-scrollbar-track { background: transparent; }
        .gi-messages::-webkit-scrollbar-thumb { background: var(--scrollbar); border-radius: 2px; }
        .gi-messages-inner { max-width: 760px; margin: 0 auto; padding: 32px 28px 16px; display: flex; flex-direction: column; gap: 18px; }
        .gi-row { display: flex; align-items: flex-end; gap: 12px; animation: gi-fadeup 0.22s ease forwards; }
        @keyframes gi-fadeup { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
        .gi-row--user { flex-direction: row-reverse; }
        .gi-avatar { width: 34px; height: 34px; border-radius: 50%; background: var(--accent); display: flex; align-items: center; justify-content: center; font-family: 'DM Serif Display', serif; font-size: 15px; color: white; flex-shrink: 0; }
        .gi-bubble { max-width: 65%; padding: 14px 18px; border-radius: var(--r-lg); line-height: 1.65; white-space: pre-wrap; word-break: break-word; font-size: 15px; box-shadow: var(--shadow-bubble); transition: background 0.25s ease, border-color 0.25s ease, color 0.25s ease, box-shadow 0.25s ease; }
        .gi-bubble--ai { background: var(--surface); border: 1px solid var(--border); border-bottom-left-radius: var(--r-sm); color: var(--text); }
        .gi-bubble--user { background: var(--accent-dark); border: 1px solid rgba(15,139,126,0.2); border-bottom-right-radius: var(--r-sm); color: var(--text); }
        .gi-light .gi-bubble--user { background: var(--accent-light); border-color: rgba(15,139,126,0.3); }
        .gi-cursor { display: inline-block; color: var(--accent); animation: gi-blink 0.8s steps(1) infinite; margin-left: 2px; font-size: 13px; }
        @keyframes gi-blink { 0%,100%{opacity:1} 50%{opacity:0} }
        .gi-bubble--typing { display: flex; align-items: center; gap: 5px; padding: 16px 20px; }
        .gi-bubble--typing span { display: block; width: 6px; height: 6px; border-radius: 50%; background: var(--text-muted); animation: gi-bounce 1.1s infinite ease-in-out; }
        .gi-bubble--typing span:nth-child(2) { animation-delay: 0.18s; }
        .gi-bubble--typing span:nth-child(3) { animation-delay: 0.36s; }
        @keyframes gi-bounce { 0%,80%,100% { transform: translateY(0); opacity: 0.4; } 40% { transform: translateY(-5px); opacity: 1; } }
        .gi-followup-tag { font-size: 11px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: var(--accent); opacity: 0.7; padding-left: 46px; animation: gi-fadeup 0.2s ease forwards; }
        .gi-framing { background: var(--surface); border: 1px solid rgba(15,139,126,0.25); border-radius: var(--r-lg); padding: 28px 32px; text-align: center; animation: gi-fadeup 0.3s ease forwards; box-shadow: var(--shadow-bubble); }
        .gi-framing-icon { font-size: 20px; color: var(--accent); margin-bottom: 12px; }
        .gi-framing-text { font-family: 'DM Serif Display', serif; font-size: 16px; font-style: italic; color: var(--text); line-height: 1.7; margin-bottom: 20px; }
        .gi-framing-btn { background: var(--accent-dark); border: 1px solid rgba(15,139,126,0.3); color: var(--accent); padding: 10px 24px; border-radius: var(--r-full); font-size: 13px; font-weight: 600; letter-spacing: 0.02em; cursor: pointer; font-family: 'DM Sans', sans-serif; transition: background 0.2s; }
        .gi-framing-btn:hover { background: rgba(15,139,126,0.25); }
        .gi-light .gi-framing-btn { background: var(--accent-light); }
        .gi-light .gi-framing-btn:hover { background: #d1f0ec; }
        .gi-complete { background: var(--surface); border: 1px solid rgba(15,139,126,0.25); border-radius: var(--r-lg); padding: 40px 36px; text-align: center; animation: gi-fadeup 0.4s ease forwards; box-shadow: var(--shadow-card); }
        .gi-complete-icon { margin-bottom: 16px; }
        .gi-complete-title { font-family: 'DM Serif Display', serif; font-size: 2rem; color: var(--text); margin-bottom: 10px; letter-spacing: -0.3px; }
        .gi-complete-sub { font-size: 15px; color: var(--text-muted); line-height: 1.65; margin-bottom: 28px; max-width: 380px; margin-left: auto; margin-right: auto; }
        .gi-btn-primary { background: var(--accent); color: white; border: none; padding: 13px 28px; border-radius: var(--r-full); font-size: 15px; font-weight: 600; cursor: pointer; font-family: 'DM Sans', sans-serif; transition: all 0.2s; box-shadow: 0 4px 20px rgba(15,139,126,0.3); }
        .gi-btn-primary:hover { transform: translateY(-1px); box-shadow: 0 8px 28px rgba(15,139,126,0.4); }
        .gi-input-area { border-top: 1px solid var(--border); background: var(--input-bg); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); padding: 16px 28px 20px; flex-shrink: 0; transition: background 0.25s ease, border-color 0.25s ease; }
        .gi-input-wrap { max-width: 760px; margin: 0 auto; }
        .gi-input-error { font-size: 12px; color: #F87171; margin-bottom: 8px; padding-left: 2px; animation: gi-fadeup 0.2s ease; }
        .gi-voice-error { color: #FBBF24; }
        .gi-input-card { display: flex; align-items: flex-end; gap: 10px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md); padding: 10px 12px 10px 16px; transition: border-color 0.2s, box-shadow 0.2s, background 0.25s ease; }
        .gi-input-card:focus-within { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-dark); }
        .gi-input-card--disabled { opacity: 0.5; pointer-events: none; }
        .gi-input-card--listening { border-color: var(--accent) !important; box-shadow: 0 0 0 3px var(--accent-dark) !important; animation: gi-listen-pulse 2s ease-in-out infinite; }
        @keyframes gi-listen-pulse { 0%,100%{ box-shadow: 0 0 0 3px var(--accent-dark); } 50%{ box-shadow: 0 0 0 6px rgba(15,139,126,0.08); } }
        .gi-textarea { flex: 1; background: transparent; border: none; outline: none; font-size: 15px; font-family: 'DM Sans', sans-serif; color: var(--text); resize: none; line-height: 1.55; min-height: 28px; max-height: 160px; overflow-y: auto; transition: color 0.25s ease; }
        .gi-textarea::placeholder { color: var(--text-muted); }
        .gi-mic { width: 38px; height: 38px; border-radius: var(--r-sm); background: transparent; border: 1px solid var(--border); color: var(--text-muted); cursor: pointer; display: flex; align-items: center; justify-content: center; flex-shrink: 0; transition: all 0.2s; }
        .gi-mic:hover:not(.gi-mic--off) { color: var(--accent); border-color: var(--accent); background: var(--accent-dark); }
        .gi-mic--active { background: var(--accent) !important; border-color: var(--accent) !important; color: white !important; animation: gi-mic-pulse 1.5s ease-in-out infinite; }
        @keyframes gi-mic-pulse { 0%,100%{ box-shadow: 0 0 0 0 rgba(15,139,126,0.4); } 50%{ box-shadow: 0 0 0 6px rgba(15,139,126,0); } }
        .gi-mic--cleaning { color: var(--accent) !important; border-color: var(--accent) !important; background: var(--accent-dark) !important; cursor: not-allowed; }
        .gi-mic--off { opacity: 0.3; cursor: not-allowed; }
        @keyframes gi-spin { to { transform: rotate(360deg); } }
        .gi-spin { animation: gi-spin 0.8s linear infinite; }
        .gi-send { width: 38px; height: 38px; border-radius: var(--r-sm); background: var(--accent); border: none; color: white; cursor: pointer; display: flex; align-items: center; justify-content: center; flex-shrink: 0; transition: all 0.2s; }
        .gi-send:hover:not(.gi-send--off) { background: #0a7268; transform: scale(1.05); }
        .gi-send--off { opacity: 0.3; cursor: not-allowed; }
        .gi-listening-bar { display: flex; align-items: center; gap: 10px; padding: 8px 4px; margin-bottom: 6px; animation: gi-fadeup 0.2s ease; }
        .gi-listening-waves { display: flex; align-items: center; gap: 3px; }
        .gi-listening-waves span { display: block; width: 3px; border-radius: 2px; background: var(--accent); animation: gi-wave 1s ease-in-out infinite; }
        .gi-listening-waves span:nth-child(1) { height: 8px; animation-delay: 0s; }
        .gi-listening-waves span:nth-child(2) { height: 14px; animation-delay: 0.1s; }
        .gi-listening-waves span:nth-child(3) { height: 20px; animation-delay: 0.2s; }
        .gi-listening-waves span:nth-child(4) { height: 14px; animation-delay: 0.3s; }
        .gi-listening-waves span:nth-child(5) { height: 8px; animation-delay: 0.4s; }
        @keyframes gi-wave { 0%,100%{ transform: scaleY(0.4); opacity: 0.5; } 50%{ transform: scaleY(1); opacity: 1; } }
        .gi-listening-label { font-size: 12px; font-weight: 600; letter-spacing: 0.04em; color: var(--accent); }
        .gi-cleaning-bar { display: flex; align-items: center; gap: 8px; padding: 6px 4px; margin-bottom: 6px; animation: gi-fadeup 0.2s ease; }
        .gi-cleaning-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--accent); animation: gi-pulse 1.2s ease-in-out infinite; }
        .gi-cleaning-label { font-size: 12px; font-weight: 500; color: var(--text-muted); letter-spacing: 0.02em; }
        .gi-hint { font-size: 11px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: var(--text-muted); text-align: center; margin-top: 10px; transition: color 0.25s ease; }
      `}</style>
        </div>
    );
}