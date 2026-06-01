import { NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'

export async function getAuthenticatedUser(req: NextRequest) {
  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '')

  if (!token) {
    return {
      supabase: createAdminClient(),
      user: null,
      error: 'Missing bearer token',
    }
  }

  const supabase = createAdminClient()
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser(token)

  if (error || !user) {
    return {
      supabase,
      user: null,
      error: error?.message ?? 'Invalid bearer token',
    }
  }

  return { supabase, user, error: null }
}

export function userDisplayName(user: { email?: string; user_metadata?: Record<string, unknown> }) {
  const metadataName =
    typeof user.user_metadata?.name === 'string'
      ? user.user_metadata.name
      : typeof user.user_metadata?.full_name === 'string'
        ? user.user_metadata.full_name
        : null

  return metadataName ?? user.email ?? 'GrowIn User'
}
