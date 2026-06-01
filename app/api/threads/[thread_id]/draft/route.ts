import { NextRequest }          from "next/server";
import { createAuthorizedAdminContext } from "@/lib/supabase/server";
import {
  verifyThreadOwnership,
  mapSections, mapSkillsets,
  DraftSaveBody, SectionInput,
} from "../../threads";

type Params = { params: Promise<{ thread_id: string }> };

// POST /api/threads/[thread_id]/draft
export async function POST(req: NextRequest, { params }: Params) {
  try {
    const { thread_id } = await params;
    const body: DraftSaveBody = await req.json();
    const { user, admin: supabase } = await createAuthorizedAdminContext();

    const thread = await verifyThreadOwnership(supabase as never, thread_id, user.id);

    if (thread.status !== "draft") {
      return Response.json(
        { error: "Use PATCH /api/threads/[thread_id] to edit a published thread's metadata" },
        { status: 409 }
      );
    }

    //Update thread metadata if provided
    const metaUpdate: Record<string, unknown> = {};
    if (body.title !== undefined) {
      if (!body.title.trim()) {
        return Response.json({ error: "title is required" }, { status: 400 });
      }
      metaUpdate.title = body.title.trim();
    }
    if (body.target_role     !== undefined) metaUpdate.target_role     = body.target_role;
    if (body.target_company_type !== undefined) metaUpdate.target_company_type = body.target_company_type;
    if (body.domain          !== undefined) metaUpdate.domain          = body.domain;
    if (body.company         !== undefined) metaUpdate.company         = body.company;
    if (body.role            !== undefined) metaUpdate.role            = body.role;
    if (body.college_tier    !== undefined) metaUpdate.college_tier    = body.college_tier;
    if (body.timeline_months !== undefined) metaUpdate.timeline_months = body.timeline_months;

    if (Object.keys(metaUpdate).length > 0) {
      const { error } = await supabase
        .from("threads").update(metaUpdate).eq("id", thread_id);
      if (error) throw new Error(`Meta update failed: ${error.message}`);
    }

    // Replace sections atomically if provided
    if (body.sections !== undefined) {
      const emptyTypeSection = body.sections.find(
      (s: SectionInput) => !s.section_type?.trim());
    if (emptyTypeSection) {
      return Response.json(
      { error: "All sections must have a non-empty section_type" },
      { status: 400 }
      );
    }

      //Delete all existing sections then insert new ones
      const { error: delErr } = await supabase
        .from("thread_sections").delete().eq("thread_id", thread_id);
      if (delErr) throw new Error(`Section delete failed: ${delErr.message}`);

      if (body.sections.length > 0) {
        const { error: insErr } = await supabase
          .from("thread_sections")
          .insert(
            body.sections.map((s: SectionInput, i: number) => ({
              thread_id,
              section_type: s.section_type,
              content:      s.content,
              order_index:  s.order_index ?? i,
            }))
          );
        if (insErr) throw new Error(`Section insert failed: ${insErr.message}`);
      }
    }

    //Replace skillsets if provided
    if (body.skillsets !== undefined) {
      const { error: delErr } = await supabase
        .from("thread_skillsets").delete().eq("thread_id", thread_id);
      if (delErr) throw new Error(`Skillset delete failed: ${delErr.message}`);

      if (body.skillsets.length > 0) {
        for (const sk of body.skillsets) {
          if (!sk.name?.trim()) continue;

          const { data: skillset, error: skErr } = await supabase
            .from("skillsets")
            .upsert({ name: sk.name.trim() }, { onConflict: "name" })
            .select("id").single();

          if (skErr) throw new Error(`Skillset upsert failed: ${skErr.message}`);

          await supabase.from("thread_skillsets").insert({
            thread_id,
            skillset_id: skillset.id,
            proficiency: sk.proficiency ?? null,
            source:      "self_declared",
          });
        }
      }
    }

    //Return updated thread state
    const [threadRes, sectionsRes, skillsetsRes] = await Promise.all([
      supabase.from("threads")
        .select("id, title, status, target_role, target_company_type, domain, company, role, college_tier, timeline_months, created_at")
        .eq("id", thread_id).single(),
      supabase.from("thread_sections")
        .select("id, thread_id, section_type, content, order_index, created_at")
        .eq("thread_id", thread_id).order("order_index"),
      supabase.from("thread_skillsets")
        .select("id, skillset_id, proficiency, source, skillsets(name)")
        .eq("thread_id", thread_id),
    ]);

    return Response.json({
      thread:    threadRes.data,
      sections:  mapSections(sectionsRes.data ?? []),
      skillsets: mapSkillsets(skillsetsRes.data as never ?? []),
    });

  } catch (err: unknown) {
    console.error("[POST /draft]", err);
    const e = err as Error & { status?: number };
    return Response.json({ error: e.message }, { status: e.status ?? 500 });
  }
}
