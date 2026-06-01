import Link from "next/link";
import { UnifiedNavbar } from "@/components/UnifiedNavbar";
import { createClient } from "@/lib/supabase/server";
import { cookies } from "next/headers";
import PioneerThreadView from "@/components/threads/PioneerThreadView";
import LearnerThreadView from "@/components/threads/LearnerThreadView";

type SectionType =
  | "background"
  | "goal"
  | "timeline"
  | "what_worked"
  | "what_failed"
  | "gap"
  | "advice";

type Section = {
  id: string;
  section_type: SectionType;
  content: string;
  order_index: number;
};

type Pioneer = {
  id: string;
  name: string;
  avatar_url: string | null;
  college: string | null;
  college_tier: string | null;
  pioneer_score: number;
};

type ThreadDetail = {
  id: string;
  title: string;
  status: string;
  thread_preview: string | null;
  is_visible: boolean;
  pioneer: Pioneer;
  company: string | null;
  role: string | null;
  target_role: string | null;
  domain: string | null;
  college_tier: string | null;
  timeline_months: number | null;
  sections: Section[];
  reactions: Record<string, number>;
  total_reactions: number;
  bookmark_count: number;
  question_count: number;
  thread_score: number;
  freshness: number;
  pioneer_id: string;
  user_state?: {
    has_bookmarked: boolean;
    reaction: string | null;
    follows_pioneer: boolean;
    is_own: boolean;
  };
};

type Props = {
  params: Promise<{ thread_id: string }>;
};

async function fetchThread(id: string, cookieString?: string): Promise<ThreadDetail | null> {
  try {
    const base =
      process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
    const res = await fetch(
      `${base}/api/threads/${encodeURIComponent(id)}`,
      { 
        cache: "no-store",
        headers: cookieString ? { Cookie: cookieString } : undefined
      }
    );
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

export default async function ThreadPage({ params }: Props) {
  const { thread_id } = await params;
  
  // Forward session cookies to allow server-to-internal-API authenticated queries
  const cookieStore = await cookies();
  const cookieString = cookieStore.toString();
  
  const thread = await fetchThread(thread_id, cookieString);

  if (!thread) {
    return (
      <div className="min-h-screen bg-[#F7F6F3] flex flex-col">
        <UnifiedNavbar />
        <main className="flex-grow flex items-center justify-center px-4">
          <div className="w-full max-w-md rounded-3xl border border-[#E5E7EB] bg-white p-10 text-center shadow-[0_8px_30px_rgba(0,0,0,0.04)]">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-50">
              <span className="text-2xl">🔍</span>
            </div>
            <h1 className="font-['DM_Serif_Display',serif] text-2xl text-[#0F1720]">
              Thread not found
            </h1>
            <p className="mt-2 text-sm text-[#6B7280]">
              The thread you&apos;re looking for doesn&apos;t exist or isn&apos;t
              available.
            </p>
            <Link
              href="/discovery"
              className="mt-6 inline-block rounded-full bg-[#0F8B7E] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0a7269]"
            >
              ← Back to Discovery
            </Link>
          </div>
        </main>
      </div>
    );
  }

  // Get currently logged-in user context
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  // Detect ownership based on thread pioneer_id
  const isThreadOwner = user ? user.id === thread.pioneer_id : false;

  return (
    <div className="min-h-screen bg-[#F7F6F3] flex flex-col">
      <UnifiedNavbar />
      <main className="flex-grow">
        {isThreadOwner ? (
          <PioneerThreadView thread={thread as any} />
        ) : (
          <LearnerThreadView thread={thread as any} currentUser={user} />
        )}
      </main>
    </div>
  );
}
