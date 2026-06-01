import { NextRequest, NextResponse } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized. Please log in." },
        { status: 401 }
      );
    }

    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 }
      );
    }

    const { persona } = body;
    if (persona !== "learner" && persona !== "pioneer") {
      return NextResponse.json(
        { error: "Invalid persona. Must be 'learner' or 'pioneer'." },
        { status: 400 }
      );
    }

    // Verify that user actually has this profile before switching
    const admin = createAdminClient();
    const table = persona === "learner" ? "learner_profiles" : "pioneer_profiles";
    
    const { data: profile, error: profileError } = await admin
      .from(table)
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (profileError || !profile) {
      return NextResponse.json(
        { error: `${persona.charAt(0).toUpperCase() + persona.slice(1)} profile does not exist. Please complete onboarding first.` },
        { status: 400 }
      );
    }

    const response = NextResponse.json({ success: true });
    response.cookies.set("growin_active_persona", persona, {
      path: "/",
      httpOnly: false,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });

    return response;
  } catch (err) {
    console.error("[switch-persona] unexpected error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "An unexpected error occurred.",
      },
      { status: 500 }
    );
  }
}
