const supabaseUrl =
  process.env.SUPABASE_URL ??
  process.env.NEXT_PUBLIC_SUPABASE_URL;

const serviceRoleKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  throw new Error("Missing Supabase environment variables");
}

export async function callEdgeFunction<T = unknown>(
  name: string,
  body: Record<string, unknown>,
  label?: string
): Promise<T> {
  const res = await fetch(
    `${supabaseUrl}/functions/v1/${name}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${serviceRoleKey}`,
      },
      body: JSON.stringify(body),
    }
  );
  const text = await res.text();
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text };
  }
  // edgefn.ts - in callEdgeFunction
if (!res.ok) {
  const errMsg = `${label ?? `Edge function ${name}`} failed (${res.status}): ${JSON.stringify(data)}`;
  console.error("[callEdgeFunction]", errMsg); // ADD THIS
  throw new Error(errMsg);
}
  return data as T;
}

export function gapConsensus(opts: {
  learner_id: string;
  limit?: number;
}) {
  return callEdgeFunction("gap_consensus", {
    learner_id: opts.learner_id,
    limit: opts.limit ?? 5,
  });
}