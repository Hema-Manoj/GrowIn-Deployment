import { callGroq } from "../deno_helper/groq.ts";
import { createAdminClient } from "../deno_helper/supabase_server.ts"
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
): Response {
  return new Response(JSON.stringify(body), { status });
}

serve(async (req) => {
  let questionStatus: string | null = null;
  try {
    const { question_id } = await req.json();

    if (!question_id) {
      return jsonResponse(
        {
          success: false,
          step: "request_validation",
          error: "question_id required",
        },
        400,
      );
    }

    const supabase = createAdminClient();

    const { data: question, error: qErr } = await supabase
      .from("thread_questions")
      .select("id, question, thread_id,status")
      .eq("id", question_id)
      .single();
    if (qErr || !question) {
      return jsonResponse(
        {
          success: false,
          step: "question_lookup",
          question_id,
          question_status_before: questionStatus,
          question_status: null,
          error: qErr?.message ?? "Question not found",
        },
        404,
      );
    }
    questionStatus = question.status ?? null;

    const [sectionsResult, qaResult] = await Promise.all([
      supabase.rpc("fn_build_sections_payload", { p_thread_id: question.thread_id }).single(),
      supabase.rpc("fn_build_qa_payload", { p_thread_id: question.thread_id }).single(),
    ]);

    if (sectionsResult.error || !sectionsResult.data) {
      return jsonResponse(
        {
          success: false,
          step: "thread_context_lookup",
          question_id,
          thread_id: question.thread_id,
          question_status_before: questionStatus,
          question_status: questionStatus,
          error: sectionsResult.error?.message ?? "Thread context not found",
        },
        404,
      );
    }

    const threadContext = [
      sectionsResult.data,
      qaResult.data ? `\nPrevious Q&A:\n${qaResult.data}` : null,
    ].filter(Boolean).join("\n");

    if (!threadContext.trim()) {
      return jsonResponse(
        {
          success: false,
          step: "thread_context_lookup",
          question_id,
          thread_id: question.thread_id,
          question_status_before: questionStatus,
          question_status: questionStatus,
          error: "Thread context is empty",
        },
        404,
      );
    }

    const systemPrompt = `You are an AI assistant on GrowIn, a peer mentorship platform. A learner has asked a question about a career journey thread.`;
    const userPrompt = `Thread context:\n${threadContext}\n\nQuestion: ${question.question}\n\nAnswer the question based strictly on the thread content above. Be specific, practical, and concise. 2-4 sentences maximum. If the thread doesn't contain enough information to answer, say so honestly.`;
    const aiAnswer = await callGroq(`${systemPrompt}\n\n${userPrompt}`, 0.3);

    console.log("[ai_answer] updating row", {
      question_id,
      thread_id: question.thread_id,
      status: question.status,
      ai_answer_length: aiAnswer.length,
    });

    const { error: updateErr } = await supabase.rpc("fn_set_ai_answer", {
      p_question_id: question_id,
      p_answer: aiAnswer,
    });
    if (updateErr) {
      console.error("[ai_answer] update error", {
        question_id,
        thread_id: question.thread_id,
        status: question.status,
        error: updateErr.message,
      });
      return jsonResponse(
        {
          success: false,
          step: "answer_update",
          question_id,
          thread_id: question.thread_id,
          question_status_before: questionStatus,
          question_status: question.status,
          error: updateErr.message,
        },
        500,
      );
    }

    return jsonResponse(
      {
        success: true,
        step: "completed",
        question_id,
        thread_id: question.thread_id,
        status: "ai_answered",
        question_status_before: questionStatus,
      },
      200,
    );
  } catch (err) {
    console.error("[ai_answer] unhandled error", {
      error: err instanceof Error ? err.message : String(err),
      question_status: questionStatus,
    });
    return jsonResponse(
      {
        success: false,
        step: "unhandled_error",
        question_status_before: questionStatus,
        question_status: questionStatus,
        error: err instanceof Error ? err.message : String(err),
      },
      500,
    );
  }
});
