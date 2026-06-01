"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { getActivePersonaClient } from "@/lib/supabase/personas";
import { PersonaSwitcher } from "@/components/ui/persona-switcher";
import NotificationBell from "@/components/notifications/bell";

export function UnifiedNavbar() {
  const router = useRouter();
  const pathname = usePathname();
  
  const [mounted, setMounted] = useState(false);
  const [activePersona, setActivePersona] = useState<"learner" | "pioneer">("learner");
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userName, setUserName] = useState<string | null>(null);
  const [userAvatar, setUserAvatar] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
    
    // Resolve active persona client-side
    const persona = getActivePersonaClient();
    setActivePersona(persona);

    // Fetch user details client-side
    const fetchSession = async () => {
      try {
        const supabase = createClient();
        const { data: { session } } = await supabase.auth.getSession();
        if (session && session.user) {
          setUserEmail(session.user.email ?? null);
          
          // Get profile meta from users table
          const { data: profile } = await supabase
            .from("users")
            .select("name, avatar_url")
            .eq("id", session.user.id)
            .maybeSingle();
            
          if (profile) {
            setUserName(profile.name ?? null);
            setUserAvatar(profile.avatar_url ?? null);
          }
        }
      } catch (err) {
        console.error("[UnifiedNavbar] Session load failed:", err);
      }
    };

    fetchSession();
  }, [pathname]);

  const handleSignOut = async () => {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      window.location.href = "/auth/login";
    } catch (err) {
      console.error("[UnifiedNavbar] Logout failed:", err);
    }
  };

  if (!mounted) {
    return (
      <header className="sticky top-0 z-50 w-full border-b border-[#E5E7EB] bg-white/75 backdrop-blur-md h-16">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between px-6 lg:px-10">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#0F8B7E] flex items-center justify-center text-white font-bold text-sm">G</div>
            <span className="text-xl font-bold tracking-tight text-[#0F1720]">GrowIn</span>
          </div>
          <div className="w-20 h-6 bg-slate-200/60 rounded-full animate-pulse"></div>
        </div>
      </header>
    );
  }

  const isLinkActive = (href: string) => pathname === href;

  const dashboardPath = activePersona === "pioneer" ? "/pioneer-dashboard" : "/learner-dashboard";

  return (
    <header className="sticky top-0 z-50 w-full border-b border-[#E5E7EB] dark:border-[#1F2937] bg-white/80 dark:bg-[#0B1120]/80 backdrop-blur-md transition-all duration-300">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6 lg:px-10">
        
        {/* Left: Brand Logo & Links */}
        <div className="flex items-center gap-8">
          <Link href="/discovery" className="flex items-center gap-2 group">
            <div className="w-8 h-8 rounded-lg bg-[#0F8B7E] flex items-center justify-center text-white font-bold text-sm shadow-sm transition-transform duration-300 group-hover:scale-105">
              G
            </div>
            <span className="text-xl font-bold text-[#0F1720] dark:text-[#F3F4F6] tracking-tight transition-colors group-hover:text-[#0F8B7E]">
              Grow<span className="text-[#0F8B7E]">In</span>
            </span>
          </Link>
          
          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-1.5">
            <Link
              href="/discovery"
              className={`px-4 py-2 text-sm font-semibold rounded-full transition-all duration-200 ${
                isLinkActive("/discovery")
                  ? "bg-[#E8F7F4] text-[#0F8B7E]"
                  : "text-[#6B7280] hover:text-[#0F1720] dark:hover:text-white"
              }`}
            >
              Discovery
            </Link>
            <Link
              href="/leaderboard"
              className={`px-4 py-2 text-sm font-semibold rounded-full transition-all duration-200 ${
                isLinkActive("/leaderboard")
                  ? "bg-[#E8F7F4] text-[#0F8B7E]"
                  : "text-[#6B7280] hover:text-[#0F1720] dark:hover:text-white"
              }`}
            >
              Leaderboard
            </Link>
          </nav>
        </div>

        {/* Right Actions */}
        <div className="hidden md:flex items-center gap-5">
          {/* Notification Bell */}
          <NotificationBell />

          {/* Persona Switcher widget */}
          <PersonaSwitcher />

          {/* Dynamic Dashboard button */}
          <Link
            href={dashboardPath}
            className={`px-5 py-2.5 rounded-full text-xs font-bold transition-all shadow-sm duration-300 ${
              isLinkActive(dashboardPath)
                ? "bg-[#0F8B7E] text-white"
                : "bg-white dark:bg-[#1E293B] border border-[#E5E7EB] dark:border-[#334155] text-[#0F1720] dark:text-[#F3F4F6] hover:bg-[#F7F6F3] dark:hover:bg-[#0F172A]"
            }`}
          >
            My Dashboard
          </Link>

          {/* User Profile dropdown */}
          <div className="relative">
            <button
              onClick={() => setProfileDropdownOpen((prev) => !prev)}
              className="flex items-center gap-2 focus:outline-none transition-transform active:scale-95 duration-100"
              aria-label="User profile menu"
            >
              {userAvatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={userAvatar}
                  alt={userName || "User Profile"}
                  className="w-8 h-8 rounded-full object-cover border border-[#E5E7EB] dark:border-[#334155] shadow-inner"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#0F8B7E] text-white flex items-center justify-center text-xs font-bold uppercase tracking-wider">
                  {userName ? userName.slice(0, 2) : "US"}
                </div>
              )}
            </button>

            {profileDropdownOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setProfileDropdownOpen(false)}
                />
                <div className="absolute right-0 mt-2.5 w-60 rounded-2xl border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#1E293B] p-2.5 shadow-xl z-50 animate-in fade-in slide-in-from-top-3 duration-250">
                  <div className="px-3 py-2 border-b border-[#E5E7EB] dark:border-[#334155] mb-2">
                    <p className="text-sm font-bold text-[#0F1720] dark:text-white truncate">
                      {userName || "GrowIn User"}
                    </p>
                    <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] truncate mt-0.5 font-medium">
                      {userEmail || ""}
                    </p>
                  </div>
                  
                  <Link
                    href={activePersona === "pioneer" ? "/pioneer-profile" : "/learner-profile"}
                    onClick={() => setProfileDropdownOpen(false)}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-[#6B7280] hover:bg-[#F7F6F3] dark:hover:bg-[#0F172A] hover:text-[#0F1720] dark:hover:text-white transition-colors"
                  >
                    My Profile
                  </Link>
                  
                  <Link
                    href="/settings"
                    onClick={() => setProfileDropdownOpen(false)}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-[#6B7280] hover:bg-[#F7F6F3] dark:hover:bg-[#0F172A] hover:text-[#0F1720] dark:hover:text-white transition-colors"
                  >
                    Settings
                  </Link>

                  <button
                    onClick={handleSignOut}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors mt-1.5"
                  >
                    Sign Out
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Mobile menu trigger */}
        <div className="flex items-center md:hidden gap-3">
          <button
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="p-1.5 text-[#6B7280] hover:text-[#0F1720] dark:hover:text-white transition-colors"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? (
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16m-7 6h7" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Drawer panel */}
      {mobileMenuOpen && (
        <div className="border-t border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#0B1120] px-6 py-5 md:hidden space-y-4 animate-in slide-in-from-top duration-300">
          <div className="grid gap-2">
            <Link
              href="/discovery"
              onClick={() => setMobileMenuOpen(false)}
              className={`px-4 py-3 rounded-2xl text-sm font-semibold border ${
                isLinkActive("/discovery")
                  ? "bg-[#E8F7F4] text-[#0F8B7E] border-[#5FD3C4]/30"
                  : "border-transparent text-[#6B7280] hover:bg-[#F7F6F3] dark:hover:bg-[#1E293B]"
              }`}
            >
              Discovery
            </Link>
            <Link
              href="/leaderboard"
              onClick={() => setMobileMenuOpen(false)}
              className={`px-4 py-3 rounded-2xl text-sm font-semibold border ${
                isLinkActive("/leaderboard")
                  ? "bg-[#E8F7F4] text-[#0F8B7E] border-[#5FD3C4]/30"
                  : "border-transparent text-[#6B7280] hover:bg-[#F7F6F3] dark:hover:bg-[#1E293B]"
              }`}
            >
              Leaderboard
            </Link>
            <Link
              href={dashboardPath}
              onClick={() => setMobileMenuOpen(false)}
              className={`px-4 py-3 rounded-2xl text-sm font-bold border ${
                isLinkActive(dashboardPath)
                  ? "bg-[#0F8B7E] text-white border-transparent"
                  : "border-[#E5E7EB] dark:border-[#334155] text-[#0F1720] dark:text-[#F3F4F6] hover:bg-[#F7F6F3]"
              }`}
            >
              My Dashboard
            </Link>
          </div>

          <div className="border-t border-[#E5E7EB] dark:border-[#334155] pt-4 flex flex-col gap-4">
            {/* Persona Switcher */}
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#6B7280] dark:text-[#9CA3AF] tracking-wide uppercase">Active Persona</span>
              <PersonaSwitcher />
            </div>
            
            <button
              onClick={handleSignOut}
              className="w-full py-3 rounded-2xl text-sm font-bold text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 border border-transparent hover:border-red-100 transition-colors text-center"
            >
              Sign Out
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
