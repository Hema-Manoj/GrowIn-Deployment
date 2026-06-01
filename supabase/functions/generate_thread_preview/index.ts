import { callGroq } from "../deno_helper/groq.ts";
import { createAdminClient } from '../deno_helper/supabase_server.ts'

const supabase = createAdminClient()

// ── prompt ────────────────────────────────────────────────────────────────────
// Generates a 2-3 sentence plain-text preview shown on discovery cards.
// Kept short deliberately — full thread content lives in the thread itself.
async function generatePreview(payload: string): Promise<string> {
  const prompt = `You are writing a short discovery card preview for a career journey thread on GrowIn, a peer mentorship platform.

Write exactly 2-3 sentences of plain text (no markdown, no bullet points, no headers).
Cover:
- Who the pioneer is (college tier, domain if available)
- What role or milestone they achieved and roughly how long it took
- One specific thing that made their path work

Be factual and concrete. Do not use vague phrases like "inspiring journey" or "valuable insights".

Thread data:
${payload}`;

  return await callGroq(prompt, 0.3);
}

// ── queue helper ──────────────────────────────────────────────────────────────
// Threads that need a preview:
//   - published + visible
//   - thread_preview is null OR sections_embedding is set but preview is stale
//     (sections changed since preview was written — no explicit stale flag,
//      so we just re-generate if preview is null)
async function fetchPendingThreadIds(limit: number): Promise<string[]> {
  const { data, error } = await supabase
    .from("threads")
    .select("id")
    .eq("status", "published")
    .eq("is_visible", true)
    .is("thread_preview", null)
    .order("published_at", { ascending: false })
    .limit(limit);

  if (error) throw new Error(`Queue fetch failed: ${error.message}`);
  return (data ?? []).map((r: { id: string }) => r.id);
}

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
    const { thread_id, limit = 10 } = body;

    // ── 1. resolve pending thread ids ─────────────────────────────────
    let threadIds: string[];

    if (thread_id) {
      threadIds = [thread_id];
    } else {
      threadIds = await fetchPendingThreadIds(limit);
    }

    if (threadIds.length === 0) {
      return Response.json({
        success: true,
        processed: 0,
        message: "No pending threads",
      });
    }

    const results = {
      processed: 0,
      failed: 0,
      errors: [] as string[],
    };

    for (const tid of threadIds) {
      try {
        // ── 2. build payload for Groq ────────────────────────────────
        // fn_build_sections_payload returns the full NLP-friendly string
        // of all sections + thread skillsets — same payload the embedding
        // uses, so the preview is grounded in the actual content.
        // We also pull thread metadata for additional context.
        const [sectionsResult, threadResult] = await Promise.all([
          supabase
            .rpc("fn_build_sections_payload", { p_thread_id: tid })
            .single(),
          supabase
            .from("threads")
            .select("title, target_role, domain, college_tier, timeline_months, company, role")
            .eq("id", tid)
            .single(),
        ]);

        if (sectionsResult.error || !sectionsResult.data) {
          throw new Error(
            `Sections payload failed: ${sectionsResult.error?.message ?? "empty"}`
          );
        }

        if (threadResult.error || !threadResult.data) {
          throw new Error(
            `Thread fetch failed: ${threadResult.error?.message ?? "not found"}`
          );
        }

        const thread = threadResult.data;

        // combine metadata + sections into one payload string for Groq
        const metaParts = [
          thread.title        ? `Title: ${thread.title}`                        : null,
          thread.target_role  ? `Target role: ${thread.target_role}`            : null,
          thread.domain       ? `Domain: ${thread.domain}`                      : null,
          thread.college_tier ? `College tier: ${thread.college_tier}`          : null,
          thread.timeline_months ? `Timeline: ${thread.timeline_months} months` : null,
          thread.company      ? `Target company: ${thread.company}`             : null,
          thread.role         ? `Company type: ${thread.role}`                  : null,
        ].filter(Boolean).join("\n");

        const groqPayload = `${metaParts}\n\n${String(sectionsResult.data)}`;

        if (!groqPayload.trim()) {
          results.errors.push(`thread ${tid}: empty payload — skipping`);
          results.failed++;
          continue;
        }

        // ── 3. generate preview via Groq ─────────────────────────────
        const previewText = await generatePreview(groqPayload);

        if (!previewText?.trim()) {
          throw new Error("Groq returned empty preview");
        }

        // ── 4. write thread_preview ───────────────────────────────────
        // thread_preview is display-only — no embedding, no stale flag.
        // sections_embedding is managed entirely by the DB trigger chain
        // (trg_section_embed_pool) and is not touched here.
        const preview = String(previewText).trim().slice(0, 280);
        const { error: writeErr } = await supabase
          .from("threads")
          .update({ thread_preview: preview })
          .eq("id", tid);

        if (writeErr) {
          throw new Error(`Preview write failed: ${writeErr.message}`);
        }

        results.processed++;
      } catch (err) {
        results.failed++;
        results.errors.push(
          `thread ${tid}: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }

    return Response.json({
      success: true,
      ...results,
      ...(results.errors.length > 0 && { errors: results.errors }),
    });

  } catch (err) {
    console.error("[generate-thread-preview]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
});