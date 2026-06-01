import { NextRequest } from "next/server";
import { createAdminClient, createAuthorizedAdminContext, createClient } from "@/lib/supabase/server";
import { verifyThreadOwnership } from "../../threads";

type Params = { params: Promise<{ thread_id: string }> };

const VALID_RESOURCE_TYPES = [
  "course",
  "article",
  "video",
  "book",
  "tool",
  "other",
] as const;

type ResourceType = (typeof VALID_RESOURCE_TYPES)[number];

type ResourceInput = {
  skillset_id?: string | null;
  skillset_name?: string | null;
  gap_description?: string | null;
  resource_type?: string | null;
  resource_title: string;
  resource_url?: string | null;
  resource_platform?: string | null;
  relevance_note?: string | null;
};

function isValidResourceType(value: unknown): value is ResourceType {
  return typeof value === "string" && (VALID_RESOURCE_TYPES as readonly string[]).includes(value);
}

async function resolveSkillsetId(
  supabase: ReturnType<typeof createAdminClient>,
  input: ResourceInput
): Promise<string | null> {
  if (input.skillset_id) return input.skillset_id;

  const name = input.skillset_name?.trim();
  if (!name) return null;

  const { data, error } = await supabase
    .from("skillsets")
    .upsert({ name }, { onConflict: "name" })
    .select("id")
    .single();

  if (error) {
    throw new Error(`Skillset upsert failed: ${error.message}`);
  }

  return data?.id ?? null;
}

async function getThreadIfOwned(
  supabase: ReturnType<typeof createAdminClient>,
  threadId: string,
  userId: string
) {
  const thread = await verifyThreadOwnership(supabase as never, threadId, userId);
  return { error: null, thread };
}

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const { thread_id } = await params;
    const authClient = await createClient();
    const { data: { user } } = await authClient.auth.getUser();
    const callerId = user?.id ?? null;
    const supabase = createAdminClient();

    const { data: thread, error: threadErr } = await supabase
      .from("threads")
      .select("id, title, status, pioneer_id, is_visible")
      .eq("id", thread_id)
      .single();

    if (threadErr || !thread) {
      return Response.json({ error: "Thread not found" }, { status: 404 });
    }

    const isOwn = callerId === thread.pioneer_id;
    if ((thread.status !== "published" || !thread.is_visible) && !isOwn) {
      return Response.json({ error: "Thread not found" }, { status: 404 });
    }

    const { data, error: fetchErr } = await supabase
      .from("resource_recommendations")
      .select("id, thread_id, skillset_id, gap_description, resource_type, resource_title, resource_url, resource_platform, relevance_note, created_at, skillsets(name)")
      .eq("thread_id", thread_id)
      .order("created_at", { ascending: false });

    if (fetchErr) throw new Error(fetchErr.message);

    return Response.json({ thread: { id: thread.id, title: thread.title, status: thread.status }, resources: data ?? [] });
  } catch (err: unknown) {
    console.error("[GET /resources]", err);
    const e = err as Error & { status?: number };
    return Response.json({ error: e.message }, { status: e.status ?? 500 });
  }
}

// POST /api/threads/[thread_id]/resources
export async function POST(req: NextRequest, { params }: Params) {
  try {
    const { thread_id } = await params;
    const body = await req.json();
    const { user, admin: supabase } = await createAuthorizedAdminContext();
    const { error, thread } = await getThreadIfOwned(supabase, thread_id, user.id);
    if (error) return error;

    const resourceInputs: ResourceInput[] = Array.isArray(body?.resources)
      ? body.resources
      : body?.resource
        ? [body.resource]
        : [body];

    const normalized = resourceInputs
      .map((resource) => ({
        ...resource,
        resource_title: String(resource?.resource_title ?? "").trim(),
        resource_url: resource?.resource_url?.trim() || null,
        resource_platform: resource?.resource_platform?.trim() || null,
        relevance_note: resource?.relevance_note?.trim() || null,
        gap_description: resource?.gap_description?.trim() || null,
        skillset_name: resource?.skillset_name?.trim() || null,
        skillset_id: resource?.skillset_id ?? null,
        resource_type: resource?.resource_type ?? "course",
      }))
      .filter((resource) => resource.resource_title.length > 0);

    if (normalized.length === 0) {
      return Response.json({ error: "At least one resource with resource_title is required" }, { status: 400 });
    }

    for (const resource of normalized) {
      if (!isValidResourceType(resource.resource_type)) {
        return Response.json(
          { error: `resource_type must be one of: ${VALID_RESOURCE_TYPES.join(", ")}` },
          { status: 400 }
        );
      }
    }

    const rows = [] as Array<{
      thread_id: string;
      skillset_id: string | null;
      gap_description: string | null;
      resource_type: ResourceType;
      resource_title: string;
      resource_url: string | null;
      resource_platform: string | null;
      relevance_note: string | null;
    }>;

    for (const resource of normalized) {
      const skillsetId = await resolveSkillsetId(supabase, resource);
      rows.push({
        thread_id,
        skillset_id: skillsetId,
        gap_description: resource.gap_description ?? null,
        resource_type: resource.resource_type as ResourceType,
        resource_title: resource.resource_title,
        resource_url: resource.resource_url ?? null,
        resource_platform: resource.resource_platform ?? null,
        relevance_note: resource.relevance_note ?? null,
      });
    }

    const { data, error: insertErr } = await supabase
      .from("resource_recommendations")
      .insert(rows)
      .select("id, thread_id, skillset_id, gap_description, resource_type, resource_title, resource_url, resource_platform, relevance_note, created_at, skillsets(name)");

    if (insertErr) {
      throw new Error(`Resource insert failed: ${insertErr.message}`);
    }

    return Response.json({
      success: true,
      thread: {
        id: thread.id,
        title: thread.title,
        status: thread.status,
      },
      resources: data ?? [],
    }, { status: 201 });
  } catch (err: unknown) {
    console.error("[POST /resources]", err);
    const e = err as Error & { status?: number };
    return Response.json({ error: e.message }, { status: e.status ?? 500 });
  }
}

// DELETE /api/threads/[thread_id]/resources
export async function DELETE(req: NextRequest, { params }: Params) {
  try {
    const { thread_id } = await params;
    const body = await req.json().catch(() => ({}));
    const resource_id = body?.resource_id;
    const { user, admin: supabase } = await createAuthorizedAdminContext();
    const { error } = await getThreadIfOwned(supabase, thread_id, user.id);
    if (error) return error;

    if (!resource_id) {
      return Response.json({ error: "resource_id is required" }, { status: 400 });
    }

    const { error: deleteErr } = await supabase
      .from("resource_recommendations")
      .delete()
      .eq("id", resource_id)
      .eq("thread_id", thread_id);

    if (deleteErr) throw new Error(`Resource delete failed: ${deleteErr.message}`);

    return Response.json({ success: true });
  } catch (err: unknown) {
    console.error("[DELETE /resources]", err);
    const e = err as Error & { status?: number };
    return Response.json({ error: e.message }, { status: e.status ?? 500 });
  }
}
