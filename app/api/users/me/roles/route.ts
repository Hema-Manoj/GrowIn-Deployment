import { NextRequest } from "next/server";
import { createAuthorizedAdminContext } from "@/lib/supabase/server";
import { SupabaseClient } from "@supabase/supabase-js";
import { EmploymentType, UserRole } from "@/lib/profile";
import { SkillsetSource } from "@/lib/profile";
const VALID_EMPLOYMENT_TYPES: EmploymentType[] = [
  "full_time", "part_time", "internship", "contract", "freelance", "apprenticeship",
];

function validateRoleBody(body: Record<string, unknown>) {
  const errors: string[] = [];

  if (!body.title)      errors.push("title is required");
  if (!body.company)    errors.push("company is required");
  if (!body.start_date) errors.push("start_date is required");
  if (!body.status)     errors.push("status is required");

  if (body.status && !["current", "past"].includes(body.status as string)) {
    errors.push("status must be current or past");
  }

  if (body.employment_type && !VALID_EMPLOYMENT_TYPES.includes(body.employment_type as EmploymentType)) {
    errors.push(`employment_type must be one of: ${VALID_EMPLOYMENT_TYPES.join(", ")}`);
  }

  if (body.status === "current" && body.end_date) {
    errors.push("current role cannot have an end_date");
  }

  if (body.status === "past" && !body.end_date) {
    errors.push("past role must have an end_date");
  }

  return errors;
}

async function buildRoleResponse(
  supabase: SupabaseClient,
  roleId: string
): Promise<UserRole> {
  const { data, error } = await supabase
    .from("roles")
    .select(`
      id, title, company, company_type, domain, location,
      employment_type, status, start_date, end_date,
      description, target_next_role, gap_cache_id,
      created_at, updated_at,
      role_skillsets (
        id, skillset_id, source, proficiency,
        skillsets ( name )
      )
    `)
    .eq("id", roleId)
    .single();

  if (error) throw new Error(error.message);

  return {
    id:               data.id,
    title:            data.title,
    company:          data.company,
    company_type:     data.company_type,
    domain:           data.domain,
    location:         data.location,
    employment_type:  data.employment_type,
    status:           data.status,
    start_date:       data.start_date,
    end_date:         data.end_date,
    description:      data.description,
    target_next_role: data.target_next_role,
    gap_cache_id:     data.gap_cache_id,
    created_at:       data.created_at,
    updated_at:       data.updated_at,
    skills: (data.role_skillsets ?? []).map((rs) => {
  const skills = Array.isArray(rs.skillsets) ? rs.skillsets : [];
  return {
    id: rs.id,
    skillset_id: rs.skillset_id,
    name: skills.map((s) => s.name).join(", "),
    source: rs.source as SkillsetSource,
    proficiency: rs.proficiency,
  };
}),
  };
}

