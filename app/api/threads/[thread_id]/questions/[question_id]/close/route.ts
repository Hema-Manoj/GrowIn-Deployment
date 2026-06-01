import { NextRequest }  from "next/server";
import { createAuthorizedAdminContext } from "@/lib/supabase/server";

type Params = { params: Promise<{ thread_id: string; question_id: string }> };

// PATCH /api/threads/[thread_id]/questions/[question_id]/close
export async function PATCH(_req: NextRequest, { params }: Params) {
  try {
    const { thread_id, question_id } = await params;
    const { user, admin: supabase } = await createAuthorizedAdminContext();
    const userId = user.id;

    const { data: thread } = await supabase
      .from("threads")
      .select("id, pioneer_id")
      .eq("id", thread_id)
      .single();

    if (!thread) return Response.json({ error: "Thread not found" }, { status: 404 });

    const { data: q, error: qErr } = await supabase
      .from("thread_questions")
      .select("id, asker_id, status")
      .eq("id", question_id)
      .eq("thread_id", thread_id)
      .single();

    if (qErr || !q) {
      return Response.json({ error: "Question not found" }, { status: 404 });
    }

    const isPioneer = userId === thread.pioneer_id;
    const isAsker   = userId === q.asker_id;

    if (!isPioneer && !isAsker) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    if (q.status === "closed") {
      return Response.json({ error: "Question is already closed" }, { status: 409 });
    }

    const { data: closedQ, error: updateErr } = await supabase
      .from("thread_questions")
      .update({
        status:     "closed",
        updated_at: new Date().toISOString(),
      })
      .eq("id", question_id)
      .select(`
        id, thread_id, asker_id, question,
        ai_answer, pioneer_answer,
        status, ai_answer_rating,
        created_at, updated_at, pioneer_answered_at,
        answer_embedded_at,
        users!asker_id ( id, name, avatar_url )
      `)
      .single();

    if (updateErr || !closedQ) {
      throw new Error(updateErr?.message || "Failed to close and update question.");
    }

    const askers = Array.isArray(closedQ.users)
      ? (closedQ.users as { id: string; name: string; avatar_url: string | null }[]).map((u) => ({
          id: u.id,
          name: u.name,
          avatar_url: u.avatar_url ?? null,
        }))
      : closedQ.users
      ? [{
          id: (closedQ.users as { id: string; name: string; avatar_url: string | null }).id,
          name: (closedQ.users as { id: string; name: string; avatar_url: string | null }).name,
          avatar_url: (closedQ.users as { id: string; name: string; avatar_url: string | null }).avatar_url ?? null,
        }]
      : [];

    return Response.json({
      id:                  closedQ.id,
      thread_id:           closedQ.thread_id,
      question:            closedQ.question,
      ai_answer:           closedQ.ai_answer,
      pioneer_answer:      closedQ.pioneer_answer,
      status:              closedQ.status,
      ai_answer_rating:    closedQ.ai_answer_rating,
      created_at:          closedQ.created_at,
      updated_at:          closedQ.updated_at,
      pioneer_answered_at: closedQ.pioneer_answered_at,
      answer_embedded_at:  closedQ.answer_embedded_at,
      askers:              askers,
      is_own:              false,
      can_answer:          isPioneer,
      closed_by:           isPioneer ? "pioneer" : "asker",
    });

  } catch (err) {
    console.error("[PATCH /close]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}