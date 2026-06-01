"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { createClient } from "@/lib/supabase/client";
import { getActivePersonaClient } from "@/lib/supabase/personas";
import { PersonaSwitcher } from "@/components/ui/persona-switcher";

export default function SettingsPage() {
  const router = useRouter();

  // Navigation state
  const [activeTab, setActiveTab] = useState("account");

  // Modal state
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
  const [selectedRole, setSelectedRole] = useState("Pioneer");

  // Theme state from next-themes
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [userData, setUserData] = useState<any>(null);
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  // Toggle states
  const [toggles, setToggles] = useState({
    emailNotifs: true,
    threadAlerts: true,
    matchUpdates: false,
    aiMatching: true,
    showThreads: true,
    showCollege: false,
  });

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Consolidated target or expertise text
  const [roleTarget, setRoleTarget] = useState("Not Set");

  useEffect(() => {
    setMounted(true);
    const fetchUser = async () => {
      const supabase = createClient();
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        setEmail(session.user.email || "");

        // 1. Fetch shared user record
        const { data: userRow } = await supabase
          .from("users")
          .select("*")
          .eq("id", session.user.id)
          .single();

        if (userRow) {
          setUserData(userRow);
        }

        // 2. Load active persona from cookie resolver
        const activePersona = getActivePersonaClient();
        setSelectedRole(activePersona === "pioneer" ? "Pioneer" : "Learner");

        // 3. Fetch specific persona profile metadata for display
        if (activePersona === "pioneer") {
          const { data: pProf } = await supabase
            .from("pioneer_profiles")
            .select("domain")
            .eq("user_id", session.user.id)
            .maybeSingle();
          setRoleTarget(pProf?.domain || "Not Set");
        } else {
          const { data: lProf } = await supabase
            .from("learner_profiles")
            .select("target_role")
            .eq("user_id", session.user.id)
            .maybeSingle();
          setRoleTarget(lProf?.target_role || "Not Set");
        }
      }
      setIsLoading(false);
    };
    fetchUser();
  }, []);

  const handleRoleChange = async () => {
    setIsRoleModalOpen(false);
    setIsLoading(true);
    try {
      const targetPersona = selectedRole.toLowerCase(); // 'learner' or 'pioneer'
      const res = await fetch("/api/switch-persona", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ persona: targetPersona }),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || `Failed to switch to ${selectedRole}. Please complete its onboarding first.`);
      }
      
      // Successfully updated cookie. Relocate with a hard browser reload to cleanly swap contexts
      window.location.href = targetPersona === "learner" ? "/learner-dashboard" : "/pioneer-dashboard";
    } catch (err: any) {
      alert(err.message || "An error occurred while switching role.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggle = (key: keyof typeof toggles) => {
    setToggles((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const navItems = [
    { id: "account", label: "Account" },
    { id: "notifications", label: "Notifications" },
    { id: "privacy", label: "Privacy" },
    { id: "linked", label: "Linked Accounts" },
    { id: "appearance", label: "Appearance" },
    { id: "danger", label: "Danger Zone" },
  ];

  const scrollToSection = (id: string) => {
    setActiveTab(id);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="min-h-screen bg-[#F7F6F3] dark:bg-[#0B1120] text-[#0F1720] dark:text-[#F3F4F6] font-sans selection:bg-[#E8F7F4] selection:text-[#0F8B7E] dark:selection:bg-[#0F8B7E]/30 dark:selection:text-[#34D399] transition-colors duration-300">

      {/* Navbar (Minimal for settings) */}
      <header className="fixed top-0 left-0 right-0 z-40 flex items-center justify-between px-6 lg:px-10 py-4 bg-[#F7F6F3]/80 dark:bg-[#0B1120]/80 backdrop-blur-md border-b border-[#E5E7EB] dark:border-[#1F2937] transition-colors duration-300">
        <Link href={selectedRole === "Learner" ? "/learner-dashboard" : "/pioneer-dashboard"} className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-[#0F8B7E] flex items-center justify-center text-white font-bold text-sm shadow-sm">G</div>
          <span className="text-xl font-bold tracking-tight">GrowIn</span>
        </Link>
        <div className="flex items-center gap-4">
          <PersonaSwitcher />
          <button
            onClick={() => router.push(selectedRole === "Learner" ? "/learner-dashboard" : "/pioneer-dashboard")}
            className="text-sm font-semibold text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#0F1720] dark:hover:text-white transition-colors"
          >
            Back to Dashboard
          </button>
        </div>
      </header>

      <main className="pt-[100px] pb-24 px-6 lg:px-10 max-w-6xl mx-auto flex flex-col lg:flex-row gap-12">

        {/* Left Sidebar */}
        <aside className="lg:w-64 flex-shrink-0">
          <div className="sticky top-[100px]">
            <h1 className="text-3xl font-extrabold tracking-tight mb-2">Settings</h1>
            <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] font-medium mb-8">Manage your account preferences and privacy.</p>

            <nav className="flex flex-col gap-1">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => scrollToSection(item.id)}
                  className={`flex items-center w-full px-4 py-2.5 rounded-xl text-[15px] font-semibold transition-all duration-200 ${activeTab === item.id
                    ? "bg-[#E8F7F4] text-[#0F8B7E] dark:bg-[#0F8B7E]/20 dark:text-[#34D399]"
                    : "text-[#6B7280] dark:text-[#9CA3AF] hover:bg-white dark:hover:bg-[#1F2937] hover:text-[#0F1720] dark:hover:text-white hover:shadow-sm"
                    } ${item.id === "danger" && activeTab !== "danger" ? "hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20" : ""}
                  ${item.id === "danger" && activeTab === "danger" ? "bg-red-50 text-red-600 dark:bg-red-900/20 dark:text-red-400" : ""}`}
                >
                  {item.label}
                </button>
              ))}
            </nav>
          </div>
        </aside>

        {/* Right Content Area */}
        <div className="flex-1 flex flex-col gap-8 lg:gap-10 pb-32">

          {/* SECTION 1 - ACCOUNT */}
          <section id="account" className="scroll-mt-[100px]">
            <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-8 shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.2)] border border-[#E5E7EB] dark:border-[#334155] transition-colors duration-300">
              <div className="mb-8">
                <h2 className="text-xl font-bold tracking-tight mb-1">Account</h2>
                <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] font-medium">Basic account information.</p>
              </div>

              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-[13px] font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider mb-2">Full Name</label>
                    <div className="text-[15px] font-medium p-3 bg-[#F7F6F3] dark:bg-[#0F172A] rounded-xl border border-[#E5E7EB] dark:border-[#334155]">
                      {isLoading ? "Loading..." : (userData?.name || "GrowIn User")}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[13px] font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider mb-2">Email</label>
                    <div className="text-[15px] font-medium p-3 bg-[#F7F6F3] dark:bg-[#0F172A] rounded-xl border border-[#E5E7EB] dark:border-[#334155]">
                      {isLoading ? "Loading..." : email}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[13px] font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider mb-2">Target / Expertise</label>
                    <div className="text-[15px] font-medium p-3 bg-[#F7F6F3] dark:bg-[#0F172A] rounded-xl border border-[#E5E7EB] dark:border-[#334155]">
                      {isLoading ? "Loading..." : roleTarget}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[13px] font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider mb-2">Current Tag</label>
                    <div className="flex items-center gap-2 text-[15px] font-medium p-3 bg-[#F7F6F3] dark:bg-[#0F172A] rounded-xl border border-[#E5E7EB] dark:border-[#334155]">
                      <span className="w-2 h-2 rounded-full bg-[#0F8B7E]"></span>
                      {isLoading ? "Loading..." : selectedRole}
                    </div>
                  </div>
                </div>

                <div className="pt-6 border-t border-[#E5E7EB] dark:border-[#334155] flex flex-wrap gap-4">
                  <Link href="/edit-profile" className="inline-block px-5 py-2.5 rounded-xl border border-[#E5E7EB] dark:border-[#334155] text-[14px] font-bold hover:bg-[#F7F6F3] dark:hover:bg-[#0F172A] transition-colors shadow-sm text-center">
                    Edit Profile
                  </Link>
                  <button
                    onClick={() => setIsRoleModalOpen(true)}
                    className="px-5 py-2.5 rounded-xl bg-[#0F8B7E] text-white text-[14px] font-bold hover:bg-[#16A394] transition-colors shadow-[0_2px_10px_rgba(15,139,126,0.3)]"
                  >
                    Change Role
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 2 - NOTIFICATIONS */}
          <section id="notifications" className="scroll-mt-[100px]">
            <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-8 shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.2)] border border-[#E5E7EB] dark:border-[#334155] transition-colors duration-300">
              <div className="mb-8">
                <h2 className="text-xl font-bold tracking-tight mb-1">Notifications</h2>
                <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] font-medium">Control what updates you receive.</p>
              </div>

              <div className="space-y-6">
                <ToggleRow
                  label="Email notifications"
                  description="Receive digest emails and important account updates."
                  checked={toggles.emailNotifs}
                  onChange={() => handleToggle("emailNotifs")}
                />
                <div className="h-px bg-[#E5E7EB] dark:bg-[#334155] w-full"></div>
                <ToggleRow
                  label="New thread alerts"
                  description="Get notified when someone asks a question on your threads."
                  checked={toggles.threadAlerts}
                  onChange={() => handleToggle("threadAlerts")}
                />
                <div className="h-px bg-[#E5E7EB] dark:bg-[#334155] w-full"></div>
                <ToggleRow
                  label="Career match updates"
                  description="We'll let you know when we find a high-confidence pioneer match."
                  checked={toggles.matchUpdates}
                  onChange={() => handleToggle("matchUpdates")}
                />
              </div>
            </div>
          </section>

          {/* SECTION 3 - PRIVACY */}
          <section id="privacy" className="scroll-mt-[100px]">
            <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-8 shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.2)] border border-[#E5E7EB] dark:border-[#334155] transition-colors duration-300">
              <div className="mb-8">
                <h2 className="text-xl font-bold tracking-tight mb-1">Privacy & Visibility</h2>
                <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] font-medium">Manage your visibility preferences.</p>
              </div>

              <div className="space-y-6">
                <ToggleRow
                  label="Allow AI matching"
                  description="Let our vector model match your background anonymously with learners."
                  checked={toggles.aiMatching}
                  onChange={() => handleToggle("aiMatching")}
                />
                <div className="h-px bg-[#E5E7EB] dark:bg-[#334155] w-full"></div>
                <ToggleRow
                  label="Show threads publicly"
                  description="Make your advice accessible to the general community."
                  checked={toggles.showThreads}
                  onChange={() => handleToggle("showThreads")}
                />
                <div className="h-px bg-[#E5E7EB] dark:bg-[#334155] w-full"></div>
                <ToggleRow
                  label="Show college tier publicly"
                  description="Display your educational background on your public profile."
                  checked={toggles.showCollege}
                  onChange={() => handleToggle("showCollege")}
                />
              </div>
            </div>
          </section>

          {/* SECTION 4 - LINKED ACCOUNTS */}
          <section id="linked" className="scroll-mt-[100px]">
            <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-8 shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.2)] border border-[#E5E7EB] dark:border-[#334155] transition-colors duration-300">
              <div className="mb-8">
                <h2 className="text-xl font-bold tracking-tight mb-1">Linked Accounts</h2>
                <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] font-medium">Manage your connected accounts.</p>
              </div>

              <div className="flex flex-col md:flex-row items-center justify-between p-5 bg-[#F7F6F3] dark:bg-[#0F172A] rounded-2xl border border-[#E5E7EB] dark:border-[#334155] mb-6">
                <div className="flex items-center gap-4 mb-4 md:mb-0">
                  <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center shadow-sm border border-[#E5E7EB] dark:border-[#334155]">
                    <svg className="w-5 h-5" viewBox="0 0 24 24">
                      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                    </svg>
                  </div>
                  <div>
                    <div className="font-bold text-[15px]">Google</div>
                    <div className="text-[13px] text-[#6B7280] dark:text-[#9CA3AF] font-medium">{email || "alex.morgan@example.com"}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 bg-[#E8F7F4] dark:bg-[#0F8B7E]/20 text-[#0F8B7E] dark:text-[#34D399] px-3 py-1.5 rounded-full border border-[#0F8B7E]/10">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" /></svg>
                  <span className="text-[11px] font-bold uppercase tracking-wider">Connected</span>
                </div>
              </div>

              <div className="flex flex-wrap gap-4">
                <button className="px-5 py-2.5 rounded-xl border border-[#E5E7EB] dark:border-[#334155] text-[14px] font-bold hover:bg-[#F7F6F3] dark:hover:bg-[#0F172A] transition-colors shadow-sm">
                  Connect Another Account
                </button>
                <button
                  onClick={() => router.push("/auth/login")}
                  className="px-5 py-2.5 rounded-xl border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 text-[14px] font-bold hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors shadow-sm"
                >
                  Disconnect Account
                </button>
              </div>
            </div>
          </section>

          {/* SECTION 5 - APPEARANCE */}
          <section id="appearance" className="scroll-mt-[100px]">
            <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-8 shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.2)] border border-[#E5E7EB] dark:border-[#334155] transition-colors duration-300">
              <div className="mb-8">
                <h2 className="text-xl font-bold tracking-tight mb-1">Appearance</h2>
                <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] font-medium">Customize how GrowIn looks.</p>
              </div>

              <div className="max-w-xs">
                <label className="block text-[13px] font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider mb-3">Theme Preference</label>
                <div className="relative">
                  <select
                    value={mounted ? theme : "system"}
                    onChange={(e) => setTheme(e.target.value)}
                    className="w-full appearance-none bg-[#F7F6F3] dark:bg-[#0F172A] border border-[#E5E7EB] dark:border-[#334155] text-[#0F1720] dark:text-[#F3F4F6] text-[15px] font-medium rounded-xl px-4 py-3 pr-10 focus:outline-none focus:ring-2 focus:ring-[#0F8B7E]/50 transition-colors"
                  >
                    <option value="light">Light Mode</option>
                    <option value="dark">Dark Mode</option>
                    <option value="system">System Default</option>
                  </select>
                  <div className="absolute inset-y-0 right-0 flex items-center px-4 pointer-events-none text-[#6B7280] dark:text-[#9CA3AF]">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 6 - DANGER ZONE */}
          <section id="danger" className="scroll-mt-[100px]">
            <div className="bg-red-50 dark:bg-red-900/10 rounded-3xl p-8 shadow-[0_8px_30px_rgba(0,0,0,0.02)] border border-red-200 dark:border-red-900/30 transition-colors duration-300">
              <div className="mb-8">
                <h2 className="text-xl font-bold text-red-600 dark:text-red-400 tracking-tight mb-1">Danger Zone</h2>
                <p className="text-sm text-red-500/80 dark:text-red-400/80 font-medium">Irreversible and destructive actions.</p>
              </div>

              <div className="flex flex-wrap gap-4">
                <button
                  onClick={() => router.push("/auth/login")}
                  className="px-6 py-3 rounded-xl border border-red-200 dark:border-red-800 bg-white dark:bg-[#1E293B] text-red-600 dark:text-red-400 text-[14px] font-bold hover:bg-red-50 dark:hover:bg-red-900/20 transition-all shadow-sm"
                >
                  Log Out
                </button>
                <button
                  onClick={() => setShowDeleteModal(true)}
                  className="px-6 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-[14px] font-bold transition-all shadow-[0_2px_10px_rgba(220,38,38,0.3)]"
                >
                  Delete Account
                </button>
              </div>
            </div>
          </section>

        </div>
      </main>

      {/* CHANGE ROLE MODAL */}
      {isRoleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 dark:bg-black/60 backdrop-blur-sm p-4 transition-opacity">
          <div className="bg-white dark:bg-[#1E293B] w-full max-w-lg rounded-[2rem] p-8 shadow-2xl border border-[#E5E7EB] dark:border-[#334155] animate-in fade-in zoom-in-95 duration-200">
            <h2 className="text-2xl font-bold tracking-tight mb-2">Change your role</h2>
            <p className="text-[#6B7280] dark:text-[#9CA3AF] font-medium text-sm mb-8">Select how you want to use GrowIn.</p>

            <div className="space-y-3 mb-8">
              {[
                { id: "Pioneer", title: "Pioneer", desc: "Share your career journey and guide others." },
                { id: "Learner", title: "Learner", desc: "Get matched with paths and personalized advice." }
              ].map((role) => (
                <button
                  key={role.id}
                  onClick={() => setSelectedRole(role.id)}
                  className={`w-full text-left p-4 rounded-2xl border-2 transition-all duration-200 ${selectedRole === role.id
                    ? "border-[#0F8B7E] bg-[#E8F7F4] dark:bg-[#0F8B7E]/10"
                    : "border-[#E5E7EB] dark:border-[#334155] hover:border-[#0F8B7E]/50 bg-white dark:bg-[#0F172A]"
                    }`}
                >
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-bold text-[16px] text-[#0F1720] dark:text-[#F3F4F6]">{role.title}</span>
                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${selectedRole === role.id ? "border-[#0F8B7E] bg-[#0F8B7E]" : "border-[#D1D5DB] dark:border-[#475569]"
                      }`}>
                      {selectedRole === role.id && <span className="w-2 h-2 bg-white rounded-full"></span>}
                    </div>
                  </div>
                  <div className="text-[13px] text-[#6B7280] dark:text-[#9CA3AF] font-medium pr-8">{role.desc}</div>
                </button>
              ))}
            </div>

            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setIsRoleModalOpen(false)}
                className="px-6 py-3 rounded-xl font-bold text-[14px] text-[#6B7280] dark:text-[#9CA3AF] hover:bg-[#F7F6F3] dark:hover:bg-[#334155] transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleRoleChange}
                className="px-6 py-3 rounded-xl font-bold text-[14px] bg-[#0F1720] dark:bg-[#F3F4F6] text-white dark:text-[#0F1720] hover:bg-[#1F2937] dark:hover:bg-white shadow-md transition-all hover:-translate-y-0.5"
              >
                Confirm Change
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE ACCOUNT CONFIRMATION MODAL */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
          <div className="w-full max-w-md rounded-3xl border border-red-500/20 bg-[#111827] p-8 shadow-2xl">

            {/* Icon */}
            <div className="flex items-center justify-center w-14 h-14 rounded-2xl bg-red-500/10 border border-red-500/20 mb-6">
              <svg className="w-7 h-7 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
              </svg>
            </div>

            <h2 className="text-2xl font-bold text-white mb-3">Delete Account?</h2>

            <p className="text-gray-400 text-sm leading-relaxed mb-2">
              This action is <span className="text-red-400 font-semibold">permanent and irreversible</span>. Your account, profile, and all associated data will be completely removed.
            </p>
            <p className="text-gray-500 text-[13px] mb-8">You will not be able to recover your account after this.</p>

            <div className="flex items-center justify-end gap-3">
              <button
                disabled={isDeleting}
                onClick={() => setShowDeleteModal(false)}
                className="px-5 py-2.5 rounded-xl border border-gray-700 text-gray-300 hover:bg-gray-800 transition-all text-[14px] font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
              <button
                disabled={isDeleting}
                onClick={async () => {
                  setIsDeleting(true);
                  try {
                    const supabase = createClient();
                    const { data: { session } } = await supabase.auth.getSession();
                    if (!session) {
                      alert("No active session found. Please log in again.");
                      setIsDeleting(false);
                      return;
                    }
                    const res = await fetch("/api/delete-account", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ user_id: session.user.id }),
                    });
                    if (!res.ok) {
                      const data = await res.json();
                      throw new Error(data.error || "Deletion failed");
                    }
                    await supabase.auth.signOut();
                    router.push("/auth/login");
                  } catch (err) {
                    alert(err instanceof Error ? err.message : "Something went wrong. Please try again.");
                    setIsDeleting(false);
                  }
                }}
                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-[14px] font-bold transition-all shadow-[0_2px_10px_rgba(220,38,38,0.35)] disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isDeleting ? (
                  <>
                    <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4l3-3-3-3v4a8 8 0 00-8 8h4z" />
                    </svg>
                    Deleting...
                  </>
                ) : "Delete Forever"}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
// Helper Component for iOS-style Toggles
function ToggleRow({ label, description, checked, onChange }: { label: string, description: string, checked: boolean, onChange: () => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <div className="font-bold text-[15px] text-[#0F1720] dark:text-[#F3F4F6] mb-1">{label}</div>
        <div className="text-[13px] text-[#6B7280] dark:text-[#9CA3AF] font-medium">{description}</div>
      </div>
      <button
        onClick={onChange}
        className={`relative inline-flex h-7 w-12 flex-shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${checked ? 'bg-[#0F8B7E]' : 'bg-[#E5E7EB] dark:bg-[#334155]'}`}
      >
        <span className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${checked ? 'translate-x-5' : 'translate-x-0'}`} />
      </button>

    </div>

  );
}
