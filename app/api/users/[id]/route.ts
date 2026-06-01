import { NextRequest } from "next/server";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { mapProfileThreadCards, PioneerPublicProfile, UserSkill } from "@/lib/profile";
import { ReactionType } from "@/app/api/discover/discover";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = createAdminClient();
    const authClient = await createClient();
    const {
      data: { user },
    } = await authClient.auth.getUser();
    const callerId = user?.id ?? null;

    const { data: profile, error: profileErr } = await supabase
      .from("users")
      .select(
        `id, name, avatar_url, role, college, college_tier, city,
         domain, target_role, pioneer_score, created_at`
      )
      .eq("id", id)
      .single();

      if (profileErr || !profile) {
      return Response.json({ error: "User not found " }, { status: 404 });
      }

      const { data: userSkills, error: userSkillsErr } = await supabase
        .from("user_skillsets")
        .select("*")
        .eq("user_id", id);

      if (userSkillsErr) {
        return Response.json({ error: "User skills not found "}, { status: 404 });
      }

      const user_skills: UserSkill[] = Array.isArray(userSkills) ? userSkills : [];

    const [
      threadsRes,
      followerRes,
      followingRes,
      isFollowingRes,
    ] = await Promise.all([
      supabase
        .from("threads")
        .select(
          `id, title, company, role, target_role, domain,
          college_tier, timeline_months, thread_score, freshness, published_at`
        )
        .eq("pioneer_id", id)
        .eq("status", "published")
        .eq("is_visible", true)
        .order("published_at", { ascending: false }),

      supabase
        .from("follows")
        .select("id", { count: "exact", head: true })
        .eq("pioneer_id", id),

      supabase
        .from("follows")
        .select("id", { count: "exact", head: true })
        .eq("follower_id", id),

      callerId
        ? supabase
            .from("follows")
            .select("id", { count: "exact", head: true })
            .eq("follower_id", callerId)
            .eq("pioneer_id", id)
        : Promise.resolve({ count: 0, error: null }),
    ]);

    if (threadsRes.error) throw new Error(threadsRes.error.message);

    const threads = Array.isArray(threadsRes.data) ? threadsRes.data : [];
    const threadIds  = threads.map((t) => t.id);
    const isFollowing = callerId ? (isFollowingRes.count ?? 0) > 0 : false;

    let previews:     { thread_id: string; thread_preview: string }[]              = [];
    let allReactions: { thread_id: string; type: ReactionType }[]                 = [];
    let allBookmarks: { thread_id: string }[]                                     = [];
    let allQuestions: { thread_id: string }[]                                     = [];
    let skillsets:    { thread_id: string; skillsets: { name: string }[] | null }[] = [];

    if (threadIds.length > 0) {
      const [previewsRes, reactionsRes, bookmarksRes, questionsRes, skillsetsRes] =
        await Promise.all([
          supabase
            .from("thread_sections")
            .select("thread_id, content, order_index")
            .in("thread_id", threadIds)
            .order("order_index", { ascending: true }),

          supabase
            .from("reactions")
            .select("thread_id, type")
            .in("thread_id", threadIds),

          supabase
            .from("bookmarks")
            .select("thread_id")
            .in("thread_id", threadIds),

          supabase
            .from("thread_questions")
            .select("thread_id")
            .in("thread_id", threadIds),

          supabase
            .from("thread_skillsets")
            .select("thread_id, skillsets(name)")
            .in("thread_id", threadIds),
        ]);

      const previewMap = new Map<string, string>();
      for (const s of (previewsRes.data ?? []).sort(
        (a, b) => a.order_index - b.order_index
      )) {
        if (!previewMap.has(s.thread_id) && s.content?.trim()) {
          previewMap.set(
            s.thread_id,
            s.content.trim().slice(0, 150) + (s.content.length > 150 ? "…" : "")
          );
        }
      }
      previews     = Array.from(previewMap.entries()).map(
        ([thread_id, thread_preview]) => ({ thread_id, thread_preview })
      );
      allReactions = (reactionsRes.data ?? []) as { thread_id: string; type: ReactionType }[];
      allBookmarks = bookmarksRes.data ?? [];
      allQuestions = questionsRes.data ?? [];
      skillsets    = (skillsetsRes.data ?? []) as {
        thread_id: string; skillsets: { name: string }[] | null;
      }[];
    }

    const transformedSkillsets = (skillsets?? []).map((item) => ({
    thread_id: item.thread_id,
    skillsets: item.skillsets
    ? { name: item.skillsets.map((s) => s.name) }
    : null,
    }));

    const threadCards = mapProfileThreadCards(
      threads,
      previews,
      allReactions,
      allBookmarks,
      allQuestions,
      transformedSkillsets
    );

    const response: PioneerPublicProfile = {
      id:              profile.id,
      name:            profile.name,
      avatar_url:      profile.avatar_url,
      role:            profile.role,
      college:         profile.college,
      college_tier:    profile.college_tier,
      city:            profile.city,
      domain:          profile.domain,
      target_role:     profile.target_role,
      pioneer_score:   Number(profile.pioneer_score),
      created_at:      profile.created_at,
      user_skills:     user_skills??[],
      follower_count:  followerRes.count  ?? 0,
      following_count: followingRes.count ?? 0,
      thread_count:    threads.length,
      is_following:    isFollowing,
      threads:         threadCards,
    };

    return Response.json(response);
  } catch (err) {
    console.error("[GET /api/users/[id]]", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}