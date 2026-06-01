import { NextRequest } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";

// GET /api/skillsets?q=(search by name (autocomplete))?category= — filter by category?limit=50  — default 50, max 100
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q        = searchParams.get("q")?.trim()        ?? null;
    const category = searchParams.get("category")?.trim() ?? null;
    const limit    = Math.min(parseInt(searchParams.get("limit") ?? "50"), 100);

    const authClient = await createClient();
    const { data: { user } } = await authClient.auth.getUser();
    // Use SSR client so DB RLS policies are enforced for public reads
    const supabase = authClient;

    let query = supabase
      .from("skillsets")
      .select("id, name, category, created_at")
      .order("name", { ascending: true })
      .limit(limit);

    if (q) query = query.ilike("name", `%${q}%`);
    if (category) query = query.eq("category", category);

    const { data, error } = await query;
    if (error) throw new Error(error.message);

    return Response.json({
      skillsets: data ?? [],
      total:     (data ?? []).length,
    });

  } catch (err) {
    console.error("[GET /api/skillsets]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}