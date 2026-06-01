import { NextRequest } from "next/server";
import { createClient, createAdminClient, createAuthorizedAdminContext, triggerReEmbed } from "@/lib/supabase/server";
import { mapSkillsets } from "../../threads";

type Params = { params: Promise<{ thread_id: string }> };

// GET /api/threads/[thread_id]/skillsets
export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const { thread_id } = await params;
    const authClient = await createClient();
    const { data: { user } } = await authClient.auth.getUser();
    const admin = createAdminClient();

    // Enforce thread visibility server-side: only allow reads if thread is published+visible or caller is pioneer
    const { data: threadRow, error: threadErr } = await admin
      .from("threads")
      .select("id, pioneer_id, status, is_visible")
      .eq("id", thread_id)
      .single();
    if (threadErr || !threadRow) {
      return Response.json({ error: "Thread not found" }, { status: 404 });
    }
    const isPioneer = user?.id === threadRow.pioneer_id;
    const isPublic = threadRow.status === 'published' && threadRow.is_visible === true;
    if (!isPublic && !isPioneer) {
      return Response.json({ error: "Not found" }, { status: 404 });
    }

    const { data, error } = await admin
      .from("thread_skillsets")
      .select("id, skillset_id, proficiency, source, skillsets(name)")
      .eq("thread_id", thread_id);

    if (error) throw new Error(error.message);

    return Response.json({ skillsets: mapSkillsets(data as never ?? []) });
  } catch (err) {
    console.error("[GET /skillsets]", err);
    return Response.json({ error: "Failed to fetch skillsets" }, { status: 500 });
  }
}

// POST /api/threads/[thread_id]/skillsets — add a skillset
export async function POST(req: NextRequest, { params }: Params) {
  try {
    const { thread_id } = await params;
    const body = await req.json();
    const { admin: supabase } = await createAuthorizedAdminContext();

    const { data: thread, error: threadErr } = await supabase
      .from("threads")
      .select("id, status")
      .eq("id", thread_id)
      .single();
    if (threadErr || !thread) return Response.json({ error: "Thread not found" }, { status: 404 });

    let skillsetId: string | null = null;
    let skillsetName: string | null = null;

    if (body.skillset_id) {
      const { data: fetched, error: fetchErr } = await supabase
        .from("skillsets")
        .select("id, name, category")
        .eq("id", body.skillset_id)
        .single();
      if (fetchErr || !fetched) {
        return Response.json({ error: "skillset_id not found" }, { status: 400 });
      }
      skillsetId = fetched.id;
      skillsetName = fetched.name;
    } else {
      if (!body.name?.trim()) {
        return Response.json({ error: "name or skillset_id is required" }, { status: 400 });
      }

      const { data: skillset, error: skErr } = await supabase
        .from("skillsets")
        .upsert({ name: body.name.trim(), category: body.category ?? null }, { onConflict: "name" })
        .select("id, name, category").single();

      if (skErr || !skillset) throw new Error(`Skillset upsert failed: ${skErr?.message ?? "unknown"}`);
      skillsetId = skillset.id;
      skillsetName = skillset.name;
    }

    const { data: link, error: linkErr } = await supabase
      .from("thread_skillsets")
      .insert({
        thread_id,
        skillset_id: skillsetId,
        proficiency: body.proficiency ?? null,
        source: body.source ?? "self_declared",
      })
      .select("id, skillset_id, proficiency, source")
      .single();

    if (linkErr) {
      if (linkErr.code === "23505") {
        return Response.json({ error: "Skillset already added to this thread" }, { status: 409 });
      }
      throw new Error(linkErr.message);
    }

    if (thread.status === "published") await triggerReEmbed(thread_id);

    return Response.json({
      id: link.id,
      skillset_id: link.skillset_id,
      name: skillsetName,
      proficiency: link.proficiency,
      source: link.source,
      is_embedded: false,
    }, { status: 201 });

  } catch (err: unknown) {
    console.error("[POST /skillsets]", err);
    const e = err as Error & { status?: number };
    return Response.json({ error: e.message }, { status: e.status ?? 500 });
  }
}

// DELETE /api/threads/[thread_id]/skillsets
export async function DELETE(req: NextRequest, { params }: Params) {
  try {
    const { thread_id } = await params;
    const body = await req.json();
    const { thread_skillset_id } = body;
    const { admin: supabase } = await createAuthorizedAdminContext();

    const { data: thread, error: threadErr } = await supabase
      .from("threads")
      .select("id, status")
      .eq("id", thread_id)
      .single();
    if (threadErr || !thread) return Response.json({ error: "Thread not found" }, { status: 404 });

    if (!thread_skillset_id) {
      return Response.json({ error: "thread_skillset_id is required" }, { status: 400 });
    }

    const { error } = await supabase
      .from("thread_skillsets")
      .delete()
      .eq("id", thread_skillset_id)
      .eq("thread_id", thread_id);

    if (error) throw new Error(error.message);

    if (thread.status === "published") await triggerReEmbed(thread_id);

    return Response.json({ success: true });
  } catch (err: unknown) {
    console.error("[DELETE /skillsets]", err);
    const e = err as Error & { status?: number };
    return Response.json({ error: e.message }, { status: e.status ?? 500 });
  }
}
