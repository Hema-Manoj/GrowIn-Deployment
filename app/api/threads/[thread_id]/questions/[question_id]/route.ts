import { NextRequest }  from "next/server";
import { createClient, createAdminClient, createAuthorizedAdminContext } from "@/lib/supabase/server";

type Params = { params: Promise<{ thread_id: string; question_id: string }> };

//GET /api/threads/[thread_id]/questions/[question_id]
export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const { thread_id, question_id } = await params;
    const authClient = await createClient();
    const { data: { user } } = await authClient.auth.getUser();
    const callerId = user?.id ?? null;
    const supabase = createAdminClient();

    const { data: thread } = await supabase
      .from("threads")
      .select("id, pioneer_id, status, is_visible")
      .eq("id", thread_id)
      .single();

    if (!thread) return Response.json({ error: "Thread not found" }, { status: 404 });

    const isPioneer = callerId === thread.pioneer_id;

    const { data: q, error } = await supabase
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
      .eq("thread_id", thread_id)
      .single();

    if (error || !q) {
      return Response.json({ error: "Question not found" }, { status: 404 });
    }

    if (q.status === "pending" && q.ai_answer && q.ai_answer.trim()) {
      console.log(`[Self-Healing] Healing single question ${q.id} to ai_answered status.`);
      const { error: healErr } = await supabase
        .from("thread_questions")
        .update({ status: "ai_answered" })
        .eq("id", q.id);
      if (!healErr) {
        q.status = "ai_answered";
      }
    }

    const isOwn = callerId === q.asker_id;
    // Visibility enforcement:
    if (!isPioneer) {
      if (thread.status !== "published") {
        return Response.json({ error: "Question not found" }, { status: 404 });
      }
      if (!thread.is_visible) {
        // published but hidden: only asker may view
        if (!isOwn) {
          return Response.json({ error: "Question not found" }, { status: 404 });
        }
      } else {
        // published & visible: only answered questions or asker
        const publicStatuses = ["ai_answered", "answered", "closed"];
        if (!isOwn && !publicStatuses.includes(q.status)) {
          return Response.json({ error: "Question not found" }, { status: 404 });
        }
      }
    }
    const askers = Array.isArray(q.users)
    ? q.users.map((u) => ({
      id: u.id,
      name: u.name,
      avatar_url: u.avatar_url ?? null,
    }))
    : []; 

    return Response.json({
      id:                  q.id,
      thread_id:           q.thread_id,
      question:            q.question,
      ai_answer:           q.ai_answer,
      pioneer_answer:      q.pioneer_answer,
      status:              q.status,
      ai_answer_rating:    q.ai_answer_rating,
      created_at:          q.created_at,
      updated_at:          q.updated_at,
      pioneer_answered_at: q.pioneer_answered_at,
      answer_embedded_at:  q.answer_embedded_at,
      asker: {
        id:         askers[0]?.id         ?? q.asker_id,
        name:       askers[0]?.name       ?? "Unknown",
        avatar_url: askers[0]?.avatar_url ?? null,
      },
      is_own:     isOwn,
      can_answer: isPioneer,
    });

  } catch (err) {
    console.error("[GET /questions/[question_id]]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}

//DELETE /api/threads/[thread_id]/questions/[question_id]
export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const { thread_id, question_id } = await params;
    const { admin: supabase } = await createAuthorizedAdminContext();

    const { data: q, error: qErr } = await supabase
      .from("thread_questions")
      .select("id, asker_id, status")
      .eq("id", question_id)
      .eq("thread_id", thread_id)
      .single();

    if (qErr || !q) {
      return Response.json({ error: "Question not found" }, { status: 404 });
    }

    if (["answered", "closed"].includes(q.status)) {
      return Response.json(
        { error: "Cannot delete a question that has been answered by the pioneer" },
        { status: 422 }
      );
    }

    const { error } = await supabase
      .from("thread_questions")
      .delete()
      .eq("id", question_id)
      .eq("id", question_id);

    if (error) throw new Error(error.message);

    return Response.json({ success: true });

  } catch (err) {
    console.error("[DELETE /questions/[question_id]]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}