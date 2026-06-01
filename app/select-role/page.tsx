"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function SelectRolePage() {
  const router = useRouter();
  const [isChecking, setIsChecking] = useState(false);

  useEffect(() => {
    const checkUserRole = async () => {
      try {
        const supabase = createClient();
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();

        if (sessionError) {
          console.error(sessionError);
          setIsChecking(false);
          return;
        }

        if (!session) {
          setIsChecking(false);
          return;
        }

        const { data: userData, error: userError } = await supabase
          .from('users')
          .select('role')
          .eq('id', session.user.id)
          .maybeSingle();

        if (userError) {
          console.error(userError);
          setIsChecking(false);
          return;
        }

        if (userData && userData.role) {
          if (userData.role === 'pioneer' || userData.role === 'learner') {
            window.location.href = '/discovery';
          } else {
            setIsChecking(false);
          }
        } else {
          // No row exists in users table, this is a NEW USER.
          setIsChecking(false);
        }
      } catch (error) {
        console.error("Routing check failed:", error);
        router.push('/auth/login');
      }
    };

    checkUserRole();
  }, [router]);

  if (isChecking) {
    return (
      <div className="min-h-screen bg-[#F4F7F6] flex items-center justify-center selection:bg-[#5FD3C4] selection:text-[#12312D]">
        <svg className="animate-spin h-10 w-10 text-[#0F5C53]" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F7F6] text-[#12312D] flex items-center justify-center p-6 selection:bg-[#5FD3C4] selection:text-[#12312D]">
      <div className="w-full max-w-5xl">

        {/* Header Section */}
        <div className="text-center mb-16 space-y-4">
          <div className="inline-block px-4 py-1.5 rounded-full bg-white border border-[#D9E5E2] shadow-sm mb-4">
            <span className="text-sm font-medium tracking-wide text-[#0F5C53] uppercase">GrowIn</span>
          </div>
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-[#12312D]">
            Choose Your Path
          </h1>
          <p className="text-[#6B7D79] text-lg md:text-xl max-w-xl mx-auto font-medium">
            Select how you want to grow with GrowIn.
          </p>
        </div>

        {/* Cards Container */}
        <div className="grid md:grid-cols-2 gap-6 max-w-4xl mx-auto">
          {/* Pioneer Card */}
          <Link
            href="/onboarding/pioneer"
            className="group relative bg-white/60 backdrop-blur-md border border-[#D9E5E2] rounded-[2rem] p-8 md:p-10 text-left hover:bg-white hover:border-[#5FD3C4] hover:shadow-[0_8px_30px_rgba(95,211,196,0.15)] hover:-translate-y-1 transition-all duration-300 overflow-hidden"
          >
            {/* Subtle Gradient background on hover */}
            <div className="absolute inset-0 bg-gradient-to-br from-[#5FD3C4]/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 rounded-[2rem]" />

            <div className="relative z-10">
              <div className="w-16 h-16 rounded-2xl bg-[#F4F7F6] border border-[#D9E5E2] flex items-center justify-center mb-8 group-hover:scale-110 group-hover:border-[#5FD3C4]/30 transition-transform duration-300 shadow-sm">
                <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-[#0F5C53]">
                  <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" />
                  <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" />
                  <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0" />
                  <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" />
                </svg>
              </div>

              <h2 className="text-2xl font-bold mb-3 text-[#12312D] group-hover:text-[#0F5C53] transition-colors">
                Pioneer
              </h2>

              <p className="text-[#6B7D79] leading-relaxed mb-8">
                Share your experience, mentor learners, build communities, and guide others on their journey.
              </p>

              <div className="flex items-center text-[#1E8E7E] font-semibold text-sm">
                <span>Continue as Pioneer</span>
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="ml-2 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300">
                  <path d="M5 12h14" />
                  <path d="m12 5 7 7-7 7" />
                </svg>
              </div>
            </div>
          </Link>

          {/* Learner Card */}
          <Link
            href="/onboarding/learner"
            className="group relative bg-white/60 backdrop-blur-md border border-[#D9E5E2] rounded-[2rem] p-8 md:p-10 text-left hover:bg-white hover:border-[#5FD3C4] hover:shadow-[0_8px_30px_rgba(95,211,196,0.15)] hover:-translate-y-1 transition-all duration-300 overflow-hidden"
          >
            {/* Subtle Gradient background on hover */}
            <div className="absolute inset-0 bg-gradient-to-br from-[#5FD3C4]/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 rounded-[2rem]" />

            <div className="relative z-10">
              <div className="w-16 h-16 rounded-2xl bg-[#F4F7F6] border border-[#D9E5E2] flex items-center justify-center mb-8 group-hover:scale-110 group-hover:border-[#5FD3C4]/30 transition-transform duration-300 shadow-sm">
                <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-[#0F5C53]">
                  <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                  <path d="M6 12v5c3 3 9 3 12 0v-5" />
                </svg>
              </div>

              <h2 className="text-2xl font-bold mb-3 text-[#12312D] group-hover:text-[#0F5C53] transition-colors">
                Learner
              </h2>

              <p className="text-[#6B7D79] leading-relaxed mb-8">
                Discover mentors, join communities, learn new skills, and grow through guided experiences.
              </p>

              <div className="flex items-center text-[#1E8E7E] font-semibold text-sm">
                <span>Continue as Learner</span>
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="ml-2 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300">
                  <path d="M5 12h14" />
                  <path d="m12 5 7 7-7 7" />
                </svg>
              </div>
            </div>
          </Link>
        </div>
      </div>
    </div>
  );
}