import type { ThreadQuestion, QuestionStatus } from "./growin-questions"

function mapApiQuestion(q: any): ThreadQuestion {
  const asker = q.askers?.[0] || { name: "Learner", avatar_url: null }
  return {
    id: q.id,
    threadId: q.thread_id,
    question: q.question,
    aiAnswer: q.ai_answer || "Generating an answer...",
    pioneerAnswer: q.pioneer_answer || "Awaiting the pioneer's reply.",
    confidence: 0,
    status: q.status as QuestionStatus,
    createdAt: q.created_at || new Date().toISOString(),
    updatedAt: q.updated_at || new Date().toISOString(),
    escalatedAt: q.status === "escalated" ? q.updated_at : null,
    pioneer: {
      name: "Verified Pioneer",
      role: "Industry Expert",
      avatar: "VP",
      responseTime: "24 hours",
    },
    is_own: q.is_own,
    asker: {
      id: asker.id || q.asker_id,
      name: asker.name || "Learner",
      avatar_url: asker.avatar_url,
    },
    pioneerAnsweredAt: q.pioneer_answered_at || null,
  }
}

export async function fetchThreadQuestions(threadId: string): Promise<{ questions: ThreadQuestion[] }> {
  try {
    const response = await fetch(`/api/threads/${threadId}/questions`, {
      cache: "no-store",
    })

    if (!response.ok) {
      throw new Error(`Unable to load questions: status ${response.status}`)
    }

    const data = await response.json()
    const rawQuestions = data.questions || []
    return {
      questions: rawQuestions.map(mapApiQuestion),
    }
  } catch (err) {
    console.error("[fetchThreadQuestions]", err)
    return { questions: [] }
  }
}

export async function askQuestion(input: { threadId: string; question: string }): Promise<{ question: ThreadQuestion }> {
  const response = await fetch(`/api/threads/${input.threadId}/questions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ question: input.question }),
  })

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null
    throw new Error(payload?.error ?? "Unable to submit your question. Please try again.")
  }

  const newQ = await response.json()
  return {
    question: mapApiQuestion(newQ),
  }
}

export async function escalateQuestion(input: { threadId: string; questionId: string }): Promise<{ question: ThreadQuestion }> {
  const response = await fetch(`/api/threads/${input.threadId}/questions/${input.questionId}/rating`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ rating: "unhelpful" }),
  })

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null
    throw new Error(payload?.error ?? "Unable to rate this answer. Please try again.")
  }

  const updatedQ = await response.json()
  return {
    question: mapApiQuestion(updatedQ),
  }
}

export async function answerQuestion(input: { threadId: string; questionId: string; answer: string }): Promise<{ question: ThreadQuestion }> {
  const response = await fetch(`/api/threads/${input.threadId}/questions/${input.questionId}/answer`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ answer: input.answer }),
  })

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null
    throw new Error(payload?.error ?? "Unable to submit your answer. Please try again.")
  }

  const updatedQ = await response.json()
  return {
    question: mapApiQuestion(updatedQ),
  }
}

export async function closeQuestion(input: { threadId: string; questionId: string }): Promise<{ question: ThreadQuestion }> {
  const response = await fetch(`/api/threads/${input.threadId}/questions/${input.questionId}/close`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
  })

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null
    throw new Error(payload?.error ?? "Unable to close this question. Please try again.")
  }

  const updatedQ = await response.json()
  return {
    question: mapApiQuestion(updatedQ),
  }
}
