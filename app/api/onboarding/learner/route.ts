import { NextRequest, NextResponse } from 'next/server';
import { callEdgeFunction } from '@/lib/supabase/edgefn';
import { createClient, createAdminClient } from '@/lib/supabase/server';

const VALID_EMPLOYMENT_TYPES = ['full_time', 'part_time', 'internship', 'contract', 'freelance', 'apprenticeship'];
const VALID_COLLEGE_TIERS = ['tier1', 'tier2', 'tier3'];

export async function POST(req: NextRequest) {
  try {
    // ── 1. Auth check via SSR client ─────────────────────────────────────────
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized. Please log in and try again.' }, { status: 401 });
    }

    const userId = user.id;

    // ── 2. Parse request body ────────────────────────────────────────────────
    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    }

    const {
      // users table fields
      name,
      college,
      college_tier,
      city,
      domain,
      target_role,
      // roles table fields
      desired_title,
      company_type,
      employment_type,
      work_location,
      career_description,
      target_next_role,
      // user_skillsets fields
      skills,
    } = body as Record<string, unknown>;

    // ── 3. Server-side validation ────────────────────────────────────────────
    if (!name || typeof name !== 'string' || !name.trim()) {
      return NextResponse.json({ error: 'Full name is required.' }, { status: 400 });
    }
    if (!desired_title || typeof desired_title !== 'string' || !desired_title.trim()) {
      return NextResponse.json({ error: 'Desired role title is required.' }, { status: 400 });
    }
    if (employment_type && !VALID_EMPLOYMENT_TYPES.includes(employment_type as string)) {
      return NextResponse.json({ error: 'Invalid employment type.' }, { status: 400 });
    }
    if (college_tier && !VALID_COLLEGE_TIERS.includes(college_tier as string)) {
      return NextResponse.json({ error: 'Invalid college tier.' }, { status: 400 });
    }

    // ── 4. Admin client — bypasses RLS (needed for users INSERT: no RLS insert policy) ──
    const admin = createAdminClient();

    // ── 4a. Upsert users ─────────────────────────────────────────────────────
    const { error: userError } = await admin
      .from('users')
      .upsert(
        {
          id: userId,
          name: (name as string).trim(),
          role: 'learner',
          college: (college as string)?.trim() || null,
          college_tier: (college_tier as string) || null,
          city: (city as string)?.trim() || null,
          // Always set recruiter_visible to true for new/re-onboarding profiles;
          // the field is no longer user-configurable during onboarding.
          recruiter_visible: true,
        },
        { onConflict: 'id' }
      );

    if (userError) {
      console.error('[onboarding/learner] users upsert error:', userError);
      return NextResponse.json(
        { error: `Failed to save profile: ${userError.message}` },
        { status: 500 }
      );
    }

    // ── 4a-2. Upsert learner_profiles ────────────────────────────────────────
    const { error: learnerProfileError } = await admin
      .from('learner_profiles')
      .upsert(
        {
          user_id: userId,
          domain: (domain as string)?.trim() || null,
          target_role: (target_role as string)?.trim() || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );

    if (learnerProfileError) {
      console.error('[onboarding/learner] learner_profiles upsert error:', learnerProfileError);
      return NextResponse.json(
        { error: `Failed to save learner profile fields: ${learnerProfileError.message}` },
        { status: 500 }
      );
    }

    // ── 4b. Upsert roles (learner: company = "(Aspiring)", status = "current") ──
    // Strategy: find existing current role → UPDATE in place.
    // If none exists → INSERT fresh. Never delete.
    const { data: existingCurrentRole, error: roleFetchError } = await admin
      .from('roles')
      .select('id')
      .eq('user_id', userId)
      .eq('company', '(Aspiring)')
      .eq('status', 'current')
      .maybeSingle();

    if (roleFetchError) {
      console.error('[onboarding/learner] roles fetch error:', roleFetchError);
      return NextResponse.json(
        { error: `Failed to check existing role: ${roleFetchError.message}` },
        { status: 500 }
      );
    }

    const roleFields = {
      title: (desired_title as string).trim(),
      company: '(Aspiring)',
      company_type: (company_type as string)?.trim() || null,
      domain: (domain as string)?.trim() || null,
      location: (work_location as string)?.trim() || null,
      employment_type: (employment_type as string) || 'full_time',
      description: (career_description as string)?.trim() || null,
      target_next_role: (target_next_role as string)?.trim() || null,
      // status stays 'current', end_date stays null for learner
    };

    if (existingCurrentRole) {
      // UPDATE existing current role in place (preserves id, start_date, history)
      const { error: roleUpdateError } = await admin
        .from('roles')
        .update(roleFields)
        .eq('id', existingCurrentRole.id);

      if (roleUpdateError) {
        console.error('[onboarding/learner] roles update error:', roleUpdateError);
        return NextResponse.json(
          { error: `Failed to update role: ${roleUpdateError.message}` },
          { status: 500 }
        );
      }
    } else {
      // INSERT a fresh current role
      const { error: roleInsertError } = await admin
        .from('roles')
        .insert({
          user_id: userId,
          ...roleFields,
          status: 'current',
          start_date: new Date().toISOString().split('T')[0], // today
          end_date: null,
        });

      if (roleInsertError) {
        console.error('[onboarding/learner] roles insert error:', roleInsertError);
        return NextResponse.json(
          { error: `Failed to save role: ${roleInsertError.message}` },
          { status: 500 }
        );
      }
    }

    // ── 4c. Replace user_skillsets ────────────────────────────────────────────
    // Delete existing → bulk insert fresh. Scoped only to learner persona to prevent overwriting pioneer skills.
    if (Array.isArray(skills) && skills.length > 0) {
      const validSkills = (skills as Array<{ skillset_id: string; proficiency: string }>).filter(
        (s) => s.skillset_id && typeof s.skillset_id === 'string' && s.proficiency
      );

      if (validSkills.length > 0) {
        const { error: deleteError } = await admin
          .from('user_skillsets')
          .delete()
          .eq('user_id', userId)
          .eq('persona', 'learner');

        if (deleteError) {
          console.error('[onboarding/learner] skillsets delete error:', deleteError);
          return NextResponse.json(
            { error: `Failed to clear existing skills: ${deleteError.message}` },
            { status: 500 }
          );
        }

        const { error: insertError } = await admin
          .from('user_skillsets')
          .insert(
            validSkills.map((s) => ({
              user_id: userId,
              skillset_id: s.skillset_id,
              proficiency: s.proficiency,
              source: 'self_declared',
              persona: 'learner',
            }))
          );

        if (insertError) {
          console.error('[onboarding/learner] skillsets insert error:', insertError);
          return NextResponse.json(
            { error: `Failed to save skills: ${insertError.message}` },
            { status: 500 }
          );
        }
      }
    }

    // ── 4d. Fire embedding pipeline (non-blocking, best-effort) ─────────────
    try {
      await callEdgeFunction('embed_user_context', { user_id: userId, force: true }, 'learner onboarding embed');
    } catch (e) {
      console.warn('[onboarding/learner] embed trigger failed (non-critical):', e);
    }

    const response = NextResponse.json({ success: true });
    response.cookies.set("growin_active_persona", "learner", {
      path: "/",
      httpOnly: false,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });
    return response;
  } catch (err) {
    console.error('[onboarding/learner] unexpected error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'An unexpected error occurred. Please try again.' },
      { status: 500 }
    );
  }
}