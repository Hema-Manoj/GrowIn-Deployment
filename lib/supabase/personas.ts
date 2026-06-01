import { SupabaseClient } from "@supabase/supabase-js";

/**
 * Checks if a user has a Learner profile row in learner_profiles.
 */
export async function hasLearnerPersona(
  supabase: SupabaseClient,
  userId: string
): Promise<boolean> {
  const { data, error } = await supabase
    .from("learner_profiles")
    .select("user_id")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error("[personas] Error checking learner profile existence:", error);
    return false;
  }
  return !!data;
}

/**
 * Checks if a user has a Pioneer profile row in pioneer_profiles.
 */
export async function hasPioneerPersona(
  supabase: SupabaseClient,
  userId: string
): Promise<boolean> {
  const { data, error } = await supabase
    .from("pioneer_profiles")
    .select("user_id")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error("[personas] Error checking pioneer profile existence:", error);
    return false;
  }
  return !!data;
}

/**
 * Gets all available profiles for a user.
 */
export async function getAvailablePersonas(
  supabase: SupabaseClient,
  userId: string
): Promise<{ learner: boolean; pioneer: boolean }> {
  const [learner, pioneer] = await Promise.all([
    hasLearnerPersona(supabase, userId),
    hasPioneerPersona(supabase, userId),
  ]);
  return { learner, pioneer };
}

/**
 * Resolves the active persona client-side by parsing document.cookie.
 * Falls back to 'learner' if cookie is missing or invalid.
 */
export function getActivePersonaClient(): "learner" | "pioneer" {
  if (typeof document === "undefined") return "learner";
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith("growin_active_persona="));
  if (!match) return "learner";
  const val = match.split("=")[1];
  return val === "pioneer" ? "pioneer" : "learner";
}
