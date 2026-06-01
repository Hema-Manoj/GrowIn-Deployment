import { NextRequest }  from "next/server";
import { createClient, createAdminClient, createAuthorizedAdminContext, triggerAIAnswer } from "@/lib/supabase/server";

type Params = { params: Promise<{ thread_id: string }> };

type QuestionStatus =
  | "pending" | "ai_answered" | "escalated"
  | "answered" | "closed";

const VALID_STATUSES: QuestionStatus[] = [
  "pending", "ai_answered", "escalated", "answered", "closed",
];

//GET /api/threads/[thread_id]/questions
export async function GET(req: NextRequest, { params }: Params) {
  try {
    const { thread_id }   = await params;
    const { searchParams } = new URL(req.url);

    const status = searchParams.get("status") as QuestionStatus | null;
    const sort   = searchParams.get("sort") === "oldest" ? true : false; // ascending?
    const limit  = Math.min(parseInt(searchParams.get("limit")  ?? "20"), 50);
    const offset = Math.max(parseInt(searchParams.get("offset") ?? "0"),   0);

    if (status && !VALID_STATUSES.includes(status)) {
      return Response.json(
        { error: `status must be one of: ${VALID_STATUSES.join(", ")}` },
        { status: 400 }
      );
    }

    const authClient = await createClient();
    const { data: { user } } = await authClient.auth.getUser();
    const callerId = user?.id ?? null;
    const supabase = createAdminClient();

    const { data: thread, error: threadErr } = await supabase
      .from("threads")
      .select("id, pioneer_id, status, is_visible")
      .eq("id", thread_id)
      .single();

    if (threadErr || !thread) {
      return Response.json({ error: "Thread not found" }, { status: 404 });
    }

    const isPioneer = callerId === thread.pioneer_id;

    // Visibility rules:
    // - Pioneer always sees questions
    // - If thread is unpublished: non-pioneers see nothing
    // - If thread is published but not visible: non-pioneers only see their own questions
    // - If thread is published and visible: non-pioneers see answered questions and their own
    if (!isPioneer) {
      if (thread.status !== "published") {
        return Response.json({ error: "Thread not found" }, { status: 404 });
      }
      // at this point thread.status === 'published'
      // if it's not visible, non-pioneers may only see their own questions
    }

    let query = supabase
      .from("thread_questions")
      .select(`
        id, thread_id, asker_id, question,
        ai_answer, pioneer_answer,
        status, ai_answer_rating,
        created_at, updated_at, pioneer_answered_at,
        answer_embedded_at,
        users!asker_id ( id, name, avatar_url )
      `)
      .eq("thread_id", thread_id)
      .order("created_at", { ascending: sort })
      .range(offset, offset + limit - 1);

    if (status) query = query.eq("status", status);

    // Apply visibility filters
    if (!isPioneer) {
      // thread must be published here (enforced above)
      if (!thread.is_visible) {
        if (!callerId) return Response.json({ error: "Thread not found" }, { status: 404 });
        query = query.eq("asker_id", callerId);
      } else {
        // published & visible
        if (callerId) {
          query = query.or(
            `status.in.(ai_answered,answered,closed),asker_id.eq.${callerId}`
          );
        } else {
          query = query.in("status", ["ai_answered", "answered", "closed"]);
        }
      }
    }

    const { data: questions, error: qErr } = await query;
    if (qErr) throw new Error(qErr.message);

    // Self-healing: If any retrieved question is still 'pending' but has an ai_answer,
    // heal its status in both the database and response on-the-fly.
    const healedQuestions = await Promise.all(
      (questions ?? []).map(async (q) => {
        if (q.status === "pending" && q.ai_answer && q.ai_answer.trim()) {
          console.log(`[Self-Healing] Healing pending question ${q.id} to ai_answered status.`);
          const { error: healErr } = await supabase
            .from("thread_questions")
            .update({ status: "ai_answered" })
            .eq("id", q.id);
          if (!healErr) {
            q.status = "ai_answered";
          } else {
            console.error(`[Self-Healing] Failed to update status for question ${q.id}:`, healErr.message);
          }
        }
        return q;
      })
    );

    const shaped = healedQuestions.map((q) => ({
      id:                  q.id,
      thread_id:           q.thread_id,
      question:            q.question,
      ai_answer:           q.ai_answer,
      pioneer_answer:      q.pioneer_answer,
      status:              q.status as QuestionStatus,
      ai_answer_rating:    q.ai_answer_rating,
      created_at:          q.created_at,
      updated_at:          q.updated_at,
      pioneer_answered_at: q.pioneer_answered_at,
      answer_embedded_at:  q.answer_embedded_at,
      askers: Array.isArray(q.users)
        ? (q.users as { id: string; name: string; avatar_url: string | null }[]).map((u) => ({
      id: u.id,
      name: u.name,
      avatar_url: u.avatar_url ?? null,
      }))
        : q.users
        ? [{
            id: (q.users as { id: string; name: string; avatar_url: string | null }).id,
            name: (q.users as { id: string; name: string; avatar_url: string | null }).name,
            avatar_url: (q.users as { id: string; name: string; avatar_url: string | null }).avatar_url ?? null,
          }]
        : [],
      is_own:     callerId === q.asker_id,
      can_answer: isPioneer,
    }));

    return Response.json({
      questions: shaped,
      total:     shaped.length,
      thread_id,
      is_pioneer: isPioneer,
    });

  } catch (err) {
    console.error("[GET /questions]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}

//POST /api/threads/[thread_id]/questions
export async function POST(req: NextRequest, { params }: Params) {
  try {
    const { thread_id } = await params;
    const body = await req.json();
    const { question } = body as { question?: string; user_id?: string };

    console.log("[POST /questions] incoming request", {
      thread_id,
      has_question: Boolean(question?.trim()),
      user_id: body.user_id ?? null,
    });

    if (!question?.trim()) {
      return Response.json({ error: "question is required" }, { status: 400 });
    }
    if (question.trim().length < 10) {
      return Response.json(
        { error: "question must be at least 10 characters" },
        { status: 400 }
      );
    }
    if (question.trim().length > 500) {
      return Response.json(
        { error: "question must be under 500 characters" },
        { status: 400 }
      );
    }

    const { user, admin: supabase } = await createAuthorizedAdminContext();
    const userId = user.id;

    const { data: thread, error: threadErr } = await supabase
      .from("threads")
      .select("id, pioneer_id, status, is_visible")
      .eq("id", thread_id)
      .single();

    if (threadErr || !thread) {
      return Response.json({ error: "Thread not found" }, { status: 404 });
    }
    if (thread.status !== "published" || !thread.is_visible) {
      return Response.json({ error: "Thread is not published" }, { status: 400 });
    }
    if (thread.pioneer_id === userId) {
      return Response.json(
        { error: "Pioneers cannot ask questions on their own threads" },
        { status: 400 }
      );
    }

    console.log("[POST /questions] creating question", {
      thread_id,
      user_id: userId,
      question_preview: body.question.trim().slice(0, 80),
    });

    const { data: newQ, error: insertErr } = await supabase
      .from("thread_questions")
      .insert({
        thread_id,
        asker_id: userId,
        question: body.question.trim(),
      })
      .select("id, question, status, created_at")
      .single();

    if (insertErr) throw new Error(insertErr.message);

    console.log("[POST /questions] question created", {
      question_id: newQ.id,
      thread_id,
      status: newQ.status,
    });

    console.log("[POST /questions] triggering AI answer", {
      question_id: newQ.id,
      thread_id,
    });

    triggerAIAnswer(newQ.id)
      .then(async () => {
        console.log("[POST /questions] AI trigger completed, fetching answer for notification...", {
          question_id: newQ.id,
          thread_id,
        });
        try {
          const supabaseAdmin = createAdminClient();
          const { data: qData, error: qError } = await supabaseAdmin
            .from("thread_questions")
            .select("id, question, ai_answer, asker_id")
            .eq("id", newQ.id)
            .maybeSingle();

          if (qError) {
            console.error("[POST /questions] failed to fetch question details for AI notification:", qError.message);
            return;
          }

          if (qData && qData.ai_answer) {
            const { error: notifErr } = await supabaseAdmin
              .from("notifications")
              .insert({
                user_id: qData.asker_id,
                actor_id: null,
                type: "comment_reply",
                reference_id: thread_id,
                payload: {
                  thread_id,
                  question_id: newQ.id,
                  question: qData.question,
                  ai_answer: qData.ai_answer,
                  answer: qData.ai_answer,
                  is_ai: true
                }
              });

            if (notifErr) {
              console.error("[POST /questions] failed to create AI answer notification:", notifErr.message);
            } else {
              console.log("[POST /questions] AI answer notification created successfully!");
            }
          }
        } catch (enrichErr) {
          console.error("[POST /questions] failed to enrich AI notification:", enrichErr);
        }
      })
      .catch((err) =>
        console.error("[POST /questions] ai_answer failed:", {
          question_id: newQ.id,
          thread_id,
          error: err instanceof Error ? err.message : err,
        })
      );

    return Response.json({
      ...newQ,
      is_own:     true,
      can_answer: false,
    }, { status: 201 });

  } catch (err) {
    console.error("[POST/questions]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}