import { NextRequest } from "next/server";
import { createAuthorizedAdminContext } from "@/lib/supabase/server";

// PATCH /api/users/me/roles/[id]
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();

    const { user, admin: supabase } = await createAuthorizedAdminContext();

    const { data: existing, error: fetchErr } = await supabase
      .from("roles")
      .select("id, status, start_date, end_date")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (fetchErr || !existing) {
      return Response.json({ error: "Role not found" }, { status: 404 });
    }

    // Support backward-compatible fields in body
    if ("role_status" in body) body.status = body.role_status;
    if ("role_type" in body) body.status = body.role_type;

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

    const newStatus = body.status ?? existing.status;
    const start_date = body.start_date ?? existing.start_date;
    let end_date = "end_date" in body ? body.end_date : existing.end_date;

    if (newStatus === "current") {
      end_date = null;
      if ("end_date" in body) {
        body.end_date = null;
      }
    } else {
      // newStatus is "past"
      // Must have valid end_date > start_date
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
      body.end_date = end_date;
    }

    // Support alternative employment type mapping
    if (body.employment_type) {
      body.employment_type = String(body.employment_type).trim().toLowerCase();
      const VALID_EMPLOYMENT_TYPES = ["full_time", "part_time", "internship", "contract", "freelance", "apprenticeship"];
      if (!VALID_EMPLOYMENT_TYPES.includes(body.employment_type)) {
        body.employment_type = "full_time";
      }
    }

    const PATCHABLE = [
      "title", "company", "company_type", "domain", "location",
      "employment_type", "status", "start_date", "end_date",
      "description", "target_next_role",
    ];

    const update: Record<string, unknown> = {};
    for (const key of PATCHABLE) {
      if (key in body) update[key] = body[key];
    }

    if (Object.keys(update).length === 0) {
      return Response.json({ error: "No patchable fields provided" }, { status: 400 });
    }

    // SAFETY GUARD: enforce constraint invariants one final time before DB update
    const finalStatus = (update.status ?? existing.status) as string;
    if (finalStatus === 'current' && 'end_date' in update) {
      update.end_date = null;
    }
    if (finalStatus === 'past' && 'end_date' in update && !update.end_date) {
      const sd = (update.start_date ?? existing.start_date) as string;
      const s = new Date(sd);
      const nextDay = new Date(s);
      nextDay.setDate(nextDay.getDate() + 1);
      update.end_date = nextDay.toISOString().split('T')[0];
      console.warn(`[PATCH /api/users/me/roles/${id}] SAFETY: past role missing end_date, auto-set to:`, update.end_date);
    }

    console.log(`[PATCH /api/users/me/roles/${id}] Updating role payload:`, JSON.stringify(update));

    const { error: updateErr } = await supabase
      .from("roles")
      .update(update)
      .eq("id", id)
      .eq("user_id", user.id);

    if (updateErr) {
      if (updateErr.message.includes("uidx_roles_one_current_per_user")) {
        return Response.json(
          { error: "You already have a current role. Set it to past first." },
          { status: 409 }
        );
      }
      throw new Error(updateErr.message);
    }

    const { data: updated, error: refetchErr } = await supabase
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
      .eq("id", id)
      .single();

    if (refetchErr) throw new Error(refetchErr.message);

    return Response.json(updated);
  } catch (err) {
    console.error("[PATCH /api/users/me/roles/[id]]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}

// DELETE /api/users/me/roles/[id]
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const { user, admin: supabase } = await createAuthorizedAdminContext();

    const { error } = await supabase
      .from("roles")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) throw new Error(error.message);

    return Response.json({ success: true });
  } catch (err) {
    console.error("[DELETE /api/users/me/roles/[id]]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}