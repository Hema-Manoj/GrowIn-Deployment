import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { UnifiedNavbar } from "@/components/UnifiedNavbar";
import PioneerThreads from "@/components/dashboard/PioneerThreads";
import PioneerScoreWidget from "@/components/dashboard/PioneerScoreWidget";
import NotificationWidget from "@/components/notifications/widget";

export default async function PioneerDashboardPage() {
  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect("/auth/login");
  }

  const userId = user.id;

  // 1. Fetch shared user identity details
  const { data: userData } = await supabase
    .from("users")
    .select("name, avatar_url, college, city")
    .eq("id", userId)
    .maybeSingle();

  // 2. Fetch Pioneer-specific isolated metadata
  const { data: pioneerProfile } = await supabase
    .from("pioneer_profiles")
    .select("domain")
    .eq("user_id", userId)
    .maybeSingle();

  // 3. Fetch current professional role
  const { data: currentRole } = await supabase
    .from("roles")
    .select("title, company, location, description")
    .eq("user_id", userId)
    .neq("company", "(Aspiring)")
    .eq("status", "current")
    .maybeSingle();

  // 4. Fetch Pioneer-scoped skillsets
  const { data: pioneerSkills } = await supabase
    .from("user_skillsets")
    .select(`
      proficiency,
      skillsets (
        name
      )
    `)
    .eq("user_id", userId)
    .eq("persona", "pioneer")
    .limit(8);

  // 5. Query Escalated Questions (Step 3.2)
  const { data: escalatedQuestions } = await supabase
    .from("thread_questions")
    .select(`
      id,
      question,
      created_at,
      status,
      thread_id,
      asker_id,
      threads!inner (
        id,
        title,
        pioneer_id
      ),
      users (
        name,
        avatar_url
      )
    `)
    .eq("status", "escalated")
    .eq("threads.pioneer_id", userId)
    .order("created_at", { ascending: false })
    .limit(5);

  const userName = userData?.name || "Pioneer";

  return (
    <div className="min-h-screen bg-[#F7F6F3] dark:bg-[#0B1120] text-[#0F1720] dark:text-[#F3F4F6] font-sans selection:bg-[#E8F7F4] selection:text-[#0F8B7E] dark:selection:bg-[#0F8B7E]/30 dark:selection:text-[#34D399] transition-colors duration-300">
      <UnifiedNavbar />

      {/* Main Content Area */}
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 xl:px-10">
        <div className="grid gap-8 lg:grid-cols-[1fr_360px] items-start">
          
          {/* Left Column: Context Header & Authored Threads */}
          <div className="space-y-8">
            
            {/* Dynamic Context Header */}
            <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-6 md:p-8 shadow-[0_8px_30px_rgba(0,0,0,0.02)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.15)] border border-[#E5E7EB] dark:border-[#334155] transition-all duration-300">
              <div className="flex flex-col md:flex-row gap-6 justify-between items-start md:items-center">
                <div className="space-y-2">
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-[#E8F7F4] dark:bg-[#0F8B7E]/20 text-[#0F8B7E] dark:text-[#34D399]">
                    ACTIVE PERSONA: PIONEER
                  </span>
                  <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-[#0F1720] dark:text-[#F3F4F6]">
                    {currentRole ? `${currentRole.title} @ ${currentRole.company}` : "Professional Expert"}
                  </h2>
                  <p className="text-[14px] text-[#6B7280] dark:text-[#9CA3AF] font-medium">
                    Expertise Domain: <span className="text-[#0F1720] dark:text-white font-semibold">{pioneerProfile?.domain || "General"}</span>
                  </p>
                </div>

                {/* Profile Edit CTAs */}
                <div className="flex gap-3 w-full md:w-auto">
                  <Link
                    href="/pioneer-profile"
                    className="flex-1 md:flex-none text-center px-5 py-2.5 rounded-full border border-[#E5E7EB] dark:border-[#334155] bg-[#F7F6F3] dark:bg-[#0F172A] text-xs font-bold text-[#0F1720] dark:text-[#F3F4F6] hover:bg-white dark:hover:bg-[#1E293B] transition-all shadow-sm"
                  >
                    Edit Profile
                  </Link>
                  <Link
                    href="/settings"
                    className="flex-1 md:flex-none text-center px-5 py-2.5 rounded-full bg-[#F7F6F3] dark:bg-[#0F172A] border border-[#E5E7EB] dark:border-[#334155] text-xs font-bold text-[#0F1720] dark:text-[#F3F4F6] hover:bg-white dark:hover:bg-[#1E293B] transition-all shadow-sm"
                  >
                    Settings
                  </Link>
                </div>
              </div>

              {/* Active Skills List */}
              {pioneerSkills && pioneerSkills.length > 0 ? (
                <div className="flex flex-col gap-2 mt-6 pt-6 border-t border-[#E5E7EB] dark:border-[#334155]">
                  <span className="text-[11px] font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider">
                    My Verified Skills
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {pioneerSkills.map((s: any) => (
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
                    No verified skills listed. Add them in your profile to boost your pioneer score similarity weighting.
                  </p>
                </div>
              )}
            </div>

            {/* Authored Drafts & Published Threads Display Cards (Step 3.1) */}
            <div className="space-y-4">
              <h3 className="text-xl font-bold tracking-tight text-[#0F1720] dark:text-[#F3F4F6]">
                Authored Career Footprints
              </h3>
              <PioneerThreads />
            </div>

          </div>

          {/* Right Column: Profile, Ledger Scores, Escalated Questions */}
          <aside className="space-y-6">
            
            {/* Profile summary */}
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
                  <p className="text-[#0F8B7E] dark:text-[#34D399]">⭐ Verified Pioneer Mentor</p>
                  {userData?.college && <p>🎓 {userData.college}</p>}
                  {userData?.city && <p>📍 {userData.city}</p>}
                </div>
              </div>
            </div>

            {/* Pioneer Score Ledgers widget (Step 3.3) */}
            <div className="space-y-4">
              <h3 className="text-xl font-bold tracking-tight text-[#0F1720] dark:text-[#F3F4F6]">
                Pioneer Performance
              </h3>
              <PioneerScoreWidget />
            </div>

            {/* Notifications Widget */}
            <div>
              <NotificationWidget />
            </div>

            {/* Escalated Questions Panel (Step 3.2) */}
            <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-6 shadow-[0_8px_30px_rgba(0,0,0,0.02)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.15)] border border-[#E5E7EB] dark:border-[#334155] space-y-4">
              <div className="flex items-center justify-between border-b border-[#E5E7EB] dark:border-[#334155] pb-2">
                <h4 className="text-sm font-bold text-[#0F1720] dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                  🚨 Escalated Questions
                </h4>
                <span className="text-[10px] font-bold bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 px-2.5 py-0.5 rounded-full">
                  {escalatedQuestions?.length || 0} pending
                </span>
              </div>

              {escalatedQuestions && escalatedQuestions.length > 0 ? (
                <div className="space-y-3">
                  {escalatedQuestions.map((eq: any) => {
                    const thread = Array.isArray(eq.threads) ? eq.threads[0] : eq.threads;
                    const asker = Array.isArray(eq.users) ? eq.users[0] : eq.users;
                    if (!thread) return null;

                    return (
                      <div
                        key={eq.id}
                        className="p-4 rounded-2xl bg-[#F7F6F3] dark:bg-[#0F172A] border border-[#E5E7EB] dark:border-[#334155] space-y-3"
                      >
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-slate-200 flex items-center justify-center text-[10px] font-bold text-slate-700 uppercase">
                            {asker?.name?.slice(0, 2) || "LR"}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[10px] font-bold text-[#0F1720] dark:text-white truncate">
                              {asker?.name || "Aspiring Learner"}
                            </p>
                            <p className="text-[8px] text-[#9CA3AF]">
                              Asked on: {thread.title}
                            </p>
                          </div>
                        </div>

                        <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] line-clamp-3 italic">
                          "{eq.question}"
                        </p>

                        <Link
                          href={`/thread/${thread.id}`}
                          className="block text-center w-full py-1.5 rounded-full bg-[#0F8B7E] hover:bg-[#0c7368] text-[10px] font-bold text-white transition-all shadow-xs"
                        >
                          Provide Answer
                        </Link>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] italic text-center py-4">
                  No escalated questions from learners. Good job!
                </p>
              )}
            </div>

          </aside>

        </div>
      </main>
    </div>
  );
}


