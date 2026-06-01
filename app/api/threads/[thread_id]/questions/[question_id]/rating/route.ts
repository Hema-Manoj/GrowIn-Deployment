import { NextRequest }  from "next/server";
import { createAuthorizedAdminContext } from "@/lib/supabase/server";

type Params = { params: Promise<{ thread_id: string; question_id: string }> };

const VALID_RATINGS = ["helpful", "unhelpful"] as const;
type AiAnswerRating = typeof VALID_RATINGS[number];

// PATCH /api/threads/[thread_id]/questions/[question_id]/rating
export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const { thread_id, question_id } = await params;
    const body = await req.json();
    const { rating } = body as { rating?: string };

    console.log("[PATCH /rating] incoming request", {
      thread_id,
      question_id,
      rating,
    });

    if (!rating || !VALID_RATINGS.includes(rating as AiAnswerRating)) {
      return Response.json(
        { error: `rating must be one of: ${VALID_RATINGS.join(", ")}` },
        { status: 400 }
      );
    }

    const { user, admin: supabase } = await createAuthorizedAdminContext();
    const askerId = user.id;

    const { data: q, error: qErr } = await supabase
      .from("thread_questions")
      .select("id, asker_id, status, ai_answer, ai_answer_rating")
      .eq("id", question_id)
      .eq("thread_id", thread_id)
      .single();

    if (qErr || !q) {
      return Response.json({ error: "Question not found" }, { status: 404 });
    }

    if (q.asker_id !== askerId) {
      return Response.json({ error: "Only the question asker can rate the answer" }, { status: 403 });
    }

    if (!q.ai_answer) {
      return Response.json(
        { error: "No AI answer to rate yet" },
        { status: 422 }
      );
    }

    console.log("[PATCH /rating] loaded question", {
      question_id,
      thread_id,
      status: q.status,
      current_rating: q.ai_answer_rating,
      has_ai_answer: Boolean(q.ai_answer),
      asker_id: q.asker_id,
    });

    if (q.ai_answer_rating !== "not_rated") {
      return Response.json(
        { error: "You have already rated this answer" },
        { status: 409 }
      );
    }

    const ratingValue = rating as AiAnswerRating;

    const update: Record<string, unknown> = {
      ai_answer_rating: ratingValue,
      updated_at:       new Date().toISOString(),
    };

    if (ratingValue === "unhelpful" && q.status === "ai_answered") {
      update.status = "escalated";
    }

    const { data: updated, error: updateErr } = await supabase
      .from("thread_questions")
      .update(update)
      .eq("id", question_id)
      .eq("asker_id", askerId)
      .select("id, status, ai_answer_rating, updated_at")
      .single();

    if (updateErr) throw new Error(updateErr.message);

    console.log("[PATCH /rating] rating updated", {
      question_id,
      thread_id,
      rating: ratingValue,
      escalated: ratingValue === "unhelpful" && q.status === "ai_answered",
      updated_status: updated.status,
    });

    return Response.json({
      ...updated,
      escalated: ratingValue === "unhelpful" && q.status === "ai_answered",
    });

  } catch (err) {
    console.error("[PATCH /rating]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}