// GET /api/users/me/roles
export async function GET() {
  try {
    const { user, admin: supabase } = await createAuthorizedAdminContext();
    const { data, error } = await supabase
      .from("roles")
      .select(`
        id, title, company, company_type, domain, location,
        employment_type, status, start_date, end_date,
        description, target_next_role, gap_cache_id,
        created_at, updated_at,
        role_skillsets (
          id, skillset_id, source, proficiency,
          skillsets ( name )
        )
      `)
      .eq("user_id", user.id)
      .order("start_date", { ascending: false });

    if (error) throw new Error(error.message);

    const roles: UserRole[] = (data ?? []).map((r) => ({
      id:               r.id,
      title:            r.title,
      company:          r.company,
      company_type:     r.company_type,
      domain:           r.domain,
      location:         r.location,
      employment_type:  r.employment_type,
      status:           r.status,
      start_date:       r.start_date,
      end_date:         r.end_date,
      description:      r.description,
      target_next_role: r.target_next_role,
      gap_cache_id:     r.gap_cache_id,
      created_at:       r.created_at,
      updated_at:       r.updated_at,
      skills: (r.role_skillsets ?? []).map((rs) => {
  const skills = Array.isArray(rs.skillsets) ? rs.skillsets : [];
  return {
    id: rs.id,
    skillset_id: rs.skillset_id,
    name: skills.map((s) => s.name).join(", "),
    source: rs.source as SkillsetSource,
    proficiency: rs.proficiency,
  };
}),
    }));

    return Response.json({ roles, total: roles.length });
  } catch (err) {
    console.error("[GET /api/users/me/roles]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}

// POST /api/users/me/roles
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // Support backward-compatible fields and normalize status/type
    body.status = body.status || body.role_status || body.role_type;

    // Stripping (Aspiring) from title
    if (body.title) {
      body.title = String(body.title).replace(/\s*\(Aspiring\)/gi, "").trim();
    }
    // Prevent aspiring company contamination
    if (body.company) {
      const companyStr = String(body.company).trim();
      if (companyStr.toLowerCase() === '(aspiring)' || companyStr.toLowerCase() === 'aspiring') {
        body.company = 'Independent';
      } else {
        body.company = companyStr;
      }
    }

    // Support alternative employment type mapping
    if (body.employment_type) {
      body.employment_type = String(body.employment_type).trim().toLowerCase();
      if (!VALID_EMPLOYMENT_TYPES.includes(body.employment_type as any)) {
        body.employment_type = "full_time";
      }
    }

    // Defensive date normalization for the incoming role to avoid roles_check violation
    const rawStatus = String(body.status || '').trim().toLowerCase();
    const status = rawStatus === 'current' ? 'current' : 'past';
    
    const start_date = body.start_date as string;
    let end_date = body.end_date ? (body.end_date as string) : null;

    if (status === 'current') {
      end_date = null;
    } else {
      if (!end_date) {
        const start = new Date(start_date);
        if (!isNaN(start.getTime())) {
          const nextDay = new Date(start);
          nextDay.setDate(nextDay.getDate() + 1);
          end_date = nextDay.toISOString().split('T')[0];
        } else {
          end_date = new Date().toISOString().split('T')[0];
        }
      } else {
        const start = new Date(start_date);
        const end = new Date(end_date);
        if (!isNaN(start.getTime()) && !isNaN(end.getTime()) && end <= start) {
          const nextDay = new Date(start);
          nextDay.setDate(nextDay.getDate() + 1);
          end_date = nextDay.toISOString().split('T')[0];
        }
      }
    }

    body.end_date = end_date;

    const errors = validateRoleBody(body);
    if (errors.length > 0) {
      return Response.json({ error: errors.join("; ") }, { status: 400 });
    }

    const { user, admin: supabase } = await createAuthorizedAdminContext();
    const currentDate = new Date().toISOString().slice(0, 10);

    if (body.status === "current") {
      const { data: currentRoles, error: fetchCurrentRolesError } = await supabase
        .from("roles")
        .select("id, start_date, end_date")
        .eq("user_id", user.id)
        .eq("status", "current");

      if (fetchCurrentRolesError) {
        return Response.json(
          { error: `Failed to load existing current roles: ${fetchCurrentRolesError.message}` },
          { status: 500 }
        );
      }

      const newStartDate = new Date(body.start_date as string);
      const rolesToDemote = (currentRoles ?? []).filter((role) => {
        if (!role.end_date) return true;
        return new Date(role.end_date) >= newStartDate;
      });

      for (const role of rolesToDemote) {
        // Calculate safe end_date strictly after start_date to prevent roles_check violation
        let safeEndDate = currentDate;
        const start = new Date(role.start_date);
        const end = new Date(currentDate);
        if (!isNaN(start.getTime()) && !isNaN(end.getTime()) && end <= start) {
          const nextDay = new Date(start);
          nextDay.setDate(nextDay.getDate() + 1);
          safeEndDate = nextDay.toISOString().split('T')[0];
        }

        console.log(`[POST /api/users/me/roles] Demoting role ${role.id} to status 'past' with end_date: ${safeEndDate}`);

        const { error: demoteError } = await supabase
          .from("roles")
          .update({
            status: "past",
            end_date: safeEndDate,
          })
          .eq("id", role.id);

        if (demoteError) {
          return Response.json(
            { error: `Failed to update existing current roles: ${demoteError.message}` },
            { status: 500 }
          );
        }
      }
    }

    const insertPayload: Record<string, unknown> = {
      user_id:          user.id,
      title:            body.title,
      company:          body.company,
      company_type:     body.company_type ?? null,
      domain:           body.domain ?? null,
      location:         body.location ?? null,
      employment_type:  body.employment_type ?? "full_time",
      status:           body.status,
      start_date:       body.start_date,
      end_date:         body.end_date,
      description:      body.description ?? null,
      target_next_role: body.target_next_role ?? null,
    };

    // SAFETY GUARD: enforce constraint invariants one final time before DB insert
    if (insertPayload.status === 'current' && insertPayload.end_date !== null) {
      console.error('[POST /api/users/me/roles] SAFETY: current role had non-null end_date, forcing null');
      insertPayload.end_date = null;
    }
    if (insertPayload.status === 'past' && !insertPayload.end_date) {
      const s = new Date(insertPayload.start_date as string);
      const nextDay = new Date(s);
      nextDay.setDate(nextDay.getDate() + 1);
      insertPayload.end_date = nextDay.toISOString().split('T')[0];
      console.warn('[POST /api/users/me/roles] SAFETY: past role missing end_date, auto-set to:', insertPayload.end_date);
    }

    console.log('[POST /api/users/me/roles] Inserting role payload:', JSON.stringify(insertPayload));

    const { data, error } = await supabase
      .from("roles")
      .insert(insertPayload)
      .select("id").single();

    if (error) {
      if (error.code === "23505") {
        return Response.json(
          { error: "A role with this title, company, and start date already exists" },
          { status: 409 }
        );
      }
      throw new Error(error.message);
    }

    if (!data) {
      return Response.json(
        { error: "Failed to create role" },
        { status: 500 }
      );
    }

    const role = await buildRoleResponse(
      supabase as never,
      data.id
    );

    return Response.json(role, { status: 201 });

  } catch (err) {
    console.error("[POST /api/users/me/roles]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}