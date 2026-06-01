import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  const user_id = req.nextUrl.searchParams.get("user_id");

  if (!user_id) {
    return NextResponse.json({ success: false, error: "user_id is required" }, { status: 400 });
  }

  const supabase = await createClient();

  // Total score from users table
  const { data: user, error: userErr } = await supabase
    .from("users")
    .select("pioneer_score")
    .eq("id", user_id)
    .single();

  if (userErr) {
    return NextResponse.json({ success: false, error: userErr.message }, { status: 404 });
  }

  // Per-event breakdown from ledger
  const { data: ledger, error: ledgerErr } = await supabase
    .from("pioneer_scores")
    .select("event_type, delta")
    .eq("user_id", user_id);

  if (ledgerErr) {
    return NextResponse.json({ success: false, error: ledgerErr.message }, { status: 500 });
  }

  // Aggregate by event type
  const breakdown: Record<string, number> = {};
  for (const row of ledger ?? []) {
    breakdown[row.event_type] = (breakdown[row.event_type] ?? 0) + row.delta;
  }

  return NextResponse.json({
    success: true,
    score: user.pioneer_score ?? 0,
    breakdown: {
      thread_published:  breakdown["thread_published"]  ?? 0,
      question_answered: breakdown["question_answered"] ?? 0,
      reaction_received: breakdown["reaction_received"] ?? 0,
      follower_gained:   breakdown["follower_gained"]   ?? 0,
      thread_bookmarked: breakdown["thread_bookmarked"] ?? 0,
    },
  });
}
