import { NextRequest, NextResponse } from 'next/server'
import { callEdgeFunction } from '@/lib/supabase/edgefn'
import { createAuthorizedAdminContext } from '@/lib/supabase/server'

export const POST = async (req: NextRequest) => {
  try {
    try {
      await createAuthorizedAdminContext()
    } catch (e) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    const { thread_id, batch, limit } = await req.json()

    if (!thread_id && !batch) {
      return NextResponse.json(
        {
          success: false,
          error: 'Provide thread_id for single-thread mode, or batch:true for queue drain',
        },
        { status: 400 }
      )
    }

    const data = await callEdgeFunction('generate_thread_preview', {
      ...(thread_id
        ? { thread_id }
        : { batch: true, limit: limit ?? 10 }),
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