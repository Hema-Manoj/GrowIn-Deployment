import { NextRequest } from 'next/server'
import { getAuthenticatedUser, userDisplayName } from '@/lib/api/auth'
import { jsonError } from '@/lib/api/responses'
import { callEdgeFunction } from '@/lib/supabase/edgefn'

type RoleInput = {
  title: string
  company: string
  company_type?: string | null
  domain?: string | null
  location?: string | null
  employment_type?: string
  status?: string
  start_date: string
  end_date?: string | null
  description?: string | null
  target_next_role?: string | null
  skillset_ids?: string[]
}

type OnboardingBody = {
  name?: string
  role?: 'learner' | 'pioneer'
  college?: string | null
  college_tier?: 'tier1' | 'tier2' | 'tier3' | null
  city?: string | null
  domain?: string | null
  target_role?: string | null
  skillset_ids?: string[]
  roles?: RoleInput[]
  embed?: boolean
}

export async function POST(req: NextRequest) {
  const { supabase, user, error } = await getAuthenticatedUser(req)
  if (error || !user) return jsonError(error ?? 'Unauthorized', 401)

  const body = (await req.json().catch(() => null)) as OnboardingBody | null
  if (!body) return jsonError('Invalid JSON body')

  const name = body.name?.trim() || userDisplayName(user)

  const { error: userErr } = await supabase.from('users').upsert({
    id: user.id,
    name,
    role: body.role ?? 'learner',
    college: body.college ?? null,
    college_tier: body.college_tier ?? null,
    city: body.city ?? null,
    domain: body.domain ?? null,
    target_role: body.target_role ?? null,
    // Always default to true; no longer user-configurable during onboarding
    recruiter_visible: true,
  })

  if (userErr) return jsonError(`User upsert failed: ${userErr.message}`, 500)

  if (Array.isArray(body.skillset_ids)) {
    const { error: deleteErr } = await supabase
      .from('user_skillsets')
      .delete()
      .eq('user_id', user.id)
    if (deleteErr) return jsonError(`User skillset reset failed: ${deleteErr.message}`, 500)

    if (body.skillset_ids.length > 0) {
      const { error: skillErr } = await supabase.from('user_skillsets').insert(
        body.skillset_ids.map((skillset_id) => ({
          user_id: user.id,
          skillset_id,
          source: 'self_declared',
        }))
      )
      if (skillErr) return jsonError(`User skillset insert failed: ${skillErr.message}`, 500)
    }
  }

  if (Array.isArray(body.roles)) {
    const { error: deleteRoleErr } = await supabase.from('roles').delete().eq('user_id', user.id)
    if (deleteRoleErr) return jsonError(`Role reset failed: ${deleteRoleErr.message}`, 500)

    for (const role of body.roles) {
      if (!role.title?.trim() || !role.company?.trim() || !role.start_date) {
        return jsonError('Each role requires title, company, and start_date')
      }

      const { data: insertedRole, error: roleErr } = await supabase
        .from('roles')
        .insert({
          user_id: user.id,
          title: role.title,
          company: role.company,
          company_type: role.company_type ?? null,
          domain: role.domain ?? null,
          location: role.location ?? null,
          employment_type: role.employment_type ?? 'full_time',
          status: role.status ?? 'past',
          start_date: role.start_date,
          end_date: role.end_date ?? null,
          description: role.description ?? null,
          target_next_role: role.target_next_role ?? null,
        })
        .select('id')
        .single()

      if (roleErr) return jsonError(`Role insert failed: ${roleErr.message}`, 500)

      if (insertedRole && role.skillset_ids?.length) {
        const { error: roleSkillErr } = await supabase.from('role_skillsets').insert(
          role.skillset_ids.map((skillset_id) => ({
            role_id: insertedRole.id,
            skillset_id,
            source: 'self_declared',
          }))
        )
        if (roleSkillErr) {
          return jsonError(`Role skillset insert failed: ${roleSkillErr.message}`, 500)
        }
      }
    }
  }

  let embedding: unknown = null
  let embedding_error: string | null = null
  if (body.embed !== false) {
    try {
      embedding = await callEdgeFunction('embed_user_context', { user_id: user.id, force: true })
    } catch (err) {
      embedding_error = err instanceof Error ? err.message : 'User embedding failed'
    }
  }

  return Response.json({ success: true, user_id: user.id, embedding, embedding_error })
}