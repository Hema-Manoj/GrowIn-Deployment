"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { createClient } from "@/lib/supabase/client";
import { getActivePersonaClient } from "@/lib/supabase/personas";
import { PersonaSwitcher } from "@/components/ui/persona-switcher";

interface Thread {
  id: number;
  title: string;
  confidence: string;
  time: string;
  reads: string;
  tags: string[];
  insight: string;
}

const ThreadCard = ({ thread }: { thread: Thread }) => (
  <div className="bg-[#FFFFFF] dark:bg-[#1E293B] rounded-3xl p-6 md:p-8 shadow-[0_4px_20px_rgba(0,0,0,0.03)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.1)] border border-[#E5E7EB] dark:border-[#334155] hover:shadow-[0_8px_30px_rgba(0,0,0,0.06)] dark:hover:shadow-[0_8px_30px_rgba(0,0,0,0.2)] hover:-translate-y-1 transition-all duration-300 group cursor-pointer">
    <div className="flex flex-col gap-4">
      <div>
        <h3 className="text-xl font-bold text-[#0F1720] dark:text-[#F3F4F6] mb-2 group-hover:text-[#0F8B7E] dark:group-hover:text-[#34D399] transition-colors">
          {thread.title}
        </h3>
        <div className="flex flex-wrap items-center gap-2 text-[13px] font-medium text-[#6B7280] dark:text-[#9CA3AF]">
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#0F8B7E]"></span>
            {thread.confidence}
          </span>
          <span>·</span>
          <span>{thread.time}</span>
          <span>·</span>
          <span>{thread.reads}</span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {thread.tags.map((tag) => (
          <span
            key={tag}
            className="px-3 py-1 rounded-full bg-[#F7F6F3] dark:bg-[#0F172A] text-[#6B7280] dark:text-[#9CA3AF] text-xs font-semibold border border-[#E5E7EB] dark:border-[#334155]"
          >
            {tag}
          </span>
        ))}
      </div>

      <div className="mt-2 bg-[#E8F7F4] dark:bg-[#0F8B7E]/10 rounded-2xl p-4 border border-[#0F8B7E]/10 dark:border-[#0F8B7E]/20 flex items-start gap-3">
        <div className="mt-0.5">
          <svg
            className="w-4 h-4 text-[#0F8B7E] dark:text-[#34D399]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
          </svg>
        </div>
        <p className="text-sm font-medium text-[#0F8B7E] dark:text-[#34D399] leading-relaxed">
          {thread.insight}
        </p>
      </div>
    </div>
  </div>
);

