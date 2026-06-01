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
    const { thread_id, limit = 20 } = body;

    let pending: { thread_id: string }[] | null = null;
    let pendingErr: { message: string } | null = null;

    if (thread_id) {
      const result = await supabase
        .from('threads')
        .select('id')
        .eq('id', thread_id)
        .is('pioneer_identity_embedding', null)
        .eq('status', 'published')
        .maybeSingle();

      pending = result.data ? [{ thread_id: result.data.id }] : [];
      pendingErr = result.error;
    } else {
      const result = await supabase.rpc('fn_threads_pending_identity', {
        p_limit: limit,
      });

      pending = (result.data ?? []).map((r: { thread_id: string }) => ({ thread_id: r.thread_id }));
      pendingErr = result.error;
    }

    if (pendingErr) throw new Error(`Queue fetch failed: ${pendingErr.message}`);

    if (!pending || pending.length === 0) {
      return Response.json({ success: true, embedded: 0, message: 'No pending threads' });
    }

    const results = { embedded: 0, failed: 0, errors: [] as string[] };

    for (const { thread_id: id } of pending) {
      try {
        const { data: payload, error: payloadErr } = await supabase
          .rpc('fn_build_pioneer_identity_payload', { p_thread_id: id });

        if (payloadErr || payload == null) {
          throw new Error(`Payload build failed: ${payloadErr?.message ?? 'empty payload'}`);
        }

        const text = String(payload).trim();

        if (!text) {
          results.errors.push(`thread ${id}: empty payload`);
          results.failed++;
          continue;
        }

        const embedding = await getEmbedding(text);

        if (embedding.length !== 768) {
          throw new Error(`Unexpected embedding dimension: ${embedding.length}`);
        }

        const { error: writeErr } = await supabase.rpc('fn_set_pioneer_identity_embedding', {
          p_thread_id: id,
          p_embedding: vec(embedding),
        });

        if (writeErr) throw new Error(`Write failed: ${writeErr.message}`);

        results.embedded++;
      } catch (err) {
        results.failed++;
        results.errors.push(`thread ${id}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    return Response.json({ success: true, ...results, ...(results.errors.length > 0 && { errors: results.errors }) });
  } catch (err) {
    console.error('[embed-pioneer-identity]', err);
    return Response.json({ error: err instanceof Error ? err.message : 'Unknown error' }, { status: 500 });
  }
});
