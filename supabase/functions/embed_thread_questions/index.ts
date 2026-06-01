import { createAdminClient } from '../deno_helper/supabase_server.ts'
import { getEmbedding } from '../deno_helper/gemini.ts'

const supabase = createAdminClient()

function vec(embedding: number[]): string {
  return `[${embedding.join(",")}]`;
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
    const { question_id, thread_id, limit = 20 } = body;
    
    let pending: { id: string; thread_id: string }[] | null = null;
    let pendingErr: { message: string } | null = null;

    if (question_id) {
      const result = await supabase
        .from("thread_questions")
        .select("id, thread_id")
        .eq("id", question_id)
        .not("pioneer_answer", "is", null)
        .is("answer_embedding", null)
        .maybeSingle();

      pending = result.data ? [result.data] : [];
      pendingErr = result.error;
    } else if (thread_id) {
      const result = await supabase
        .from("thread_questions")
        .select("id, thread_id")
        .eq("thread_id", thread_id)
        .not("pioneer_answer", "is", null)
        .is("answer_embedding", null);

      pending = result.data;
      pendingErr = result.error;
    } else {
      const result = await supabase.rpc("fn_answers_pending_embed", {
        p_limit: limit,
      });

      pending = (result.data ?? []).map((row: { question_id: string; thread_id: string }) => ({
        id: row.question_id,
        thread_id: row.thread_id,
      }));
      pendingErr = result.error;
    }

    if (pendingErr) throw new Error(`Queue fetch failed: ${pendingErr.message}`);

    if (!pending || pending.length === 0) {
      return Response.json({
        success: true,
        embedded: 0,
        message: "No pending questions",
      });
    }

    const results = {
      embedded: 0,
      failed: 0,
      errors: [] as string[],
    };

    for (const { id } of pending) {
      try {
        const { data: payloadText, error: payloadErr } = await supabase
          .rpc("fn_build_question_embedding_payload", { p_question_id: id })
          .single();

        if (payloadErr || !payloadText) {
          throw new Error(`Payload build failed: ${payloadErr?.message ?? "empty payload"}`);
        }

        if (!String(payloadText).trim()) {
          results.errors.push(`question ${id}: empty payload`);
          results.failed++;
          continue;
        }

        const embedding = await getEmbedding(String(payloadText));

        if (embedding.length !== 768) {
          throw new Error(`Unexpected embedding dimension: ${embedding.length}`);
        }

        const { error: writeErr } = await supabase.rpc(
          "fn_set_question_embedding",
          {
            p_question_id: id,
            p_embedding: vec(embedding),
          }
        );

        if (writeErr) throw new Error(`Write failed: ${writeErr.message}`);

        results.embedded++;
      } catch (err) {
        results.failed++;
        results.errors.push(
          `question ${id}: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }

    return Response.json({
      success: true,
      ...results,
      ...(results.errors.length > 0 && { errors: results.errors }),
    });

  } catch (err) {
    console.error("[embed-thread-questions]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
});