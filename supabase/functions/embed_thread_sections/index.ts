import { createAdminClient } from '../deno_helper/supabase_server.ts'
import { getEmbedding, vectorParam as vec } from '../deno_helper/gemini.ts'

const supabase = createAdminClient()

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers":
          "authorization, x-client-info, apikey, content-type",
      },
    });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const { section_id, thread_id, limit = 20 } = body;

    let pending: { id: string; thread_id: string; section_type: string; content: string }[] | null = null;
    let pendingErr: { message: string } | null = null;

    if (section_id) {
      const result = await supabase
        .from("thread_sections")
        .select("id, content, section_type, thread_id, threads!inner(status)")
        .eq("id", section_id)
        .eq("threads.status", "published")
        .is("embedding", null)
        .maybeSingle();

      pending = result.data ? [result.data] : [];
      pendingErr = result.error;
    } else if (thread_id) {
      const result = await supabase
        .from("thread_sections")
        .select("id, content, section_type, thread_id, threads!inner(status)")
        .eq("thread_id", thread_id)
        .eq("threads.status", "published")
        .is("embedding", null);

      pending = result.data;
      pendingErr = result.error;
    } else {
      const result = await supabase.rpc("fn_sections_pending_embed", {
        p_limit: limit,
      });

      pending = (result.data ?? []).map((row: {
        section_id: string;
        thread_id: string;
        section_type: string;
        content: string;
      }) => ({
        id: row.section_id,
        thread_id: row.thread_id,
        section_type: row.section_type,
        content: row.content,
      }));
      pendingErr = result.error;
    }

    if (pendingErr) throw new Error(`Queue fetch failed: ${pendingErr.message}`);

    if (!pending || pending.length === 0) {
      return Response.json({
        success: true,
        embedded: 0,
        message: "No pending sections",
      });
    }

    const results = {
      embedded: 0,
      failed: 0,
      errors: [] as string[],
    };

    for (const section of pending) {
      try {
        if (!section.content?.trim()) {
          results.errors.push(`section ${section.id}: empty content`);
          results.failed++;
          continue;
        }

        const text = `[${section.section_type}] ${section.content}`.trim();

        const embedding = await getEmbedding(text);

        if (embedding.length !== 768) {
          throw new Error(`Unexpected embedding dimension: ${embedding.length}`);
        }

        const { error: writeErr } = await supabase
          .from("thread_sections")
          .update({ embedding: vec(embedding) })
          .eq("id", section.id);

        if (writeErr) throw new Error(`Write failed: ${writeErr.message}`);

        results.embedded++;
      } catch (err) {
        results.failed++;
        results.errors.push(
          `section ${section.id}: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }

    return Response.json({
      success: true,
      ...results,
      ...(results.errors.length > 0 && { errors: results.errors }),
    });

  } catch (err) {
    console.error("[embed-thread-sections]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
});