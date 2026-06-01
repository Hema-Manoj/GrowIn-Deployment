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

    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

async function main() {
  const repoRoot = path.resolve(__dirname, '..');
  loadEnvFile(path.join(repoRoot, '.env.local'));

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const functionUrl = process.env.EMBED_PIONEER_IDENTITY_URL || `${supabaseUrl}/functions/v1/embed_pioneer_identity`;

  if (!supabaseUrl) {
    throw new Error('NEXT_PUBLIC_SUPABASE_URL is required');
  }

  if (!serviceRoleKey) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is required');
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  const { error: queueErr } = await supabase
    .from('threads')
    .update({ identity_stale: true })
    .is('pioneer_identity_embedding', null)
    .eq('status', 'published');

  if (queueErr) {
    throw new Error(`Failed to queue threads for backfill: ${queueErr.message}`);
  }

  let totalQueued = 0;
  let totalEmbedded = 0;
  let totalFailed = 0;

  while (true) {
    const { data: pending, error: pendingErr } = await supabase.rpc('fn_threads_pending_identity', {
      p_limit: 100,
    });

    if (pendingErr) {
      throw new Error(`Failed to fetch pending threads: ${pendingErr.message}`);
    }

    if (!pending || pending.length === 0) {
      break;
    }

    totalQueued += pending.length;

    for (const row of pending) {
      const response = await fetch(functionUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
        },
        body: JSON.stringify({ thread_id: row.thread_id }),
      });

      const payload = await response.json().catch(() => ({}));

      if (!response.ok || payload?.error) {
        totalFailed++;
        throw new Error(
          `Backfill failed for thread ${row.thread_id}: ${payload?.error || response.statusText}`
        );
      }

      totalEmbedded += 1;
      console.log(`Backfilled pioneer identity for thread ${row.thread_id}`);
    }
  }

  console.log(
    `Backfill complete: queued=${totalQueued}, embedded=${totalEmbedded}, failed=${totalFailed}`
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});