import { NextRequest } from "next/server";
import { createAuthorizedAdminContext } from "@/lib/supabase/server";
import { SkillsetSource, UserSkill } from "@/lib/profile";

// GET /api/users/me/skills
export async function GET() {
  try {
    const { user, admin: supabase } = await createAuthorizedAdminContext();
    const user_id = user.id;

    const { data, error } = await supabase
      .from("user_skillsets")
      .select("id, skillset_id, source, proficiency, created_at, skillsets(name, category)")
      .eq("user_id", user_id)
      .order("created_at", { ascending: false });

    if (error) throw new Error(error.message);

    const skills: UserSkill[] = (data ?? []).map((row) => ({
      id:          row.id,
      skillset_id: row.skillset_id,
      name:        (row.skillsets as unknown as { name: string; category: string | null } | null)?.name ?? "",
      category:    (row.skillsets as unknown as { name: string; category: string | null } | null)?.category ?? null,
      source:      row.source as SkillsetSource,
      proficiency: row.proficiency,
      created_at:  row.created_at,
    }));

    return Response.json({ skills, total: skills.length });
  } catch (err) {
    console.error("[GET /api/users/me/skills]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}

// POST /api/users/me/skills
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, category = null, proficiency = null, source = "self_declared" } =
      body as { name?: string; category?: string | null; proficiency?: string | null; source?: SkillsetSource };

    if (!name?.trim()) {
      return Response.json({ error: "name is required" }, { status: 400 });
    }

    const validSources: SkillsetSource[] = ["self_declared", "ai_extracted", "verified"];
    if (!validSources.includes(source)) {
      return Response.json(
        { error: `source must be one of: ${validSources.join(", ")}` },
        { status: 400 }
      );
    }

    const { user, admin: supabase } = await createAuthorizedAdminContext();
    const userId = user.id;

    const { data: skillset, error: skillsetErr } = await supabase
      .from("skillsets")
      .upsert({ name: name.trim(), category }, { onConflict: "name" })
      .select("id, name, category")
      .single();

    if (skillsetErr) throw new Error(`Skillset upsert failed: ${skillsetErr.message}`);

    const { data: userSkill, error: linkErr } = await supabase
      .from("user_skillsets")
      .insert({
        user_id:     userId,
        skillset_id: skillset.id,
        source,
        proficiency,
      })
      .select("id, skillset_id, source, proficiency, created_at")
      .single();

    if (linkErr) {
      if (linkErr.code === "23505") {
        return Response.json(
          { error: "You already have this skill. Update proficiency via PATCH instead." },
          { status: 409 }
        );
      }
      throw new Error(linkErr.message);
    }

    // mark user context embedding stale so embed_user_context will pick up changes
    try {
      await supabase.from("users").update({ context_embedding_stale: true }).eq("id", userId);
      // trigger immediate embedding refresh
      try {
        const { callEdgeFunction } = await import("@/lib/supabase/server");
        await callEdgeFunction("embed_user_context", { user_id: userId, force: true }, `[embed_user_context] ${userId}`);
      } catch (e) {
        console.error("[POST /api/users/me/skills] failed to call embed_user_context", e);
      }
    } catch (e) {
      console.error("[POST /api/users/me/skills] failed to mark context embedding stale", e);
    }

    return Response.json({
      id:          userSkill.id,
      skillset_id: userSkill.skillset_id,
      name:        skillset.name,
      category:    skillset.category,
      source:      userSkill.source,
      proficiency: userSkill.proficiency,
      created_at:  userSkill.created_at,
    } as UserSkill, { status: 201 });

  } catch (err) {
    console.error("[POST /api/users/me/skills]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const body = await req.json();

    if (!body.skillset_id && !body.user_skillset_id) {
      return Response.json(
        { error: "Provide skillset_id or user_skillset_id" },
        { status: 400 }
      );
    }

    const { user, admin: supabase } = await createAuthorizedAdminContext();
    const userId = user.id;

    let query = supabase
      .from("user_skillsets")
      .delete()
      .eq("user_id", userId);

    if (body.user_skillset_id) {
      query = query.eq("id", body.user_skillset_id);
    } else {
      query = query.eq("skillset_id", body.skillset_id);
    }

    const { error } = await query;
    if (error) throw new Error(error.message);
    try {
      await supabase.from("users").update({ context_embedding_stale: true }).eq("id", userId);
      try {
        const { callEdgeFunction } = await import("@/lib/supabase/server");
        await callEdgeFunction("embed_user_context", { user_id: userId, force: true }, `[embed_user_context] ${userId}`);
      } catch (e) {
        console.error("[DELETE /api/users/me/skills] failed to call embed_user_context", e);
      }
    } catch (e) {
      console.error("[DELETE /api/users/me/skills] failed to mark context embedding stale", e);
    }

    return Response.json({ success: true });
  } catch (err) {
    console.error("[DELETE /api/users/me/skills]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}