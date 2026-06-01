import { expect, test } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

function loadDotEnvLocal(): void {
  const envPath = resolve(process.cwd(), '.env.local');
  if (!existsSync(envPath)) return;

  const contents = readFileSync(envPath, 'utf8');
  for (const line of contents.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const equalsIndex = trimmed.indexOf('=');
    if (equalsIndex <= 0) continue;

    const key = trimmed.slice(0, equalsIndex).trim();
    const value = trimmed.slice(equalsIndex + 1).trim();

    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

loadDotEnvLocal();

if (!process.env.SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_URL) {
  process.env.SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
}

if (!process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY) {
  process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
}

type BackfillJob = {
  name: string;
  endpoint: string;
  payload: Record<string, unknown>;
};

function readListEnv(name: string): string[] {
  const raw = process.env[name]?.trim();
  if (!raw) return [];
  return raw
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
}

function readNumberEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required env var: ${name}`);
  }
  return value;
}

async function invokeEdgeFunction(
  supabaseUrl: string,
  serviceRoleKey: string,
  job: BackfillJob
) {
  const res = await fetch(`${supabaseUrl}/functions/v1/${job.endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${serviceRoleKey}`,
    },
    body: JSON.stringify(job.payload),
  });

  const text = await res.text();
  let data: unknown = text;

  try {
    data = JSON.parse(text);
  } catch {
    // keep raw text
  }

  expect(res.ok, `${job.name} failed: ${text}`).toBeTruthy();
  return data;
}

async function invokeMany(
  supabaseUrl: string,
  serviceRoleKey: string,
  name: string,
  endpoint: string,
  payloads: Record<string, unknown>[]
) {
  const outputs: unknown[] = [];
  for (const payload of payloads) {
    outputs.push(
      await invokeEdgeFunction(supabaseUrl, serviceRoleKey, { name, endpoint, payload })
    );
  }
  return outputs;
}

async function fetchSectionIdsForThreads(
  supabaseUrl: string,
  serviceRoleKey: string,
  threadIds: string[]
) {
  const sectionIds: string[] = [];

  for (const thread_id of threadIds) {
    const res = await fetch(
      `${supabaseUrl}/rest/v1/thread_sections?select=id&thread_id=eq.${encodeURIComponent(thread_id)}&embedding=is.null`,
      {
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
        },
      }
    );

    const text = await res.text();
    if (!res.ok) {
      throw new Error(`Failed to load sections for thread ${thread_id}: ${text}`);
    }

    const rows = JSON.parse(text) as Array<{ id: string }>;
    sectionIds.push(...rows.map((row) => row.id));
  }

  return sectionIds;
}

test('backfill embeddings for inserted rows', async () => {
  test.setTimeout(10 * 60 * 1000);

  test.skip(
    !process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY,
    'Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to run the backfill test'
  );

  const supabaseUrl = requireEnv('SUPABASE_URL');
  const serviceRoleKey = requireEnv('SUPABASE_SERVICE_ROLE_KEY');

  const userIds = readListEnv('BACKFILL_USER_IDS');
  const threadIds = readListEnv('BACKFILL_THREAD_IDS');
  const sectionIds = readListEnv('BACKFILL_SECTION_IDS');
  const questionIds = readListEnv('BACKFILL_QUESTION_IDS');
  const previewThreadIds = readListEnv('BACKFILL_PREVIEW_THREAD_IDS');

  const userLimit = readNumberEnv('BACKFILL_USER_LIMIT', 100);
  const threadLimit = readNumberEnv('BACKFILL_THREAD_LIMIT', 100);
  const sectionLimit = readNumberEnv('BACKFILL_SECTION_LIMIT', 100);
  const questionLimit = readNumberEnv('BACKFILL_QUESTION_LIMIT', 100);
  const previewLimit = readNumberEnv('BACKFILL_PREVIEW_LIMIT', 100);

  const results: Array<{ name: string; response: unknown }> = [];

  if (userIds.length > 0) {
    console.log(`[backfill] users: ${userIds.length}`);
    const outputs = await invokeMany(
      supabaseUrl,
      serviceRoleKey,
      'users context embeddings',
      'embed_user_context',
      userIds.map((user_id) => ({ user_id, force: true }))
    );
    outputs.forEach((response) => results.push({ name: 'users context embeddings', response }));
  } else {
    console.log('[backfill] users: batch mode');
    results.push({
      name: 'users context embeddings',
      response: await invokeEdgeFunction(supabaseUrl, serviceRoleKey, {
        name: 'users context embeddings',
        endpoint: 'embed_user_context',
        payload: { limit: userLimit },
      }),
    });
  }

  if (sectionIds.length > 0) {
    console.log(`[backfill] sections: ${sectionIds.length}`);
    const outputs = await invokeMany(
      supabaseUrl,
      serviceRoleKey,
      'thread section embeddings',
      'embed_thread_sections',
      sectionIds.map((section_id) => ({ section_id }))
    );
    outputs.forEach((response) => results.push({ name: 'thread section embeddings', response }));
  } else if (threadIds.length > 0) {
    console.log(`[backfill] sections by thread: ${threadIds.length}`);
    const resolvedSectionIds = await fetchSectionIdsForThreads(supabaseUrl, serviceRoleKey, threadIds);
    console.log(`[backfill] resolved sections: ${resolvedSectionIds.length}`);
    const outputs = await invokeMany(
      supabaseUrl,
      serviceRoleKey,
      'thread section embeddings',
      'embed_thread_sections',
      resolvedSectionIds.map((section_id) => ({ section_id }))
    );
    outputs.forEach((response) => results.push({ name: 'thread section embeddings', response }));
  } else {
    console.log('[backfill] sections: batch mode');
    let page = 0;

    while (true) {
      page += 1;
      console.log(`[backfill] sections batch page ${page}`);

      const response = await invokeEdgeFunction(supabaseUrl, serviceRoleKey, {
        name: 'thread section embeddings',
        endpoint: 'embed_thread_sections',
        payload: { batch: true, limit: sectionLimit },
      });

      results.push({
        name: 'thread section embeddings',
        response,
      });

      const embedded = typeof response === 'object' && response !== null && 'embedded' in response
        ? Number((response as { embedded?: unknown }).embedded)
        : Number.NaN;
      const failed = typeof response === 'object' && response !== null && 'failed' in response
        ? Number((response as { failed?: unknown }).failed)
        : Number.NaN;

      if (!Number.isFinite(embedded) || !Number.isFinite(failed) || embedded + failed < sectionLimit) {
        break;
      }
    }
  }

  if (questionIds.length > 0) {
    console.log(`[backfill] questions: ${questionIds.length}`);
    const outputs = await invokeMany(
      supabaseUrl,
      serviceRoleKey,
      'thread question embeddings',
      'embed_thread_questions',
      questionIds.map((question_id) => ({ question_id }))
    );
    outputs.forEach((response) => results.push({ name: 'thread question embeddings', response }));
  } else if (threadIds.length > 0) {
    console.log(`[backfill] questions by thread: ${threadIds.length}`);
    const outputs = await invokeMany(
      supabaseUrl,
      serviceRoleKey,
      'thread question embeddings',
      'embed_thread_questions',
      threadIds.map((thread_id) => ({ thread_id }))
    );
    outputs.forEach((response) => results.push({ name: 'thread question embeddings', response }));
  } else {
    console.log('[backfill] questions: batch mode');
    results.push({
      name: 'thread question embeddings',
      response: await invokeEdgeFunction(supabaseUrl, serviceRoleKey, {
        name: 'thread question embeddings',
        endpoint: 'embed_thread_questions',
        payload: { batch: true, limit: questionLimit },
      }),
    });
  }

  if (threadIds.length > 0) {
    console.log(`[backfill] pioneer identity: ${threadIds.length}`);
    const outputs = await invokeMany(
      supabaseUrl,
      serviceRoleKey,
      'pioneer identity embeddings',
      'embed_pioneer_identity',
      threadIds.map((thread_id) => ({ thread_id }))
    );
    outputs.forEach((response) => results.push({ name: 'pioneer identity embeddings', response }));
  } else {
    console.log('[backfill] pioneer identity: batch mode');
    results.push({
      name: 'pioneer identity embeddings',
      response: await invokeEdgeFunction(supabaseUrl, serviceRoleKey, {
        name: 'pioneer identity embeddings',
        endpoint: 'embed_pioneer_identity',
        payload: { batch: true, limit: threadLimit },
      }),
    });
  }

  if (previewThreadIds.length > 0) {
    console.log(`[backfill] previews: ${previewThreadIds.length}`);
    const outputs = await invokeMany(
      supabaseUrl,
      serviceRoleKey,
      'thread previews',
      'generate_thread_preview',
      previewThreadIds.map((thread_id) => ({ thread_id }))
    );
    outputs.forEach((response) => results.push({ name: 'thread previews', response }));
  } else {
    console.log('[backfill] previews: batch mode');
    results.push({
      name: 'thread previews',
      response: await invokeEdgeFunction(supabaseUrl, serviceRoleKey, {
        name: 'thread previews',
        endpoint: 'generate_thread_preview',
        payload: { batch: true, limit: previewLimit },
      }),
    });
  }

  expect(results.length).toBeGreaterThan(0);
});