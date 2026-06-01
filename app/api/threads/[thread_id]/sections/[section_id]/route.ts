import { NextRequest }         from "next/server";
import { triggerReEmbed, createAuthorizedAdminContext, createClient, createAdminClient }        from "@/lib/supabase/server";
import { verifyThreadOwnership, mapSections } from "../../../threads";

type Params = { params: Promise<{ thread_id: string; section_id: string }> };

// PATCH /api/threads/[thread_id]/sections/[section_id]
export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const { thread_id, section_id } = await params;
    const body    = await req.json();
    const { user, admin: supabase } = await createAuthorizedAdminContext();

    const thread = await verifyThreadOwnership(supabase as never, thread_id, user.id);

    const update: Record<string, unknown> = {};

    if (body.content !== undefined) {
      if (!body.content?.trim()) {
        return Response.json({ error: "content cannot be empty" }, { status: 400 });
      }
      update.content = body.content.trim();
      update.embedding = null;
    }

    if (body.section_type !== undefined) {
    if (!body.section_type.trim()) {
    return Response.json(
    { error: "section_type must be a non-empty string" },
    { status: 400 }
    );
    }
      update.section_type = body.section_type;
    }

    if (Object.keys(update).length === 0) {
      return Response.json({ error: "Nothing to update" }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("thread_sections")
      .update(update)
      .eq("id", section_id)
      .eq("thread_id", thread_id)
      .select("id, thread_id, section_type, content, order_index, created_at")
      .single();

    if (error || !data) {
      return Response.json({ error: "Section not found" }, { status: 404 });
    }

    if (thread.status === "published") await triggerReEmbed(thread_id);

    return Response.json(mapSections([data])[0]);
  } catch (err: unknown) {
    console.error("[PATCH /sections/[section_id]]", err);
    const e = err as Error & { status?: number };
    return Response.json({ error: e.message }, { status: e.status ?? 500 });
  }
}

// DELETE /api/threads/[thread_id]/sections/[section_id]
export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const { thread_id, section_id } = await params;
    const { user, admin: supabase } = await createAuthorizedAdminContext();

    const thread = await verifyThreadOwnership(supabase as never, thread_id, user.id);

    if (thread.status === "published") {
      const { count } = await supabase
        .from("thread_sections")
        .select("id", { count: "exact", head: true })
        .eq("thread_id", thread_id);

      if ((count ?? 0) <= 1) {
        return Response.json(
          { error: "Cannot delete the last section of a published thread" },
          { status: 422 }
        );
      }
    }

    const { error } = await supabase
      .from("thread_sections")
      .delete()
      .eq("id", section_id)
      .eq("thread_id", thread_id);

    if (error) throw new Error(error.message);

    if (thread.status === "published") await triggerReEmbed(thread_id);

    return Response.json({ success: true });
  } catch (err: unknown) {
    console.error("[DELETE /sections/[section_id]]", err);
    const e = err as Error & { status?: number };
    return Response.json({ error: e.message }, { status: e.status ?? 500 });
  }
}

// GET /api/threads/[thread_id]/sections/[section_id]
export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const { thread_id, section_id } = await params;

    const authClient = await createClient();
    const { data: { user } } = await authClient.auth.getUser();
    const callerId = user?.id ?? null;
    const supabase = createAdminClient();

    const { data: thread, error: threadErr } = await supabase
      .from("threads")
      .select("id, status, pioneer_id, is_visible")
      .eq("id", thread_id)
      .single();

    if (threadErr || !thread) {
      return Response.json({ error: "Thread not found" }, { status: 404 });
    }

    const isOwn = callerId === thread.pioneer_id;
    if ((thread.status !== "published" || !thread.is_visible) && !isOwn) {
      return Response.json({ error: "Section not found" }, { status: 404 });
    }

    const { data, error } = await supabase
      .from("thread_sections")
      .select("id, thread_id, section_type, content, order_index, created_at, embedding")
      .eq("id", section_id)
      .eq("thread_id", thread_id)
      .single();

    if (error || !data) {
      return Response.json({ error: "Section not found" }, { status: 404 });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return Response.json(mapSections([data as any])[0]);
  } catch (err: unknown) {
    console.error("[GET /sections/[section_id]]", err);
    const e = err as Error & { status?: number };
    return Response.json({ error: e.message }, { status: e.status ?? 500 });
  }
}