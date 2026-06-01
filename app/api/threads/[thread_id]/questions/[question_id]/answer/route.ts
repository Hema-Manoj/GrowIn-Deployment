import { NextRequest }  from "next/server";
import { createAuthorizedAdminContext, triggerQuestionEmbed } from "@/lib/supabase/server";

type Params = { params: Promise<{ thread_id: string; question_id: string }> };

async function handleAnswer(req: NextRequest, { params }: Params) {
  try {
    const { thread_id, question_id } = await params;
    const body = await req.json();
    const answer = body.answer;

    if (!answer?.trim()) {
      return Response.json({ error: "answer is required" }, { status: 400 });
    }
    if (answer.trim().length < 10) {
      return Response.json(
        { error: "answer must be at least 10 characters" },
        { status: 400 }
      );
    }

    const { admin: supabase } = await createAuthorizedAdminContext();

    const { data: thread, error: threadErr } = await supabase
      .from("threads")
      .select("id")
      .eq("id", thread_id)
      .single();

    if (threadErr || !thread) {
      return Response.json({ error: "Thread not found" }, { status: 404 });
    }

    const { data: q, error: qErr } = await supabase
      .from("thread_questions")
      .select("id, pioneer_answer, status")
      .eq("id", question_id)
      .eq("thread_id", thread_id)
      .single();

    if (qErr || !q) {
      return Response.json({ error: "Question not found" }, { status: 404 });
    }
    if (q.status === "closed") {
      return Response.json(
        { error: "Cannot answer a closed question" },
        { status: 422 }
      );
    }

    // Use a direct update instead of the RPC fn_set_pioneer_answer,
    // because the RPC fires a trigger (fn_on_pioneer_answer) that references
    // the non-existent column "summary_stale" on the threads table.
    const isFirstAnswer = !q.pioneer_answer;
    const nowIso = new Date().toISOString();

    if (isFirstAnswer) {
      const { error: updateErr } = await supabase
        .from("thread_questions")
        .update({
          pioneer_answer:      answer.trim(),
          pioneer_answered_at: nowIso,
          status:              "answered",
          updated_at:          nowIso,
        })
        .eq("id", question_id)
        .eq("thread_id", thread_id);

      if (updateErr) throw new Error(`Failed to save pioneer answer: ${updateErr.message}`);

    } else {
      const { error: updateErr } = await supabase
        .from("thread_questions")
        .update({
          pioneer_answer: answer.trim(),
          updated_at:     nowIso,
        })
        .eq("id", question_id)
        .eq("thread_id", thread_id);

      if (updateErr) throw new Error(updateErr.message);

    }

    triggerQuestionEmbed(question_id).catch((err) =>
      console.error("[PATCH /answer] triggerQuestionEmbed failed:", err)
    );

    const { data: updatedQ, error: selectErr } = await supabase
      .from("thread_questions")
      .select(`
        id, thread_id, asker_id, question,
        ai_answer, pioneer_answer,
        status, ai_answer_rating,
        created_at, updated_at, pioneer_answered_at,
        answer_embedded_at,
        users!asker_id ( id, name, avatar_url )
      `)
      .eq("id", question_id)
      .single();

    if (selectErr || !updatedQ) {
      throw new Error(selectErr?.message || "Failed to fetch updated question after answering.");
    }

    const askers = Array.isArray(updatedQ.users)
      ? (updatedQ.users as { id: string; name: string; avatar_url: string | null }[]).map((u) => ({
          id: u.id,
          name: u.name,
          avatar_url: u.avatar_url ?? null,
        }))
      : updatedQ.users
      ? [{
          id: (updatedQ.users as { id: string; name: string; avatar_url: string | null }).id,
          name: (updatedQ.users as { id: string; name: string; avatar_url: string | null }).name,
          avatar_url: (updatedQ.users as { id: string; name: string; avatar_url: string | null }).avatar_url ?? null,
        }]
      : [];

    return Response.json({
      id:                  updatedQ.id,
      thread_id:           updatedQ.thread_id,
      question:            updatedQ.question,
      ai_answer:           updatedQ.ai_answer,
      pioneer_answer:      updatedQ.pioneer_answer,
      status:              updatedQ.status,
      ai_answer_rating:    updatedQ.ai_answer_rating,
      created_at:          updatedQ.created_at,
      updated_at:          updatedQ.updated_at,
      pioneer_answered_at: updatedQ.pioneer_answered_at,
      answer_embedded_at:  updatedQ.answer_embedded_at,
      askers:              askers,
      is_own:              false,
      can_answer:          true,
      is_edit:             !isFirstAnswer,
    });

  } catch (err) {
    console.error("[PATCH /answer]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}

// PATCH /api/threads/[thread_id]/questions/[qid]/answer
export async function PATCH(req: NextRequest, { params }: Params) {
  return handleAnswer(req, { params });
}

// POST /api/threads/[thread_id]/questions/[qid]/answer
export async function POST(req: NextRequest, { params }: Params) {
  return handleAnswer(req, { params });
}