export default function ProfilePage() {
  const [role, setRole] = useState<"Pioneer" | "Learner">("Learner");
  const [mounted, setMounted] = useState(false);
  const [userData, setUserData] = useState<any>(null);
  const [profileData, setProfileData] = useState<any>(null);
  const [activeRole, setActiveRole] = useState<any>(null);
  const [skills, setSkills] = useState<any[]>([]);
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  // Theme support
  const { theme } = useTheme();

  useEffect(() => {
    setMounted(true);
    const fetchUser = async () => {
      const supabase = createClient();
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        const currentUserId = session.user.id;
        setEmail(session.user.email || "");

        // Determine active persona dynamically from the client-side cookie resolver
        const activePersona = getActivePersonaClient();
        setRole(activePersona === "pioneer" ? "Pioneer" : "Learner");

        // 1. Fetch base user info
        const { data: userRow } = await supabase
          .from("users")
          .select("*")
          .eq("id", currentUserId)
          .single();

        if (userRow) {
          setUserData(userRow);
        }

        // 2. Fetch persona-specific profile data & roles
        if (activePersona === "pioneer") {
          // Fetch Pioneer isolated profile
          const { data: pProf } = await supabase
            .from("pioneer_profiles")
            .select("*")
            .eq("user_id", currentUserId)
            .maybeSingle();
          setProfileData(pProf);

          // Fetch current professional role (excluding learner aspirations)
          const { data: pRole } = await supabase
            .from("roles")
            .select("*")
            .eq("user_id", currentUserId)
            .neq("company", "(Aspiring)")
            .eq("status", "current")
            .maybeSingle();
          setActiveRole(pRole);

          // Fetch Pioneer-scoped skillsets
          const { data: pSkills } = await supabase
            .from("user_skillsets")
            .select(`
              skillset_id,
              proficiency,
              skillsets (
                name,
                category
              )
            `)
            .eq("user_id", currentUserId)
            .eq("persona", "pioneer");
          setSkills(pSkills || []);

        } else {
          // Fetch Learner isolated profile
          const { data: lProf } = await supabase
            .from("learner_profiles")
            .select("*")
            .eq("user_id", currentUserId)
            .maybeSingle();
          setProfileData(lProf);

          // Fetch current aspiring role
          const { data: lRole } = await supabase
            .from("roles")
            .select("*")
            .eq("user_id", currentUserId)
            .eq("company", "(Aspiring)")
            .eq("status", "current")
            .maybeSingle();
          setActiveRole(lRole);

          // Fetch Learner-scoped skillsets
          const { data: lSkills } = await supabase
            .from("user_skillsets")
            .select(`
              skillset_id,
              proficiency,
              skillsets (
                name,
                category
              )
            `)
            .eq("user_id", currentUserId)
            .eq("persona", "learner");
          setSkills(lSkills || []);
        }
      }
      setIsLoading(false);
    };
    fetchUser();
  }, []);

  const user = {
    name: userData?.name || "...",
    email: email,
    work: role === "Pioneer"
      ? (activeRole ? `${activeRole.title} @ ${activeRole.company}` : profileData?.domain || "Professional Expert")
      : (profileData?.target_role ? `Aspiring ${profileData.target_role}` : profileData?.domain || "Learner"),
    score: userData?.pioneer_score || 0,
    publishedCount: role === "Pioneer" ? 12 : 0,
    savedCount: role === "Pioneer" ? 28 : 14,
  };

  if (!mounted || isLoading) {
    return <div className="min-h-screen bg-[#F7F6F3] dark:bg-[#0B1120] flex items-center justify-center font-semibold text-[#6B7280]">Loading Profile...</div>;
  }

  const authoredThreads: Thread[] = [
    {
      id: 1,
      title: userData?.college_tier ? `${userData.college_tier} College → Fintech SWE` : "College → Fintech SWE",
      confidence: "High confidence",
      time: "5 months",
      reads: "1.2k reads",
      tags: userData?.college_tier ? ["Backend", "Fintech", userData.college_tier] : ["Backend", "Fintech"],
      insight: "AI Insight: System Design preparation had the ROI.",
    },
    {
      id: 2,
      title: "ECE Graduate → Product Engineer",
      confidence: "Medium confidence",
      time: "2 months",
      reads: "840 reads",
      tags: ["Frontend", "Transition", "ECE"],
      insight: "AI Insight: Building side projects accelerated transition.",
    },
  ];

  const savedThreads: Thread[] = [
    {
      id: 3,
      title: "Cracking System Design Interviews",
      confidence: "High confidence",
      time: "1 month",
      reads: "3.4k reads",
      tags: ["System Design", "Backend", "Interview"],
      insight: "AI Insight: Focus on scalability patterns and sharding.",
    },
    {
      id: 4,
      title: "Open Source Contributions Guide",
      confidence: "High confidence",
      time: "6 months",
      reads: "5.1k reads",
      tags: ["Open Source", "Community", "Growth"],
      insight: "AI Insight: Start with 'good first issue' tags.",
    },
  ];

  return (
    <div className="min-h-screen bg-[#F7F6F3] dark:bg-[#0B1120] text-[#0F1720] dark:text-[#F3F4F6] font-sans selection:bg-[#E8F7F4] selection:text-[#0F8B7E] dark:selection:bg-[#0F8B7E]/30 dark:selection:text-[#34D399] transition-colors duration-300">
      {/* Navbar (Minimal for profile) */}
      <header className="fixed top-0 left-0 right-0 z-40 flex items-center justify-between px-6 lg:px-10 py-4 bg-[#F7F6F3]/80 dark:bg-[#0B1120]/80 backdrop-blur-md border-b border-[#E5E7EB] dark:border-[#1F2937] transition-colors duration-300">
        <Link href={role === "Learner" ? "/learner-dashboard" : "/pioneer-dashboard"} className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-[#0F8B7E] flex items-center justify-center text-white font-bold text-sm shadow-sm">
            G
          </div>
          <span className="text-xl font-bold tracking-tight">GrowIn</span>
        </Link>
        <div className="flex items-center gap-4">
          <PersonaSwitcher />
          <Link
            href="/settings"
            className="text-sm font-semibold text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#0F1720] dark:hover:text-white transition-colors"
          >
            Settings
          </Link>
        </div>
      </header>

      <main className="pt-[100px] pb-32 px-6 lg:px-10 max-w-4xl mx-auto flex flex-col gap-10">
        {/* PAGE HEADER */}
        <div className="text-center md:text-left">
          <h1 className="text-3xl font-extrabold tracking-tight mb-2 text-[#0F1720] dark:text-[#F3F4F6]">
            Profile
          </h1>
          <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] font-medium">
            Manage your public GrowIn identity.
          </p>
        </div>

        {/* MAIN PROFILE CARD */}
        <div className="bg-[#FFFFFF] dark:bg-[#1E293B] rounded-[2rem] p-8 md:p-10 shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.2)] border border-[#E5E7EB] dark:border-[#334155] transition-colors duration-300 flex flex-col md:flex-row gap-8 items-center md:items-start relative overflow-hidden">
          {/* Avatar */}
          <div className="w-32 h-32 flex-shrink-0 rounded-full bg-gradient-to-br from-[#0F8B7E] to-[#16A394] p-1 shadow-md">
            <div className="w-full h-full rounded-full bg-[#F7F6F3] dark:bg-[#0F172A] border-4 border-white dark:border-[#1E293B] flex items-center justify-center overflow-hidden">
              <span className="text-4xl font-bold text-[#0F8B7E]">
                {user.name.charAt(0)}
              </span>
            </div>
          </div>

          {/* Details */}
          <div className="flex-1 text-center md:text-left w-full">
            <div className="flex flex-col md:flex-row md:items-center gap-3 md:gap-4 mb-2">
              <h2 className="text-2xl font-bold text-[#0F1720] dark:text-[#F3F4F6]">
                {user.name}
              </h2>
              {/* Role Badge */}
              <div className="inline-flex items-center justify-center px-3 py-1 rounded-full bg-[#E8F7F4] dark:bg-[#0F8B7E]/20 text-[#0F8B7E] dark:text-[#34D399] text-xs font-bold uppercase tracking-wider mx-auto md:mx-0 border border-[#0F8B7E]/10">
                {role}
              </div>
            </div>

            <p className="text-[#6B7280] dark:text-[#9CA3AF] font-medium mb-4">
              {user.work} <span className="mx-1">·</span> {user.email}
            </p>

            <Link href="/edit-profile" className="inline-block px-6 py-2.5 rounded-full border border-[#E5E7EB] dark:border-[#334155] text-[14px] font-bold text-[#0F1720] dark:text-[#F3F4F6] hover:bg-[#F7F6F3] dark:hover:bg-[#0F172A] transition-all shadow-sm hover:shadow-md hover:-translate-y-0.5 duration-200">
              Edit Profile
            </Link>
          </div>
        </div>

        {/* QUICK STATS SECTION */}
        <div className={`grid grid-cols-1 gap-4 md:gap-6 ${role === "Pioneer" ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
          {role === "Pioneer" && (
            <div className="bg-[#FFFFFF] dark:bg-[#1E293B] rounded-2xl p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.1)] border border-[#E5E7EB] dark:border-[#334155] text-center hover:-translate-y-1 transition-transform duration-300 cursor-default">
              <div className="text-2xl font-extrabold text-[#0F1720] dark:text-[#F3F4F6] flex items-center justify-center gap-1 mb-1">
                <span className="text-[#0F8B7E]">★</span> {user.score}
              </div>
              <div className="text-xs font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider">
                Contribution Score
              </div>
            </div>
          )}

          <div className="bg-[#FFFFFF] dark:bg-[#1E293B] rounded-2xl p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.1)] border border-[#E5E7EB] dark:border-[#334155] text-center hover:-translate-y-1 transition-transform duration-300 cursor-default">
            <div className="text-2xl font-extrabold text-[#0F1720] dark:text-[#F3F4F6] mb-1">
              {user.publishedCount}
            </div>
            <div className="text-xs font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider">
              Published Advice
            </div>
          </div>

          <div className="bg-[#FFFFFF] dark:bg-[#1E293B] rounded-2xl p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.1)] border border-[#E5E7EB] dark:border-[#334155] text-center hover:-translate-y-1 transition-transform duration-300 cursor-default">
            <div className="text-2xl font-extrabold text-[#0F1720] dark:text-[#F3F4F6] mb-1">
              {user.savedCount}
            </div>
            <div className="text-xs font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider">
              Saved Insights
            </div>
          </div>
        </div>

        {/* DYNAMIC REAL SKILLS SECTION */}
        <div className="bg-[#FFFFFF] dark:bg-[#1E293B] rounded-3xl p-8 md:p-10 shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.2)] border border-[#E5E7EB] dark:border-[#334155] transition-colors duration-300">
          <h2 className="text-xl font-bold tracking-tight text-[#0F1720] dark:text-[#F3F4F6] mb-2">
            Skills & Expertise
          </h2>
          <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] font-medium mb-6">
            Technical competencies and proficiency levels declared for your {role} persona.
          </p>

          {skills && skills.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {skills.map((s: any) => (
                <div key={s.skillset_id} className="flex items-center justify-between p-4 bg-[#F7F6F3] dark:bg-[#0F172A] rounded-2xl border border-[#E5E7EB] dark:border-[#334155] hover:shadow-sm transition-all duration-200">
                  <span className="font-semibold text-[15px] text-[#0F1720] dark:text-[#F3F4F6]">
                    {s.skillsets?.name || "Skill"}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F8B7E] dark:text-[#34D399] bg-[#E8F7F4] dark:bg-[#0F8B7E]/10 px-2.5 py-1 rounded-full border border-[#0F8B7E]/10">
                      {s.proficiency}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-6 text-[#6B7280] dark:text-[#9CA3AF] font-medium border border-dashed border-[#E5E7EB] dark:border-[#334155] rounded-2xl">
              No skills added yet. Click &quot;Edit Profile&quot; to configure your skills.
            </div>
          )}
        </div>

        {/* DYNAMIC CONTENT BASED ON ROLE */}
        <div className="flex flex-col gap-12 mt-4">
          {role === "Pioneer" ? (
            <>
              {/* Pioneer Primary: Authored */}
              <section className="flex flex-col gap-6">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-[#0F1720] dark:text-[#F3F4F6] mb-1">
                    Threads Authored
                  </h2>
                  <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] font-medium">
                    Career paths and insights shared by the user.
                  </p>
                </div>
                <div className="flex flex-col gap-4">
                  {authoredThreads.map((thread) => (
                    <ThreadCard key={thread.id} thread={thread} />
                  ))}
                </div>
              </section>

              {/* Pioneer Secondary: Saved */}
              <section className="flex flex-col gap-6">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-[#0F1720] dark:text-[#F3F4F6] mb-1">
                    Saved Threads
                  </h2>
                  <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] font-medium">
                    Threads bookmarked for future reference.
                  </p>
                </div>
                <div className="flex flex-col gap-4">
                  {savedThreads.map((thread) => (
                    <ThreadCard key={thread.id} thread={thread} />
                  ))}
                </div>
              </section>
            </>
          ) : (
            <>
              {/* Learner Primary: Saved */}
              <section className="flex flex-col gap-6">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-[#0F1720] dark:text-[#F3F4F6] mb-1">
                    Saved Threads
                  </h2>
                  <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] font-medium">
                    Threads bookmarked for future reference.
                  </p>
                </div>
                <div className="flex flex-col gap-4">
                  {savedThreads.map((thread) => (
                    <ThreadCard key={thread.id} thread={thread} />
                  ))}
                </div>
              </section>

              {/* Learner Secondary: Authored */}
              <section className="flex flex-col gap-6">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-[#0F1720] dark:text-[#F3F4F6] mb-1">
                    Threads Authored
                  </h2>
                  <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] font-medium">
                    Career paths and insights shared by the user.
                  </p>
                </div>
                {/* Empty State for Learner */}
                <div className="bg-[#FFFFFF] dark:bg-[#1E293B] rounded-3xl p-10 border border-[#E5E7EB] dark:border-[#334155] border-dashed text-center shadow-sm">
                  <p className="text-[#6B7280] dark:text-[#9CA3AF] font-medium">
                    No threads published yet.
                  </p>
                </div>
              </section>
            </>
          )}
        </div>
      </main>

      {/* Role toggler removed as role is now DB-driven */}
    </div>
  );
}
