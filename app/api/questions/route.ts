import { NextRequest, NextResponse } from "next/server"
import { threads } from "../../../lib/growin-data"
import { createQuestion } from "../../../lib/growin-questions-store"
import type { AskQuestionInput } from "../../../lib/growin-questions"

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as AskQuestionInput | null

  if (!body?.threadId || !body.question?.trim()) {
    return NextResponse.json({ error: "Invalid question payload" }, { status: 400 })
  }

  if (!threads.some((thread) => thread.slug === body.threadId)) {
    return NextResponse.json({ error: "Thread not found" }, { status: 404 })
  }

  const question = createQuestion({
    threadId: body.threadId,
    question: body.question,
  })

  return NextResponse.json(
    { question },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  )
}
