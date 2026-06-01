import { NextRequest } from "next/server";
import { triggerReEmbed, createClient, createAdminClient, createAuthorizedAdminContext } from "@/lib/supabase/server";
import { verifyThreadOwnership, mapSections } from "../../threads";

type Params = { params: Promise<{ thread_id: string }> };

// GET /api/threads/[thread_id]/sections
export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const { thread_id } = await params;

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
      return Response.json({ error: "Thread not found" }, { status: 404 });
    }

    const { data, error } = await supabase
      .from("thread_sections")
      .select("id, thread_id, section_type, content, order_index, created_at")
      .eq("thread_id", thread_id)
      .order("order_index");

    if (error) throw new Error(error.message);

    return Response.json({ sections: mapSections(data ?? []) });
  } catch (err) {
    console.error("[GET /sections]", err);
    return Response.json({ error: "Failed to fetch sections" }, { status: 500 });
  }
}

// POST /api/threads/[thread_id]/sections
export async function POST(req: NextRequest, { params }: Params) {
  try {
    const { thread_id } = await params;
    const body = await req.json();
    const { user, admin: supabase } = await createAuthorizedAdminContext();

    const thread = await verifyThreadOwnership(supabase, thread_id, user.id);

    if (!body.section_type?.trim()) {
      return Response.json(
        { error: "section_type is required and must be a non-empty string" },
        { status: 400 }
      );
    }

    if (!body.content?.trim()) {
      return Response.json({ error: "content is required" }, { status: 400 });
    }

    const { data: maxRow } = await supabase
      .from("thread_sections")
      .select("order_index")
      .eq("thread_id", thread_id)
      .order("order_index", { ascending: false })
      .limit(1)
      .single();

    const order_index = body.order_index ?? ((maxRow?.order_index ?? -1) + 1);

    const { data, error } = await supabase
      .from("thread_sections")
      .insert({ thread_id, section_type: body.section_type, content: body.content.trim(), order_index })
      .select("id, thread_id, section_type, content, order_index, created_at")
      .single();

    if (error) throw new Error(error.message);

    if (thread.status === "published") await triggerReEmbed(thread_id);

    return Response.json(mapSections([data]), { status: 201 });
  } catch (err: unknown) {
    console.error("[POST /sections]", err);
    const e = err as Error & { status?: number };
    return Response.json({ error: e.message }, { status: e.status ?? 500 });
  }
}