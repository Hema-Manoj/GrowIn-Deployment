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

    const { thread_id, section_id, batch, limit } = await req.json()

    if (!thread_id && !section_id && !batch) {
      return NextResponse.json(
        { success: false, error: 'Provide thread_id, section_id, or batch:true' },
        { status: 400 }
      )
    }

    const data = await callEdgeFunction('embed_thread_sections', {
      thread_id,
      section_id,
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
