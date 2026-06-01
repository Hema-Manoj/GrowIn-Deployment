import { NextRequest } from "next/server";
import { createAuthorizedAdminContext } from "@/lib/supabase/server";
import { callEdgeFunction } from "@/lib/supabase/server";
import { PatchProfileBody, PATCHABLE_FIELDS, UserProfile } from "@/lib/profile";

// GET /api/users/me
export async function GET() {
  try {
    const { user, admin: supabase } = await createAuthorizedAdminContext();

    const [profileRes, followerRes, followingRes, threadRes] = await Promise.all([
      supabase
        .from("users")
        .select(
          `id, name, avatar_url, role, college, college_tier, city,domain, target_role, recruiter_visible, pioneer_score, created_at,
           user_skillsets (
                id,
                skillset_id,
                proficiency,
                source,
                created_at,
                skillsets ( name, category )
           ),
           roles (
                id,
                title,
                company,
                company_type,
                domain,
                location,
                employment_type,
                status,
                start_date,
                end_date,
                description,
             target_next_role,
             gap_cache_id,
                created_at,
                updated_at,
      role_skillsets (
        id,
        skillset_id,
        source,
        proficiency,
        skillsets ( name )
      )
       )`
        )
        .eq("id", user.id)
        .maybeSingle(),

      supabase
        .from("follows")
        .select("id", { count: "exact", head: true })
        .eq("pioneer_id", user.id),

      supabase
        .from("follows")
        .select("id", { count: "exact", head: true })
        .eq("follower_id", user.id),

      supabase
        .from("threads")
        .select("id", { count: "exact", head: true })
        .eq("pioneer_id", user.id)
        .eq("status", "published")
        .eq("is_visible", true),
    ]);

    if (profileRes.error) throw new Error(profileRes.error.message);

    if (!profileRes.data) {
      return Response.json(
        { error: `Profile row not found for user ${user.id}. The auth user exists, but public.users has no matching row.` },
        { status: 404 }
      );
    }

    const profile = profileRes.data;
    const response: UserProfile = {
      id:                    profile.id,
      name:                  profile.name,
      avatar_url:            profile.avatar_url,
      role:                  profile.role,
      college:               profile.college,
      college_tier:          profile.college_tier,
      city:                  profile.city,
      domain:                profile.domain,
      target_role:           profile.target_role,
      recruiter_visible:     profile.recruiter_visible,
      pioneer_score:         Number(profile.pioneer_score),
      created_at:            profile.created_at,
      follower_count:        followerRes.count ?? 0,
      following_count:       followingRes.count ?? 0,
      thread_count:          threadRes.count ?? 0,
      user_skills: (profile.user_skillsets ?? []).flatMap((us) =>
  (Array.isArray(us.skillsets) ? us.skillsets : us.skillsets ? [us.skillsets] : []).map((skillset) => ({
    id: us.id,
    skillset_id: us.skillset_id,
    name: skillset.name ?? "",
    category: skillset.category ?? null,
    proficiency: us.proficiency ?? null,
    source: us.source,
    created_at: us.created_at,
  }))
),
      user_roles: profile.roles?.map((r) => ({
  id:               r.id,
  title:            r.title,
  company:          r.company,
  company_type:     r.company_type ?? null,
  domain:           r.domain ?? null,
  location:         r.location ?? null,
  employment_type:  r.employment_type,
  status:           r.status,
  start_date:       r.start_date,
  end_date:         r.end_date ?? null,
  description:      r.description ?? null,
  target_next_role: r.target_next_role ?? null,
  gap_cache_id:     r.gap_cache_id ?? null,
  created_at:       r.created_at,
  updated_at:       r.updated_at,
  skills: (r.role_skillsets ?? []).flatMap((rs) =>
  (Array.isArray(rs.skillsets) ? rs.skillsets : rs.skillsets ? [rs.skillsets] : []).map((skillset) => ({
    id: rs.id,
    skillset_id: rs.skillset_id,
    name: skillset.name ?? "",
    source: rs.source,
    proficiency: rs.proficiency ?? null,
  }))
) ?? [],
})) ?? [],
    };

    return Response.json(response);
  } catch (err) {
    console.error("[GET /api/users/me]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}

// PATCH /api/users/me
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();

    const { user, admin: supabase } = await createAuthorizedAdminContext();

    const update: Partial<PatchProfileBody> = {};
    for (const key of PATCHABLE_FIELDS) {
      if (key in body) {
        (update as Record<string, unknown>)[key] = body[key];
      }
    }

    if (Object.keys(update).length === 0) {
      return Response.json(
        { error: "No patchable fields provided" },
        { status: 400 }
      );
    }

    if (update.college_tier !== undefined && update.college_tier !== null) {
      if (!["tier1", "tier2", "tier3"].includes(update.college_tier)) {
        return Response.json(
          { error: "college_tier must be tier1, tier2, or tier3" },
          { status: 400 }
        );
      }
    }

    const { data, error } = await supabase
      .from("users")
      .update(update)
      .eq("id", user.id)
      .select(
        "id, name, avatar_url, role, college, college_tier, city, " +
        "domain, target_role, recruiter_visible, pioneer_score, " +
        "context_embedding_stale, goal_embedding_stale, created_at"
      )
      .single();

    if (error) throw new Error(error.message);

    const roleType = (data as { role?: "learner" | "pioneer" }).role ?? "learner";
    const profileUpdate: Record<string, unknown> = {};

    if ("domain" in update) {
      profileUpdate.domain = update.domain ?? null;
    }
    if (roleType === "learner" && "target_role" in update) {
      profileUpdate.target_role = update.target_role ?? null;
    }

    if (Object.keys(profileUpdate).length > 0) {
      const profileTable = roleType === "learner" ? "learner_profiles" : "pioneer_profiles";
      const { error: profileSyncError } = await supabase
        .from(profileTable)
        .update(profileUpdate)
        .eq("user_id", user.id);

      if (profileSyncError) {
        throw new Error(`Failed to sync ${profileTable}: ${profileSyncError.message}`);
      }
    }

    // If profile fields that affect embeddings changed, mark user embeddings stale
    const shouldMarkContext = Object.keys(update).length > 0;
    const shouldMarkGoal = Object.keys(update).some((k) => k === "target_role" || k === "domain");

    try {
      if (shouldMarkContext) {
        await supabase
          .from("users")
          .update({ context_embedding_stale: true })
          .eq("id", user.id);
      }
      if (shouldMarkGoal) {
        await supabase
          .from("users")
          .update({ goal_embedding_stale: true })
          .eq("id", user.id);
      }
    } catch (e) {
      console.error("[PATCH /api/users/me] failed to mark embeddings stale", e);
    }

    // trigger immediate embedding refresh for lower latency
    try {
      await callEdgeFunction("embed_user_context", { user_id: user.id, force: true }, `[embed_user_context] ${user.id}`);
    } catch (e) {
      console.error("[PATCH /api/users/me] failed to call embed_user_context", e);
    }

    return Response.json(data);
  } catch (err) {
    console.error("[PATCH /api/users/me]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}