import Link from "next/link";
import FollowButton from "@/components/ui/FollowButton";
import { headers } from "next/headers";
import { PersonaSwitcher } from "@/components/ui/persona-switcher";

type ApiThread = {
  thread_id: string;
  title: string;
  thread_preview: string | null;
  skillset_tags: string[];
  total_reactions: number;
  bookmark_count: number;
  freshness: number;
  published_at: string | null;
};

type ThreadCardData = {
  id: string;
  title: string;
  confidence: string;
  time: string;
  reads: string;
  tags: string[];
  insight: string;
};

type UserSkill = {
  skillset_id: string;
  name?: string;
  proficiency?: string | null;
};

type PioneerProfilePayload = {
  id: string;
  name: string;
  role?: string;
  domain?: string | null;
  college?: string | null;
  pioneer_score?: number;
  thread_count?: number;
  follower_count?: number;
  user_skills?: UserSkill[];
  threads?: ApiThread[];
};

const ThreadCard = ({ thread }: { thread: ThreadCardData }) => (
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

const formatDate = (value: string | null): string => {
  if (!value) return "recent";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "recent";
  return parsed.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

type Props = {
  params: Promise<{ id: string }>;
};

export default async function PioneerPublicProfile({ params }: Props) {
  const { id } = await params;

  if (!id) {
    return <div className="min-h-screen bg-[#F7F6F3] dark:bg-[#0B1120] flex items-center justify-center font-semibold text-[#6B7280]">Profile not found</div>;
  }

  const hdrs = await headers();
  const host = hdrs.get("host") ?? "localhost:3000";
  const proto = hdrs.get("x-forwarded-proto") ?? "http";
  const origin = `${proto}://${host}`;
  const cookieHeader = hdrs.get("cookie") ?? "";

  const res = await fetch(`${origin}/api/users/${encodeURIComponent(id)}`, {
    cache: "no-store",
    headers: { cookie: cookieHeader },
  });

  if (res.status === 404) {
    return <div className="min-h-screen bg-[#F7F6F3] dark:bg-[#0B1120] flex items-center justify-center font-semibold text-[#6B7280]">Profile not found</div>;
  }

  if (!res.ok) {
    return <div className="min-h-screen bg-[#F7F6F3] dark:bg-[#0B1120] flex items-center justify-center font-semibold text-[#6B7280]">Failed to load profile</div>;
  }

  const profileData = (await res.json()) as PioneerProfilePayload;

  const user = {
    id: profileData.id,
    name: profileData.name || "Pioneer",
    work: profileData.domain || "Pioneer Expert",
    score: profileData.pioneer_score || 0,
    publishedCount: profileData.thread_count || (profileData.threads?.length ?? 0),
    savedCount: profileData.follower_count || 0,
  };

  const skills: UserSkill[] = profileData.user_skills ?? [];
  const authoredThreads: ThreadCardData[] = (profileData.threads ?? []).map((t) => ({
    id: t.thread_id,
    title: t.title,
    confidence: `${Math.max(0, Math.min(100, Math.round(t.freshness ?? 0)))}% freshness`,
    time: formatDate(t.published_at),
    reads: `${(t.total_reactions ?? 0) + (t.bookmark_count ?? 0)} interactions`,
    tags: (t.skillset_tags && t.skillset_tags.length > 0 ? t.skillset_tags : ["Career", "Pioneer"]).slice(0, 4),
    insight: t.thread_preview || "AI Insight: Real-world learning path shared by this pioneer.",
  }));

  return (
    <div className="min-h-screen bg-[#F7F6F3] dark:bg-[#0B1120] text-[#0F1720] dark:text-[#F3F4F6] font-sans selection:bg-[#E8F7F4] selection:text-[#0F8B7E] dark:selection:bg-[#0F8B7E]/30 dark:selection:text-[#34D399] transition-colors duration-300">
      <header className="fixed top-0 left-0 right-0 z-40 flex items-center justify-between px-6 lg:px-10 py-4 bg-[#F7F6F3]/80 dark:bg-[#0B1120]/80 backdrop-blur-md border-b border-[#E5E7EB] dark:border-[#1F2937] transition-colors duration-300">
        <Link href="/pioneer-dashboard" className="flex items-center gap-2">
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
        <div className="text-center md:text-left">
          <h1 className="text-3xl font-extrabold tracking-tight mb-2 text-[#0F1720] dark:text-[#F3F4F6]">
            Pioneer Profile
          </h1>
          <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] font-medium">
            Explore this pioneer&apos;s advice profile and contribution metrics.
          </p>
        </div>

        <div className="bg-[#FFFFFF] dark:bg-[#1E293B] rounded-[2rem] p-8 md:p-10 shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.2)] border border-[#E5E7EB] dark:border-[#334155] transition-colors duration-300 flex flex-col md:flex-row gap-8 items-center md:items-start relative overflow-hidden">
          <div className="w-32 h-32 flex-shrink-0 rounded-full bg-gradient-to-br from-[#0F8B7E] to-[#16A394] p-1 shadow-md">
            <div className="w-full h-full rounded-full bg-[#F7F6F3] dark:bg-[#0F172A] border-4 border-white dark:border-[#1E293B] flex items-center justify-center overflow-hidden">
              <span className="text-4xl font-bold text-[#0F8B7E]">
                {user.name.charAt(0)}
              </span>
            </div>
          </div>

          <div className="flex-1 text-center md:text-left w-full">
            <div className="flex flex-col md:flex-row md:items-center gap-3 md:gap-4 mb-2">
              <h2 className="text-2xl font-bold text-[#0F1720] dark:text-[#F3F4F6]">
                {user.name}
              </h2>
              <div className="inline-flex items-center justify-center px-3 py-1 rounded-full bg-[#E8F7F4] dark:bg-[#0F8B7E]/20 text-[#0F8B7E] dark:text-[#34D399] text-xs font-bold uppercase tracking-wider mx-auto md:mx-0 border border-[#0F8B7E]/10">
                Pioneer
              </div>
            </div>

            <p className="text-[#6B7280] dark:text-[#9CA3AF] font-medium mb-4">
              {user.work}
            </p>

            <FollowButton pioneerId={user.id} />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:gap-6 md:grid-cols-3">
          <div className="bg-[#FFFFFF] dark:bg-[#1E293B] rounded-2xl p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.1)] border border-[#E5E7EB] dark:border-[#334155] text-center hover:-translate-y-1 transition-transform duration-300 cursor-default">
            <div className="text-2xl font-extrabold text-[#0F1720] dark:text-[#F3F4F6] flex items-center justify-center gap-1 mb-1">
              <span className="text-[#0F8B7E]">★</span> {user.score}
            </div>
            <div className="text-xs font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider">
              Contribution Score
            </div>
          </div>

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
              Followers
            </div>
          </div>
        </div>

        <div className="bg-[#FFFFFF] dark:bg-[#1E293B] rounded-3xl p-8 md:p-10 shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.2)] border border-[#E5E7EB] dark:border-[#334155] transition-colors duration-300">
          <h2 className="text-xl font-bold tracking-tight text-[#0F1720] dark:text-[#F3F4F6] mb-2">
            Skills & Expertise
          </h2>
          <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] font-medium mb-6">
            Technical competencies and proficiency levels declared for this pioneer profile.
          </p>

          {skills.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {skills.map((s) => (
                <div key={s.skillset_id} className="flex items-center justify-between p-4 bg-[#F7F6F3] dark:bg-[#0F172A] rounded-2xl border border-[#E5E7EB] dark:border-[#334155] hover:shadow-sm transition-all duration-200">
                  <span className="font-semibold text-[15px] text-[#0F1720] dark:text-[#F3F4F6]">
                    {s.name || "Skill"}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F8B7E] dark:text-[#34D399] bg-[#E8F7F4] dark:bg-[#0F8B7E]/10 px-2.5 py-1 rounded-full border border-[#0F8B7E]/10">
                      {s.proficiency || "N/A"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-6 text-[#6B7280] dark:text-[#9CA3AF] font-medium border border-dashed border-[#E5E7EB] dark:border-[#334155] rounded-2xl">
              No skills added yet.
            </div>
          )}
        </div>

        <section className="flex flex-col gap-6">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#0F1720] dark:text-[#F3F4F6] mb-1">
              Threads Authored
            </h2>
            <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] font-medium">
              Career paths and insights shared by this pioneer.
            </p>
          </div>
          <div className="flex flex-col gap-4">
            {authoredThreads.length > 0 ? authoredThreads.map((thread) => (
              <Link href={`/thread/${thread.id}`} key={thread.id}>
                <ThreadCard thread={thread} />
              </Link>
            )) : (
              <div className="bg-[#FFFFFF] dark:bg-[#1E293B] rounded-3xl p-10 border border-[#E5E7EB] dark:border-[#334155] border-dashed text-center shadow-sm">
                <p className="text-[#6B7280] dark:text-[#9CA3AF] font-medium">
                  No threads published yet.
                </p>
              </div>
            )}
          </div>
        </section>

        <section className="flex flex-col gap-6">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#0F1720] dark:text-[#F3F4F6] mb-1">
              Saved Advice
            </h2>
            <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] font-medium">
              Saved threads are private and not visible on public profiles.
            </p>
          </div>
          <div className="bg-[#FFFFFF] dark:bg-[#1E293B] rounded-3xl p-10 border border-[#E5E7EB] dark:border-[#334155] border-dashed text-center shadow-sm">
            <p className="text-[#6B7280] dark:text-[#9CA3AF] font-medium">
              Private section.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
