import { NextRequest } from "next/server";
import { createAuthorizedAdminContext } from "@/lib/supabase/server";

const VALID_TYPES = [
  "like",
  "insightful",
  "relatable",
  "saved_my_day",
  "must_read",
] as const;

type ReactionType = (typeof VALID_TYPES)[number];

function isValidType(t: unknown): t is ReactionType {
  return VALID_TYPES.includes(t as ReactionType);
}

export async function POST(req: NextRequest) {
  try {
    const { thread_id, type } = await req.json();

    if (!thread_id) {
      return Response.json({ error: "thread_id is required" }, { status: 400 });
    }
    if (typeof thread_id !== 'string' || !/^[0-9a-fA-F-]{36}$/.test(thread_id)) {
      return Response.json({ error: "thread_id must be a valid UUID" }, { status: 400 });
    }
    if (!isValidType(type)) {
      return Response.json(
        { error: `type must be one of: ${VALID_TYPES.join(", ")}` },
        { status: 400 }
      );
    }

    const { user, admin: supabase } = await createAuthorizedAdminContext();

    const { error } = await supabase
      .from("reactions")
      .insert({ user_id: user.id, thread_id, type })

    if (error) {
      if (error.code === "23505") {
        return Response.json({ success: true, already_existed: true });
      }
      throw new Error(error.message);
    }

    return Response.json({ success: true, already_existed: false });
  } catch (err) {
    console.error("[POST /api/reactions]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { thread_id, type } = await req.json();

    if (!thread_id) {
      return Response.json({ error: "thread_id is required" }, { status: 400 });
    }
    if (typeof thread_id !== 'string' || !/^[0-9a-fA-F-]{36}$/.test(thread_id)) {
      return Response.json({ error: "thread_id must be a valid UUID" }, { status: 400 });
    }
    if (!isValidType(type)) {
      return Response.json(
        { error: `type must be one of: ${VALID_TYPES.join(", ")}` },
        { status: 400 }
      );
    }

    const { user, admin: supabase } = await createAuthorizedAdminContext();

    const { error } = await supabase
      .from("reactions")
      .delete()
      .eq("user_id", user.id)
      .eq("thread_id", thread_id)
      .eq("type", type);

    if (error) throw new Error(error.message);

    return Response.json({ success: true });
  } catch (err) {
    console.error("[DELETE /api/reactions]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}