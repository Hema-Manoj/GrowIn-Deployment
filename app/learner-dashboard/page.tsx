import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { UnifiedNavbar } from "@/components/UnifiedNavbar";
import GapConsensus from "@/components/threads/GapConsensus";
import LearnerRecommendations from "@/components/dashboard/LearnerRecommendations";
import NotificationWidget from "@/components/notifications/widget";

export default async function LearnerDashboardPage() {
  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect("/auth/login");
  }

  const userId = user.id;

  // 1. Fetch shared user identity details (including college_tier)
  const { data: userData } = await supabase
    .from("users")
    .select("name, avatar_url, college, college_tier, city")
    .eq("id", userId)
    .maybeSingle();

  // 2. Fetch Learner-specific isolated metadata
  const { data: learnerProfile } = await supabase
    .from("learner_profiles")
    .select("domain, target_role")
    .eq("user_id", userId)
    .maybeSingle();

  // 3. Fetch current aspiring role
  const { data: aspiringRole } = await supabase
    .from("roles")
    .select("title, company_type, location, description")
    .eq("user_id", userId)
    .eq("company", "(Aspiring)")
    .eq("status", "current")
    .maybeSingle();

  // 4. Fetch Learner-scoped skillsets
  const { data: learnerSkills } = await supabase
    .from("user_skillsets")
    .select(`
      proficiency,
      skillsets (
        name
      )
    `)
    .eq("user_id", userId)
    .eq("persona", "learner")
    .limit(8);

  // 5. Fetch user's bookmarked threads (Step 2.3)
  const { data: bookmarkedRows } = await supabase
    .from("bookmarks")
    .select(`
      thread_id,
      created_at,
      threads (
        id,
        title,
        company,
        role,
        domain
      )
    `)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(4);

  // 6. Fetch user's reacted threads (Step 2.3)
  const { data: reactedRows } = await supabase
    .from("reactions")
    .select(`
      thread_id,
      type,
      created_at,
      threads (
        id,
        title,
        company,
        role,
        domain
      )
    `)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(4);

  const userName = userData?.name || "Learner";

  return (
    <div className="min-h-screen bg-[#F7F6F3] dark:bg-[#0B1120] text-[#0F1720] dark:text-[#F3F4F6] font-sans selection:bg-[#E8F7F4] selection:text-[#0F8B7E] dark:selection:bg-[#0F8B7E]/30 dark:selection:text-[#34D399] transition-colors duration-300">
      <UnifiedNavbar />

      {/* Main Content Area */}
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 xl:px-10">
        <div className="grid gap-8 lg:grid-cols-[1fr_360px] items-start">
          
          {/* Left Column: Context Header, Gap Consensus, Recommendations */}
          <div className="space-y-8">
            
            {/* Dynamic Context Header */}
            <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-6 md:p-8 shadow-[0_8px_30px_rgba(0,0,0,0.02)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.15)] border border-[#E5E7EB] dark:border-[#334155] transition-all duration-300">
              <div className="flex flex-col md:flex-row gap-6 justify-between items-start md:items-center">
                <div className="space-y-2">
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-[#E8F7F4] dark:bg-[#0F8B7E]/20 text-[#0F8B7E] dark:text-[#34D399]">
                    ACTIVE PERSONA: LEARNER
                  </span>
                  <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-[#0F1720] dark:text-[#F3F4F6]">
                    {aspiringRole?.title || "Aspiring Developer"}
                  </h2>
                  <p className="text-[14px] text-[#6B7280] dark:text-[#9CA3AF] font-medium">
                    Targeting: <span className="text-[#0F1720] dark:text-white font-semibold">{learnerProfile?.target_role || "Dream Job"}</span> in <span className="text-[#0F1720] dark:text-white font-semibold">{learnerProfile?.domain || "General Domain"}</span>
                  </p>
                </div>

                {/* Profile Completion CTA */}
                <div className="flex gap-3 w-full md:w-auto">
                  <Link
                    href="/learner-profile"
                    className="flex-1 md:flex-none text-center px-5 py-2.5 rounded-full border border-[#E5E7EB] dark:border-[#334155] bg-[#F7F6F3] dark:bg-[#0F172A] text-xs font-bold text-[#0F1720] dark:text-[#F3F4F6] hover:bg-white dark:hover:bg-[#1E293B] transition-all shadow-sm"
                  >
                    Edit Profile
                  </Link>
                  <Link
                    href="/settings"
                    className="flex-1 md:flex-none text-center px-5 py-2.5 rounded-full bg-[#0F8B7E] hover:bg-[#0c7368] text-xs font-bold text-white transition-all shadow-sm"
                  >
                    Account Settings
                  </Link>
                </div>
              </div>

              {/* Active Skills List */}
              {learnerSkills && learnerSkills.length > 0 ? (
                <div className="flex flex-col gap-2 mt-6 pt-6 border-t border-[#E5E7EB] dark:border-[#334155]">
                  <span className="text-[11px] font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider">
                    My Declared Skills
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {learnerSkills.map((s: any) => (
                      <span
                        key={s.skillsets?.name}
                        className="px-3 py-1 rounded-full bg-[#F7F6F3] dark:bg-[#0F172A] border border-[#E5E7EB] dark:border-[#334155] text-xs font-semibold text-[#0F1720] dark:text-[#F3F4F6]"
                      >
                        {s.skillsets?.name} ({s.proficiency})
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="mt-6 pt-6 border-t border-[#E5E7EB] dark:border-[#334155]">
                  <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] italic">
                    No skills declared yet. Add them in your profile to customize your AI recommendations.
                  </p>
                </div>
              )}
            </div>

            {/* Gap Consensus synthesizer widget (Step 2.4) */}
            <GapConsensus
              targetRole={learnerProfile?.target_role || undefined}
              collegeTier={userData?.college_tier || undefined}
            />

            {/* Recommended Journeys Feed (Step 2.2) */}
            <LearnerRecommendations />

          </div>

          {/* Right Column: User Profile Summary & Bookmarks Feed (Step 2.3) */}
          <aside className="space-y-6">
            
            {/* Learner Profile Summary Card */}
            <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-6 shadow-[0_8px_30px_rgba(0,0,0,0.02)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.15)] border border-[#E5E7EB] dark:border-[#334155] text-center">
              <div className="flex flex-col items-center">
                {userData?.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={userData.avatar_url}
                    alt={userName}
                    className="w-20 h-20 rounded-full object-cover border-2 border-[#0F8B7E] shadow-inner mb-4"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-full bg-[#0F8B7E] text-white flex items-center justify-center text-xl font-bold uppercase tracking-wider mb-4 shadow-sm">
                    {userName.slice(0, 2)}
                  </div>
                )}
                
                <h3 className="text-lg font-bold text-[#0F1720] dark:text-white">
                  {userName}
                </h3>
                
                <div className="mt-2 text-xs font-semibold text-[#6B7280] dark:text-[#9CA3AF] space-y-1">
                  {userData?.college && <p>🎓 {userData.college}</p>}
                  {userData?.college_tier && (
                    <p className="text-[#0F8B7E] dark:text-[#34D399]">
                      🏷️ {userData.college_tier.toUpperCase()} institution
                    </p>
                  )}
                  {userData?.city && <p>📍 {userData.city}</p>}
                </div>
              </div>
            </div>

            {/* Notifications Widget */}
            <div>
              <NotificationWidget />
            </div>

            {/* Bookmarked & Reacted Threads Activity Feed */}
            <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-6 shadow-[0_8px_30px_rgba(0,0,0,0.02)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.15)] border border-[#E5E7EB] dark:border-[#334155] space-y-6">
              
              {/* Bookmarks Section */}
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-[#E5E7EB] dark:border-[#334155] pb-2">
                  <h4 className="text-sm font-bold text-[#0F1720] dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                    🔖 Bookmarks
                  </h4>
                  <span className="text-[10px] font-bold bg-[#E8F7F4] dark:bg-[#0F8B7E]/20 text-[#0F8B7E] px-2 py-0.5 rounded-full">
                    {bookmarkedRows?.length || 0} saved
                  </span>
                </div>

                {bookmarkedRows && bookmarkedRows.length > 0 ? (
                  <div className="space-y-3">
                    {bookmarkedRows.map((bm: any) => {
                      const thread = Array.isArray(bm.threads) ? bm.threads[0] : bm.threads;
                      if (!thread) return null;
                      return (
                        <Link
                          key={bm.thread_id}
                          href={`/thread/${thread.id}`}
                          className="block p-3 rounded-2xl bg-[#F7F6F3] dark:bg-[#0F172A] border border-[#E5E7EB] dark:border-[#334155] hover:border-[#0F8B7E]/40 hover:bg-white dark:hover:bg-[#1E293B] transition-all group"
                        >
                          <p className="text-xs font-bold text-[#0F1720] dark:text-white group-hover:text-[#0F8B7E] line-clamp-1">
                            {thread.title}
                          </p>
                          <p className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF] mt-1">
                            {thread.role} {thread.company && `at ${thread.company}`}
                          </p>
                        </Link>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] italic text-center py-2">
                    No bookmarked journeys yet.
                  </p>
                )}
              </div>

              {/* Reactions Section */}
              <div className="space-y-4 pt-4 border-t border-[#E5E7EB] dark:border-[#334155]">
                <div className="flex items-center justify-between border-b border-[#E5E7EB] dark:border-[#334155] pb-2">
                  <h4 className="text-sm font-bold text-[#0F1720] dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                    ✨ Recent Interactions
                  </h4>
                </div>

                {reactedRows && reactedRows.length > 0 ? (
                  <div className="space-y-3">
                    {reactedRows.map((rx: any) => {
                      const thread = Array.isArray(rx.threads) ? rx.threads[0] : rx.threads;
                      if (!thread) return null;
                      
                      // Map emoji based on reaction type
                      const emojis: Record<string, string> = {
                        like: "👍",
                        insightful: "💡",
                        relatable: "🤝",
                        saved_my_day: "❤️",
                        must_read: "🔥",
                      };
                      const emoji = emojis[rx.type] || "✨";

                      return (
                        <Link
                          key={rx.thread_id}
                          href={`/thread/${thread.id}`}
                          className="block p-3 rounded-2xl bg-[#F7F6F3] dark:bg-[#0F172A] border border-[#E5E7EB] dark:border-[#334155] hover:border-[#0F8B7E]/40 hover:bg-white dark:hover:bg-[#1E293B] transition-all group"
                        >
                          <div className="flex items-start gap-2">
                            <span className="text-xs mt-0.5">{emoji}</span>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold text-[#0F1720] dark:text-white group-hover:text-[#0F8B7E] line-clamp-1">
                                {thread.title}
                              </p>
                              <p className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
                                Reacted with {rx.type.replace(/_/g, " ")}
                              </p>
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] italic text-center py-2">
                    No recent reactions.
                  </p>
                )}
              </div>

            </div>

          </aside>

        </div>
      </main>
    </div>
  );
}


