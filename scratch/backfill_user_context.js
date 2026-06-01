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
  const functionUrl = process.env.EMBED_USER_CONTEXT_URL || `${supabaseUrl}/functions/v1/embed_user_context`;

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
    .from('users')
    .update({ context_embedding_stale: true })
    .is('context_embedding', null);

  if (queueErr) {
    throw new Error(`Failed to queue users for backfill: ${queueErr.message}`);
  }

  // Call edge function once with force=true to drain entire queue (function already batches via fn_users_pending_context)
  const response = await fetch(functionUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
    },
    body: JSON.stringify({ force: true }),
  });

  const payload = await response.json().catch(() => ({}));
  const totalQueued = payload.embedded ?? 0;
  const totalEmbedded = payload.embedded ?? 0;
  const totalFailed = payload.failed ?? 0;

  if (!response.ok || payload?.error) {
    throw new Error(
      `Backfill failed: ${payload?.error || response.statusText}`
    );
  }

  console.log(
    `Backfill complete: queued=${totalQueued}, embedded=${totalEmbedded}, failed=${totalFailed}`
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});