const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#') || !line.includes('=')) continue;
    const idx = line.indexOf('=');
    const key = line.slice(0, idx).trim();
    let value = line.slice(idx + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

async function main() {
  const repoRoot = path.resolve(__dirname, '..');
  loadEnvFile(path.join(repoRoot, '.env.local'));

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const functionUrl = process.env.EMBED_THREAD_SECTIONS_URL || `${supabaseUrl}/functions/v1/embed_thread_sections`;

  if (!supabaseUrl) throw new Error('NEXT_PUBLIC_SUPABASE_URL is required');
  if (!serviceRoleKey) throw new Error('SUPABASE_SERVICE_ROLE_KEY is required');

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Step 1: ensure any published thread sections with null embedding are eligible (no-op if edge fn uses RPC)
  // We'll just iterate calling the edge function until it reports no pending sections.

  let totalEmbedded = 0;
  let totalFailed = 0;
  let round = 0;

  while (true) {
    round++;
    console.log(`Run ${round}: requesting embed_thread_sections`);
    const res = await fetch(functionUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
      },
      body: JSON.stringify({ limit: 100 }),
    });

    const payload = await res.json().catch(() => ({}));
    if (!res.ok || payload.error) {
      throw new Error(`Edge function call failed: ${payload?.error || res.statusText}`);
    }

    const embedded = Number(payload.embedded ?? 0);
    const failed = Number(payload.failed ?? 0);
    totalEmbedded += embedded;
    totalFailed += failed;

    console.log(`Round ${round} -> embedded=${embedded}, failed=${failed}`);

    if (embedded === 0 && failed === 0) break;
    // safety cap
    if (round > 200) {
      throw new Error('Exceeded max rounds while embedding sections');
    }
  }

  console.log(`Embedding finished: totalEmbedded=${totalEmbedded}, totalFailed=${totalFailed}`);

  // Step 2: recompute sections pool for threads that have any section embeddings
  const { data: alt, error: altErr } = await supabase
    .from('thread_sections')
    .select('thread_id')
    .not('embedding', 'is', null);
  if (altErr) throw new Error(`Failed to fetch threads for pool update: ${altErr.message}`);
  const threadIds = [...new Set((alt || []).map((r) => r.thread_id))];
  for (const id of threadIds) {
    const { error: e } = await supabase.rpc('fn_update_sections_pool', { p_thread_id: id });
    if (e) console.error(`fn_update_sections_pool(${id}) failed: ${e.message}`);
  }

  console.log('Recomputed sections pools for affected threads');
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
