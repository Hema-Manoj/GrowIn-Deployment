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
        "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      },
    });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const { user_id, force = false, limit = 50 } = body;

    let pending: { user_id: string }[] = [];

    if (user_id) {
      if (!force) {
        const { data: user, error: staleErr } = await supabase
          .from("users")
          .select("context_embedding_stale, goal_embedding_stale")
          .eq("id", user_id)
          .maybeSingle();

        if (staleErr) throw new Error(`Stale check failed: ${staleErr.message}`);

        if (user?.context_embedding_stale === false && user?.goal_embedding_stale === false) {
          return Response.json({ success: true, embedded: 0, skipped: 1 });
        }
      }
      pending = [{ user_id }];
    } else {
      const [contextQueue, goalQueue] = await Promise.all([
        supabase.rpc("fn_users_pending_context", { p_limit: limit }),
        supabase.rpc("fn_users_pending_goal", { p_limit: limit }),
      ]);

      if (contextQueue.error) throw new Error(`Context queue failed: ${contextQueue.error.message}`);
      if (goalQueue.error) throw new Error(`Goal queue failed: ${goalQueue.error.message}`);

      const ids = new Set<string>();
      for (const row of (contextQueue.data ?? []) as { user_id: string }[]) ids.add(row.user_id);
      for (const row of (goalQueue.data ?? []) as { user_id: string }[]) ids.add(row.user_id);

      pending = [...ids].map((id) => ({ user_id: id }));
    }

    if (pending.length === 0) {
      return Response.json({ success: true, embedded: 0, message: "No pending users" });
    }

    const results = { embedded: 0, skipped: 0, failed: 0, errors: [] as string[] };

    for (const { user_id: uid } of pending) {
      try {
        const { data: user, error: userErr } = await supabase
          .from("users")
          .select("context_embedding_stale, goal_embedding_stale")
          .eq("id", uid);

        if (userErr) throw new Error(`User lookup failed: ${userErr.message}`);
        const userRow = Array.isArray(user) ? user[0] : user;
        if (!userRow) throw new Error("User not found");

        const shouldEmbedContext = force || userRow.context_embedding_stale !== false;
        const shouldEmbedGoal = force || userRow.goal_embedding_stale !== false;

        if (shouldEmbedContext) {
          try {
            const { data: text, error: payloadErr } = await supabase
              .rpc("fn_build_user_context_payload", { p_user_id: uid });

            if (payloadErr) {
              throw new Error(`Context payload build failed: ${payloadErr.message}`);
            }

            const contextText = String(text ?? "").trim();
            if (!contextText) {
              results.skipped++;
            } else {
              const embedding = await getEmbedding(contextText);
              if (embedding.length !== 768) {
                throw new Error(`Unexpected context embedding dimension: ${embedding.length}`);
              }

              const { error: writeErr } = await supabase.rpc("fn_set_user_context_embedding", {
                p_user_id: uid,
                p_embedding: vec(embedding),
              });

              if (writeErr) throw new Error(`Context write failed: ${writeErr.message}`);
              results.embedded++;
            }
          } catch (err) {
            results.failed++;
            results.errors.push(
              `user ${uid} (context): ${err instanceof Error ? err.message : String(err)}`
            );
          }
        }

        if (shouldEmbedGoal) {
          try {
            const { data: goalText, error: goalPayloadErr } = await supabase
              .rpc("fn_build_user_goal_payload", { p_user_id: uid });

            if (goalPayloadErr) {
              throw new Error(`Goal payload build failed: ${goalPayloadErr.message}`);
            }

            const goalPayload = String(goalText ?? "").trim();
            if (!goalPayload) {
              results.skipped++;
            } else {
              const goalEmbedding = await getEmbedding(goalPayload);
              if (goalEmbedding.length !== 768) {
                throw new Error(`Unexpected goal embedding dimension: ${goalEmbedding.length}`);
              }

              const { error: goalWriteErr } = await supabase.rpc("fn_set_user_goal_embedding", {
                p_user_id: uid,
                p_embedding: vec(goalEmbedding),
              });

              if (goalWriteErr) throw new Error(`Goal write failed: ${goalWriteErr.message}`);
              results.embedded++;
            }
          } catch (err) {
            results.failed++;
            results.errors.push(
              `user ${uid} (goal): ${err instanceof Error ? err.message : String(err)}`
            );
          }
        }
      } catch (err) {
        results.failed++;
        results.errors.push(
          `user ${uid}: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }

    return Response.json({
      success: true,
      ...results,
      ...(results.errors.length > 0 && { errors: results.errors }),
    });

  } catch (err) {
    console.error("[embed_user_context]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
});