import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { callEdgeFunction } from './edgefn';

const supabaseUrl =
  process.env.SUPABASE_URL ??
  process.env.NEXT_PUBLIC_SUPABASE_URL;

const anonKey =
  process.env.SUPABASE_ANON_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const serviceRoleKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !anonKey) {
  throw new Error("Missing Supabase public environment variables");
}

export function createAdminClient() {
  if (!supabaseUrl) {
    throw new Error("Missing SUPABASE_URL or NEXT_PUBLIC_SUPABASE_URL");
  }
  if (!serviceRoleKey) {
    throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY");
  }
  return createSupabaseClient(supabaseUrl, serviceRoleKey);
}

export async function createClient() {
    if (!supabaseUrl) {
    throw new Error("Missing SUPABASE_URL or NEXT_PUBLIC_SUPABASE_URL");
  }
  if (!anonKey) {
    throw new Error("Missing SUPABASE_ANON_KEY or NEXT_PUBLIC_SUPABASE_ANON_KEY");
  }
  const cookieStore = await cookies();
  return createServerClient(
    supabaseUrl,
    anonKey,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
          }
        },
      },
    }
  );
}

export async function createAuthorizedAdminContext() {
  const auth = await createClient();

  const { data: { user } } = await auth.auth.getUser();

  if (!user) throw new Error("Unauthorized");
  return {
    user,
    admin: createAdminClient(),
  };
}

function assertFunctionSucceeded(
  label: string,
  payload: unknown,
  options?: {
    allowZeroEmbedded?: boolean;
    allowZeroProcessed?: boolean;
  }
) {
  if (!payload || typeof payload !== "object") return;

  const data = payload as Record<string, unknown>;

  const failed =
    typeof data.failed === "number"
      ? data.failed
      : 0;

  const processed =
    typeof data.processed === "number"
      ? data.processed
      : undefined;

  const embedded =
    typeof data.embedded === "number"
      ? data.embedded
      : undefined;

  if (failed > 0) {
    throw new Error(
      `${label} reported failures: ${JSON.stringify(data.errors ?? [])}`
    );
  }

  if (
    processed === 0 &&
    !options?.allowZeroProcessed
  ) {
    throw new Error(`${label} processed 0 items`);
  }

  if (
    embedded === 0 &&
    processed === undefined &&
    !options?.allowZeroEmbedded
  ) {
    throw new Error(`${label} embedded 0 items`);
  }
}

export async function triggerReEmbed(
  threadId: string
): Promise<void> {
  const admin = createAdminClient();

  const sectionResult = await callEdgeFunction(
    "embed_thread_sections",
    { thread_id: threadId },
    `[embed_thread_sections] ${threadId}`
  );

  assertFunctionSucceeded(
    `[embed_thread_sections] ${threadId}`,
    sectionResult,
    { allowZeroEmbedded: true }
  );

  try {
    const summaryResult = await callEdgeFunction(
      "generate_thread_preview",
      { thread_id: threadId },
      `[generate_thread_preview] ${threadId}`
    );

    assertFunctionSucceeded(
      `[generate_thread_preview] ${threadId}`,
      summaryResult,
      { allowZeroProcessed: true }
    );
  } catch (err) {
    console.warn(
      `[triggerReEmbed] Preview generation skipped for ${threadId}: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  const { data: threadRow, error } = await admin
    .from("threads")
    .select(`
      pioneer_identity_embedding,
      sections_embedding,
      qa_embedding,
      thread_preview
    `)
    .eq("id", threadId)
    .single();

  if (error) {
    throw new Error(
      `Thread verification failed: ${error.message}`
    );
  }

  if (
    !threadRow?.sections_embedding &&
    !threadRow?.qa_embedding &&
    !threadRow?.pioneer_identity_embedding
  ) {
    throw new Error(`Embeddings missing after re-embed`);
  }
}

export async function triggerQuestionEmbed(
  questionId: string
): Promise<void> {
  const admin = createAdminClient();

  const embedResult = await callEdgeFunction(
    "embed_thread_questions",
    { question_id: questionId }
  );

  assertFunctionSucceeded(
    `[embed_thread_questions] ${questionId}`,
    embedResult,
    { allowZeroEmbedded: true }
  );

  const { data: question, error: questionErr } = await admin
    .from("thread_questions")
    .select("thread_id")
    .eq("id", questionId)
    .maybeSingle();

  if (questionErr) {
    throw new Error(`Question thread lookup failed: ${questionErr.message}`);
  }

  if (!question || !question.thread_id) {
    throw new Error("Question thread lookup failed: thread_id missing or not found");
  }

  const previewResult = await callEdgeFunction(
    "generate_thread_preview",
    { thread_id: question.thread_id }
  );

  assertFunctionSucceeded(
    `[generate_thread_preview] ${question.thread_id}`,
    previewResult,
    { allowZeroProcessed: true }
  );
}

export async function triggerAIAnswer(
  questionId: string
): Promise<void> {
  const result = await callEdgeFunction(
    "ai_answer",
    { question_id: questionId }
  );

  assertFunctionSucceeded(
    `[ai_answer] ${questionId}`,
    result,
    { allowZeroProcessed: true }
  );
}

export { callEdgeFunction };