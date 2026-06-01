import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

export async function proxy(req: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: req.headers,
    },
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return req.cookies.get(name)?.value;
        },

        set(name: string, value: string, options: any) {
          req.cookies.set({
            name,
            value,
            ...options,
          });

          response = NextResponse.next({
            request: {
              headers: req.headers,
            },
          });

          response.cookies.set({
            name,
            value,
            ...options,
          });
        },

        remove(name: string, options: any) {
          req.cookies.set({
            name,
            value: "",
            ...options,
          });

          response = NextResponse.next({
            request: {
              headers: req.headers,
            },
          });

          response.cookies.set({
            name,
            value: "",
            ...options,
          });
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = req.nextUrl.pathname;

  const protectedRoutes = [
    "/learner-dashboard",
    "/pioneer-dashboard",
    "/profile",
    "/settings",
    "/edit-profile",
  ];

  const isProtected = protectedRoutes.some((route) =>
    pathname.startsWith(route)
  );

  if (isProtected && !user) {
    return NextResponse.redirect(new URL("/auth/login", req.url));
  }

  if (user) {
    // Resolve active persona context from the cookie
    let activePersona: string = req.cookies.get("growin_active_persona")?.value || "";
    
    // Self-healing fallback: If cookie is missing or invalid, check profile table presence
    if (!activePersona || (activePersona !== "learner" && activePersona !== "pioneer")) {
      const [learnerRes, pioneerRes] = await Promise.all([
        supabase.from("learner_profiles").select("user_id").eq("user_id", user.id).maybeSingle(),
        supabase.from("pioneer_profiles").select("user_id").eq("user_id", user.id).maybeSingle(),
      ]);

      if (learnerRes.data && !pioneerRes.data) {
        activePersona = "learner";
      } else if (pioneerRes.data && !learnerRes.data) {
        activePersona = "pioneer";
      } else {
        // Fall back to the baseline users table role
        const { data: profile } = await supabase
          .from("users")
          .select("role")
          .eq("id", user.id)
          .single();
        activePersona = profile?.role || "learner";
      }

      // Write healed cookie to the response layer
      response.cookies.set("growin_active_persona", activePersona, {
        path: "/",
        httpOnly: false,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
      });
    }

    if (
      pathname.startsWith("/learner-dashboard") &&
      activePersona !== "learner"
    ) {
      return NextResponse.redirect(new URL("/pioneer-dashboard", req.url));
    }

    if (
      pathname.startsWith("/pioneer-dashboard") &&
      activePersona !== "pioneer"
    ) {
      return NextResponse.redirect(new URL("/learner-dashboard", req.url));
    }
  }

  return response;
}

export const config = {
  matcher: [
      "/learner-dashboard/:path*",
      "/pioneer-dashboard/:path*",
      "/profile/:path*",
      "/settings/:path*",
      "/edit-profile/:path*",
      "/select-role",
      "/onboarding/:path*",
  ],
};