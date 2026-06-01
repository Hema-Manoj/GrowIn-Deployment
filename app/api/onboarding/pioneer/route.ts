/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse } from 'next/server';
import { callEdgeFunction } from '@/lib/supabase/edgefn';
import { createClient, createAdminClient } from '@/lib/supabase/server';

const VALID_EMPLOYMENT_TYPES = ['full_time', 'part_time', 'internship', 'contract', 'freelance', 'apprenticeship'];
const VALID_COLLEGE_TIERS = ['tier1', 'tier2', 'tier3'];
const VALID_ROLE_STATUSES = ['current', 'past'];

interface NormalizedRole {
  title: string;
  company: string;
  company_type: string | null;
  domain: string | null;
  location: string | null;
  employment_type: 'full_time' | 'part_time' | 'internship' | 'contract' | 'freelance' | 'apprenticeship';
  status: 'current' | 'past';
  start_date: string;
  end_date: string | null;
  description: string | null;
  target_next_role: string | null;
}

function normalizeRole(roleObj: any, defaultStatus: 'current' | 'past' = 'current'): NormalizedRole | null {
  if (!roleObj || typeof roleObj !== 'object') {
    console.error('[onboarding/pioneer] Rejected null/undefined or non-object role:', roleObj);
    return null;
  }

  // Extract keys defensively supporting alternative field names for backward compatibility
  let title = (roleObj.job_title || roleObj.title || '').trim();
  let company = (roleObj.company || '').trim();
  const start_date = roleObj.start_date || '';

  // Crucial fields validation
  if (!title || !company || !start_date) {
    console.error('[onboarding/pioneer] Malformed role missing required fields. Payload:', JSON.stringify(roleObj));
    return null;
  }

  // Remove any accidental "(Aspiring)" suffix from pioneer role titles
  title = title.replace(/\s*\(Aspiring\)/gi, "").trim();

  // Ensure strict separation. Pioneer company cannot be "(Aspiring)".
  if (company.toLowerCase() === '(aspiring)' || company.toLowerCase() === 'aspiring') {
    company = 'Independent'; // Pioneer fallback for aspiring company contamination
  }

  // Determine status — STRICT: only accept explicit 'current' or 'past'
  const rawStatus = String(roleObj.status || roleObj.role_status || roleObj.role_type || '').trim().toLowerCase();
  let status: 'current' | 'past';
  if (rawStatus === 'current') {
    status = 'current';
  } else if (rawStatus === 'past') {
    status = 'past';
  } else {
    // If no explicit status provided, use the defaultStatus parameter
    status = defaultStatus;
  }

  // Determine employment type
  let employment_type = String(roleObj.employment_type || '').trim().toLowerCase();
  if (!VALID_EMPLOYMENT_TYPES.includes(employment_type)) {
    employment_type = 'full_time';
  }

  // Determine end_date — ENFORCE constraint alignment:
  //   current role => end_date MUST be null
  //   past role    => end_date MUST be non-null AND end_date > start_date
  let end_date: string | null = roleObj.end_date || null;

  if (status === 'current') {
    // HARD RULE: current roles never have an end_date
    end_date = null;
  } else {
    // status === 'past': MUST have a valid end_date > start_date
    if (!end_date) {
      const start = new Date(start_date);
      if (!isNaN(start.getTime())) {
        const nextDay = new Date(start);
        nextDay.setDate(nextDay.getDate() + 1);
        end_date = nextDay.toISOString().split('T')[0];
      } else {
        // Absolute fallback — tomorrow
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        end_date = tomorrow.toISOString().split('T')[0];
      }
    } else {
      // Validate that end_date > start_date
      const start = new Date(start_date);
      const end = new Date(end_date);
      if (!isNaN(start.getTime()) && !isNaN(end.getTime()) && end <= start) {
        const nextDay = new Date(start);
        nextDay.setDate(nextDay.getDate() + 1);
        end_date = nextDay.toISOString().split('T')[0];
      }
    }
  }

  console.log('[onboarding/pioneer] normalizeRole result:', JSON.stringify({ title, company, status, start_date, end_date }));

  return {
    title,
    company,
    company_type: (roleObj.company_type || '').trim() || null,
    domain: (roleObj.domain || '').trim() || null,
    location: (roleObj.work_location || roleObj.location || '').trim() || null,
    employment_type: employment_type as any,
    status,
    start_date,
    end_date,
    description: (roleObj.role_description || roleObj.description || '').trim() || null,
    target_next_role: (roleObj.target_next_role || '').trim() || null,
  };
}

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
      // roles table fields
      job_title,
      company,
      company_type,
      employment_type,
      role_status,
      start_date,
      end_date,
      work_location,
      role_description,
      target_next_role,
      // user_skillsets fields
      skills,
      past_roles,
    } = body as Record<string, unknown>;

    // ── 3. Server-side validation & normalization ────────────────────────────
    if (!name || typeof name !== 'string' || !name.trim()) {
      return NextResponse.json({ error: 'Full name is required.' }, { status: 400 });
    }
    if (college_tier && !VALID_COLLEGE_TIERS.includes(college_tier as string)) {
      return NextResponse.json({ error: 'Invalid college tier.' }, { status: 400 });
    }

    // Call defensive validation and normalization for the primary/current role
    const normalizedPrimary = normalizeRole({
      job_title,
      company,
      company_type,
      domain,
      work_location,
      employment_type,
      role_status: role_status || body.role_type || body.status || 'current',
      start_date,
      end_date,
      role_description,
      target_next_role,
    }, 'current');

    if (!normalizedPrimary) {
      console.error('[onboarding/pioneer] Invalid primary/current role payload:', JSON.stringify(body));
      return NextResponse.json({ error: 'Invalid current role fields. Job title, Company and Start date are required.' }, { status: 400 });
    }

    const finalStatus = normalizedPrimary.status;
    const finalEndDate = normalizedPrimary.end_date;

    // ── 4. Admin client — bypasses RLS ───────────────────────────────────────
    const admin = createAdminClient();

    // ── 4a. Upsert users ─────────────────────────────────────────────────────
    // For pioneers: users.target_role = their current job title (for context embedding)
    const { error: userError } = await admin
      .from('users')
      .upsert(
        {
          id: userId,
          name: (name as string).trim(),
          role: 'pioneer',
          college: (college as string)?.trim() || null,
          college_tier: (college_tier as string) || null,
          city: (city as string)?.trim() || null,
          target_role: normalizedPrimary.title, // pioneer's current title → context embedding
          // Always set recruiter_visible to true for new/re-onboarding profiles;
          // the field is no longer user-configurable during onboarding.
          recruiter_visible: true,
        },
        { onConflict: 'id' }
      );

    if (userError) {
      console.error('[onboarding/pioneer] users upsert error:', userError);
      return NextResponse.json(
        { error: `Failed to save profile: ${userError.message}` },
        { status: 500 }
      );
    }

    // ── 4a-2. Upsert pioneer_profiles ────────────────────────────────────────
    const { error: pioneerProfileError } = await admin
      .from('pioneer_profiles')
      .upsert(
        {
          user_id: userId,
          domain: (domain as string)?.trim() || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );

    if (pioneerProfileError) {
      console.error('[onboarding/pioneer] pioneer_profiles upsert error:', pioneerProfileError);
      return NextResponse.json(
        { error: `Failed to save pioneer profile fields: ${pioneerProfileError.message}` },
        { status: 500 }
      );
    }

    // ── 4b. Upsert roles for pioneer ──────────────────────────────────────────
    // Strategy:
    //   1. If user has a current pioneer role → UPDATE it in place
    //   2. Else → INSERT fresh (NEVER overwrite past roles — that destroys history)
    const roleFields = {
      title: normalizedPrimary.title,
      company: normalizedPrimary.company,
      company_type: normalizedPrimary.company_type,
      domain: normalizedPrimary.domain,
      location: normalizedPrimary.location,
      employment_type: normalizedPrimary.employment_type,
      status: normalizedPrimary.status,
      start_date: normalizedPrimary.start_date,
      end_date: normalizedPrimary.end_date,
      description: normalizedPrimary.description,
      target_next_role: normalizedPrimary.target_next_role,
    };

    console.log("FINAL ROLE PAYLOAD (before DB operation)", JSON.stringify(roleFields));

    // Double-check: if status is 'current', end_date MUST be null
    if (roleFields.status === 'current' && roleFields.end_date !== null) {
      console.error('[onboarding/pioneer] CRITICAL: current role has non-null end_date, forcing null');
      roleFields.end_date = null;
    }
    // Double-check: if status is 'past', end_date MUST be non-null and > start_date
    if (roleFields.status === 'past' && !roleFields.end_date) {
      const s = new Date(roleFields.start_date);
      const nextDay = new Date(s);
      nextDay.setDate(nextDay.getDate() + 1);
      roleFields.end_date = nextDay.toISOString().split('T')[0];
      console.warn('[onboarding/pioneer] past role missing end_date, auto-set to:', roleFields.end_date);
    }

    // Check for existing current pioneer role (ignoring any learner aspirations)
    const { data: existingCurrentRole, error: currentRoleFetchError } = await admin
      .from('roles')
      .select('id')
      .eq('user_id', userId)
      .neq('company', '(Aspiring)')
      .eq('status', 'current')
      .maybeSingle();

    if (currentRoleFetchError) {
      console.error('[onboarding/pioneer] current role fetch error:', currentRoleFetchError);
      return NextResponse.json(
        { error: `Failed to check existing role: ${currentRoleFetchError.message}` },
        { status: 500 }
      );
    }

    let currentRoleId: string | null = null;

    if (existingCurrentRole) {
      currentRoleId = existingCurrentRole.id;
      // UPDATE existing current role in place (respects unique index)
      console.log('[onboarding/pioneer] Updating existing current role:', existingCurrentRole.id);
      const { error: updateError } = await admin
        .from('roles')
        .update(roleFields)
        .eq('id', existingCurrentRole.id);

      if (updateError) {
        console.error('[onboarding/pioneer] roles update error:', updateError);
        return NextResponse.json(
          { error: `Failed to update role: ${updateError.message}` },
          { status: 500 }
        );
      }
    } else {
      // No current pioneer role exists — always INSERT fresh
      // Do NOT overwrite past roles — that would destroy work history
      console.log('[onboarding/pioneer] No current pioneer role found, inserting fresh');
      const { data: insertedRole, error: insertError } = await admin
        .from('roles')
        .insert({ user_id: userId, ...roleFields })
        .select('id')
        .maybeSingle();

      if (insertedRole) {
        currentRoleId = insertedRole.id;
      }

      if (insertError) {
        console.error('[onboarding/pioneer] roles insert error:', insertError);
        return NextResponse.json(
          { error: `Failed to save role: ${insertError.message}` },
          { status: 500 }
        );
      }
    }

    // ── 4b-2. Handle Past Roles ──────────────────────────────────────────────
    if (Array.isArray(past_roles)) {
      // Delete existing past roles (excluding learner aspiring roles and the current role we just set/updated)
      const deleteQuery = admin
        .from('roles')
        .delete()
        .eq('user_id', userId)
        .eq('status', 'past')
        .neq('company', '(Aspiring)');
      
      if (currentRoleId) {
        deleteQuery.neq('id', currentRoleId);
      }

      const { error: deletePastError } = await deleteQuery;
      if (deletePastError) {
        console.error('[onboarding/pioneer] delete past roles error:', deletePastError);
        return NextResponse.json(
          { error: `Failed to update past roles: ${deletePastError.message}` },
          { status: 500 }
        );
      }

      // Validate and insert the new past roles (up to 5)
      const validPastRoles: NormalizedRole[] = [];
      for (const r of past_roles.slice(0, 5)) {
        const normalized = normalizeRole(r, 'past');
        if (normalized) {
          // Force status to 'past' to satisfy the constraint and ensure valid end_date
          normalized.status = 'past';
          if (!normalized.end_date) {
            // Force valid end_date if missing (e.g. start_date + 1 day)
            const start = new Date(normalized.start_date);
            if (!isNaN(start.getTime())) {
              const nextDay = new Date(start);
              nextDay.setDate(nextDay.getDate() + 1);
              normalized.end_date = nextDay.toISOString().split('T')[0];
            } else {
              normalized.end_date = new Date().toISOString().split('T')[0];
            }
          }
          validPastRoles.push(normalized);
        } else {
          // Log exact malformed object
          console.error('[onboarding/pioneer] Rejected malformed past role:', JSON.stringify(r));
        }
      }

      if (validPastRoles.length > 0) {
        const insertPayloads = validPastRoles.map((r) => ({
          user_id: userId,
          title: r.title,
          company: r.company,
          company_type: r.company_type,
          domain: r.domain || (domain as string)?.trim() || null,
          location: r.location,
          employment_type: r.employment_type,
          status: 'past' as const,
          start_date: r.start_date,
          end_date: r.end_date,
          description: r.description,
          target_next_role: r.target_next_role,
        }));

        console.log("FINAL ROLE PAYLOAD", insertPayloads);

        const { error: insertPastError } = await admin
          .from('roles')
          .insert(insertPayloads);

        if (insertPastError) {
          console.error('[onboarding/pioneer] insert past roles error:', insertPastError);
          return NextResponse.json(
            { error: `Failed to save past roles: ${insertPastError.message}` },
            { status: 500 }
          );
        }
      }
    }

    // ── 4c. Replace user_skillsets ────────────────────────────────────────────
    // Scoped strictly to pioneer persona to prevent wiping learner skills
    if (Array.isArray(skills) && skills.length > 0) {
      const validSkills = (skills as Array<{ skillset_id: string; proficiency: string }>).filter(
        (s) => s.skillset_id && typeof s.skillset_id === 'string' && s.proficiency
      );

      if (validSkills.length > 0) {
        const { error: deleteError } = await admin
          .from('user_skillsets')
          .delete()
          .eq('user_id', userId)
          .eq('persona', 'pioneer');

        if (deleteError) {
          console.error('[onboarding/pioneer] skillsets delete error:', deleteError);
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
              persona: 'pioneer',
            }))
          );

        if (insertError) {
          console.error('[onboarding/pioneer] skillsets insert error:', insertError);
          return NextResponse.json(
            { error: `Failed to save skills: ${insertError.message}` },
            { status: 500 }
          );
        }
      }
    }

    // ── 4d. Fire embedding pipeline (non-blocking, best-effort) ─────────────
    try {
      void callEdgeFunction('embed_user_context', { user_id: userId, force: true }, 'pioneer onboarding embed');
    } catch (e) {
      console.warn('[onboarding/pioneer] embed trigger failed (non-critical):', e);
    }

    const response = NextResponse.json({ success: true });
    response.cookies.set("growin_active_persona", "pioneer", {
      path: "/",
      httpOnly: false,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });
    return response;
  } catch (err) {
    console.error('[onboarding/pioneer] unexpected error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'An unexpected error occurred. Please try again.' },
      { status: 500 }
    );
  }
}