import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const VALID_TYPES = ["follow", "reaction", "pioneer_reply", "question_answered", "thread_match"] as const;
type NotificationType = (typeof VALID_TYPES)[number];

interface NotifyBody {
  user_id: string;
  type: NotificationType;
  title: string;
  body?: string;
  related_thread_id?: string;
  related_question_id?: string;
}

export async function POST(req: NextRequest) {
  let payload: NotifyBody;

  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON" }, { status: 400 });
  }

  const { user_id, type, title, body, related_thread_id, related_question_id } = payload;

  if (!user_id || !type || !title) {
    return NextResponse.json(
      { success: false, error: "user_id, type, and title are required" },
      { status: 400 }
    );
  }

  if (!VALID_TYPES.includes(type)) {
    return NextResponse.json(
      { success: false, error: `type must be one of: ${VALID_TYPES.join(", ")}` },
      { status: 400 }
    );
  }

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("notifications")
    .insert({
      user_id,
      type,
      title,
      body: body ?? null,
      related_thread_id: related_thread_id ?? null,
      related_question_id: related_question_id ?? null,
      is_read: false,
    })
    .select()
    .single();

  if (error) {
    console.error("[notify] Supabase error:", error.message);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, notification: data }, { status: 201 });
}
