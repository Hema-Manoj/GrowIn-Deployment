import { NextRequest, NextResponse } from "next/server"
import { threads } from "../../../../lib/growin-data"
import { escalateQuestion } from "../../../../lib/growin-questions-store"
import type { EscalateQuestionInput } from "../../../../lib/growin-questions"

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as EscalateQuestionInput | null

  if (!body?.threadId || !body.questionId) {
    return NextResponse.json({ error: "Invalid escalation payload" }, { status: 400 })
  }

  if (!threads.some((thread) => thread.slug === body.threadId)) {
    return NextResponse.json({ error: "Thread not found" }, { status: 404 })
  }

  const question = escalateQuestion({
    threadId: body.threadId,
    questionId: body.questionId,
  })

  if (!question) {
    return NextResponse.json({ error: "Question not found" }, { status: 404 })
  }

  return NextResponse.json(
    { question },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  )
}
