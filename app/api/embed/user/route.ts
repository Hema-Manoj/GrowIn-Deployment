import { callEdgeFunction } from "@/lib/supabase/edgefn";
import { createAuthorizedAdminContext } from "@/lib/supabase/server";

export async function POST(req: Request) {
  try {
    await createAuthorizedAdminContext();
  } catch {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { user_id, force } = await req.json();
  if (!user_id) {
    return Response.json({ error: "user_id required" }, { status: 400 });
  }
  try {
    const data = await callEdgeFunction("embed_user_context", { user_id, force: force ?? false });
    return Response.json(data);
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}