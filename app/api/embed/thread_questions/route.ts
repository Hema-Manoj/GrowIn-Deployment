import { NextRequest, NextResponse } from 'next/server'
import { callEdgeFunction } from '@/lib/supabase/edgefn'
import { createAuthorizedAdminContext } from '@/lib/supabase/server'

export const POST = async (req: NextRequest) => {
  try {
    try {
      await createAuthorizedAdminContext()
    } catch {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    const { question_id, thread_id, batch, limit } = await req.json()

    if (!question_id && !thread_id && !batch) {
      return NextResponse.json(
        {
          success: false,
          error: 'Provide question_id, thread_id, or batch:true',
        },
        { status: 400 }
      )
    }

    const data = await callEdgeFunction('embed_thread_questions', {
      question_id,
      thread_id,
      batch,
      limit,
    })

    return NextResponse.json(data)

  } catch (err: unknown) {
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : 'Internal server error',
      },
      { status: 500 }
    )
  }
}
