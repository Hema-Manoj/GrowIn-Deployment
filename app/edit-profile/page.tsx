"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { getActivePersonaClient } from "@/lib/supabase/personas";

// Import custom combobox and skill rating components from onboarding
import { SearchableAutocomplete, SearchableCombobox, DropdownSelect } from '@/components/ui/combobox';
import { SkillRatingStars } from '@/components/ui/skill-rating';

// Import constants
import { TECH_CITIES } from '@/lib/constants/cities';
import { DOMAINS } from '@/lib/constants/domains';
import { ROLES } from '@/lib/constants/roles';
import { WORK_LOCATIONS } from '@/lib/constants/workLocations';

// ── Types ────────────────────────────────────────────────────────────────────
type Skillset = { id: string; name: string; category: string | null };
type SkillEntry = { skillset_id: string; name: string; proficiency: string };

type FormData = {
  // Common fields
  name: string;
  avatar_url: string;
  college: string;
  college_tier: string;
  city: string;
  recruiter_visible: boolean;

  // Learner fields
  domain: string;
  target_role: string;      // users.target_role (Dream Role)
  desired_title: string;    // roles.title (Aspired Role)
  company_type: string;     // roles.company_type
  employment_type: string;  // roles.employment_type
  work_location: string;    // roles.location
  career_description: string; // roles.description
  target_next_role: string;  // roles.target_next_role

  // Pioneer fields
  job_title: string;        // roles.title
  company: string;          // roles.company
  role_status: 'current' | 'past'; // roles.status
  start_date: string;       // roles.start_date
  end_date: string;         // roles.end_date
  role_description: string; // roles.description
};

export default function EditProfilePage() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [role, setRole] = useState<'learner' | 'pioneer' | null>(null);

  // Consolidated Form State
  const [form, setForm] = useState<FormData>({
    name: "",
    avatar_url: "",
    college: "",
    college_tier: "",
    city: "",
    recruiter_visible: true,
    domain: "",
    target_role: "",
    desired_title: "",
    company_type: "",
    employment_type: "full_time",
    work_location: "",
    career_description: "",
    target_next_role: "",
    job_title: "",
    company: "",
    role_status: "current",
    start_date: "",
    end_date: "",
    role_description: "",
  });

  // Skills States
  const [skillsets, setSkillsets] = useState<Skillset[]>([]);
  const [skillsLoading, setSkillsLoading] = useState(true);
  const [selectedSkills, setSelectedSkills] = useState<SkillEntry[]>([]);
  const [skillSearch, setSkillSearch] = useState('');

  // Validation States
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);

    const loadProfileData = async () => {
      try {
        const supabase = createClient();
        const { data: { session } } = await supabase.auth.getSession();
        
        if (!session) {
          setIsLoading(false);
          return;
        }

        const currentUserId = session.user.id;
        setUserId(currentUserId);

        // 1. Fetch user record
        const { data: userData, error: userError } = await supabase
          .from("users")
          .select("*")
          .eq("id", currentUserId)
          .single();

        if (userError || !userData) {
          throw new Error(userError?.message || "Failed to load user profile.");
        }

        // Determine active persona context dynamically from the cookie
        const userRole = getActivePersonaClient();
        setRole(userRole);

        // 2. Fetch profile metadata from the corresponding isolated table
        let domainValue = "";
        let targetRoleValue = "";
        
        if (userRole === 'learner') {
          const { data: learnerProfile } = await supabase
            .from("learner_profiles")
            .select("domain, target_role")
            .eq("user_id", currentUserId)
            .maybeSingle();
          if (learnerProfile) {
            domainValue = learnerProfile.domain || "";
            targetRoleValue = learnerProfile.target_role || "";
          }
        } else {
          const { data: pioneerProfile } = await supabase
            .from("pioneer_profiles")
            .select("domain")
            .eq("user_id", currentUserId)
            .maybeSingle();
          if (pioneerProfile) {
            domainValue = pioneerProfile.domain || "";
          }
        }

        // 3. Fetch role record depending on user's active identity
        let roleData: any = null;
        if (userRole === 'learner') {
          const { data } = await supabase
            .from("roles")
            .select("*")
            .eq("user_id", currentUserId)
            .eq("status", "current")
            .eq("company", "(Aspiring)")
            .maybeSingle();
          roleData = data;
        } else {
          // For pioneers: only load the CURRENT pioneer role (not past roles)
          // This prevents loading a past role and accidentally re-submitting it
          const { data } = await supabase
            .from("roles")
            .select("*")
            .eq("user_id", currentUserId)
            .eq("status", "current")
            .neq("company", "(Aspiring)")
            .maybeSingle();
          roleData = data;
        }

        // 4. Fetch user's current skillsets scoped strictly by active persona
        const { data: userSkills } = await supabase
          .from("user_skillsets")
          .select(`
            skillset_id,
            proficiency,
            skillsets (
              id,
              name,
              category
            )
          `)
          .eq("user_id", currentUserId)
          .eq("persona", userRole);

        const initialSkills: SkillEntry[] = (userSkills || []).map((us: any) => ({
          skillset_id: us.skillset_id,
          name: us.skillsets?.name || '',
          proficiency: us.proficiency || ''
        }));

        // 5. Hydrate consolidated form state
        setForm({
          name: userData.name || "",
          avatar_url: userData.avatar_url || "",
          college: userData.college || "",
          college_tier: userData.college_tier || "",
          city: userData.city || "",
          recruiter_visible: userData.recruiter_visible ?? true,

          // Learner fields
          domain: domainValue,
          target_role: targetRoleValue, // Dream Role
          desired_title: roleData?.title || "", // Aspired Role
          company_type: roleData?.company_type || "",
          employment_type: roleData?.employment_type || "full_time",
          work_location: roleData?.location || "",
          career_description: roleData?.description || "",
          target_next_role: roleData?.target_next_role || "",

          // Pioneer fields
          job_title: roleData?.title || "",
          company: roleData?.company || "",
          role_status: (roleData?.status as 'current' | 'past') || "current",
          start_date: roleData?.start_date || "",
          end_date: roleData?.end_date || "",
          role_description: roleData?.description || "",
        });

        if (initialSkills.length > 0) {
          setSelectedSkills(initialSkills);
        }

        // 5. Fetch all master skillsets
        const { data: allSkillsets, error: skillsetsError } = await supabase
          .from("skillsets")
          .select("id, name, category")
          .order("category", { ascending: true, nullsFirst: false })
          .order("name", { ascending: true });

        if (skillsetsError) throw skillsetsError;
        setSkillsets(allSkillsets || []);

      } catch (err: any) {
        console.error("Error loading profile:", err);
        setSubmitError(err?.message || "Failed to load profile details.");
      } finally {
        setIsLoading(false);
        setSkillsLoading(false);
      }
    };

    loadProfileData();
  }, []);

  // Form Field Helpers
  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setFormErrors((prev) => {
      const next = { ...prev };
      delete next[name];
      return next;
    });
  };

  const setFieldValue = (field: keyof FormData, value: any) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFormErrors((prev) => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleToggle = () => {
    setForm((prev) => ({
      ...prev,
      recruiter_visible: !prev.recruiter_visible,
    }));
  };

  // Skill Selector Helpers
  const isSelected = (id: string) => selectedSkills.some((s) => s.skillset_id === id);

  const toggleSkill = (skill: Skillset) => {
    setSelectedSkills((prev) => {
      if (prev.some((s) => s.skillset_id === skill.id)) {
        return prev.filter((s) => s.skillset_id !== skill.id);
      }
      if (prev.length >= 10) return prev;
      return [...prev, { skillset_id: skill.id, name: skill.name, proficiency: '' }];
    });
    setFormErrors((prev) => {
      const next = { ...prev };
      delete next[`prof_${skill.id}`];
      return next;
    });
  };

  const setSkillProficiency = (skillset_id: string, proficiency: string) => {
    setSelectedSkills((prev) =>
      prev.map((s) => (s.skillset_id === skillset_id ? { ...s, proficiency } : s))
    );
    setFormErrors((prev) => {
      const next = { ...prev };
      delete next[`prof_${skillset_id}`];
      return next;
    });
  };

  // Skill Filtering and Grouping
  const filteredSkillsets = useMemo(
    () =>
      skillsets.filter((s) =>
        s.name.toLowerCase().includes(skillSearch.toLowerCase())
      ),
    [skillsets, skillSearch]
  );

  const groupedSkillsets = useMemo(() => {
    const groups: Record<string, Skillset[]> = {};
    filteredSkillsets.forEach((s) => {
      const cat = s.category ?? 'General';
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(s);
    });
    return groups;
  }, [filteredSkillsets]);

  // Client-Side Validation
  const validateForm = (): boolean => {
    const errs: Record<string, string> = {};
    
    if (!form.name.trim()) errs.name = 'Full name is required.';

    if (role === 'learner') {
      if (!form.target_role.trim()) errs.target_role = 'Dream role is required.';
    } else if (role === 'pioneer') {
      if (!form.job_title.trim()) errs.job_title = 'Job title is required.';
      if (!form.company.trim()) errs.company = 'Company name is required.';
      if (!form.start_date) errs.start_date = 'Start date is required.';
      
      if (form.role_status === 'past') {
        if (!form.end_date) {
          errs.end_date = 'End date is required for a past role.';
        } else if (form.start_date && new Date(form.end_date) <= new Date(form.start_date)) {
          errs.end_date = 'End date must be after start date.';
        }
      }
    }

    if (selectedSkills.length > 10) {
      errs._skills_limit = 'You can select a maximum of 10 skills.';
    }

    // Proficiency check
    for (const skill of selectedSkills) {
      if (!skill.proficiency) {
        errs[`prof_${skill.skillset_id}`] = 'Select a proficiency rating.';
      }
    }

    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  // Save Changes Submission Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!validateForm() || !userId) return;

    setIsSaving(true);

    try {
      let res: Response;
      
      if (role === 'learner') {
        res = await fetch('/api/onboarding/learner', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: form.name.trim(),
            avatar_url: form.avatar_url.trim() || null,
            college: form.college.trim() || null,
            college_tier: form.college_tier || null,
            city: form.city.trim() || null,
            recruiter_visible: form.recruiter_visible,
            domain: form.domain.trim() || null,
            target_role: form.target_role.trim() || null, // Dream Role
            desired_title: form.target_role.trim(), // Aspired Role title matches Dream Role
            company_type: form.company_type.trim() || null,
            employment_type: form.employment_type,
            work_location: form.work_location.trim() || null,
            career_description: form.career_description.trim() || null,
            target_next_role: form.target_next_role.trim() || null,
            skills: selectedSkills.map((s) => ({
              skillset_id: s.skillset_id,
              proficiency: s.proficiency,
            })),
          }),
        });
      } else {
        res = await fetch('/api/onboarding/pioneer', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: form.name.trim(),
            avatar_url: form.avatar_url.trim() || null,
            college: form.college.trim() || null,
            college_tier: form.college_tier || null,
            city: form.city.trim() || null,
            domain: form.domain.trim() || null,
            recruiter_visible: form.recruiter_visible,
            job_title: form.job_title.trim(),
            company: form.company.trim(),
            company_type: form.company_type.trim() || null,
            employment_type: form.employment_type,
            role_status: form.role_status,
            start_date: form.start_date,
            end_date: form.role_status === 'current' ? null : form.end_date || null,
            work_location: form.work_location.trim() || null,
            role_description: form.role_description.trim() || null,
            target_next_role: form.target_next_role.trim() || null,
            skills: selectedSkills.map((s) => ({
              skillset_id: s.skillset_id,
              proficiency: s.proficiency,
            })),
          }),
        });
      }

      const responseData = await res.json();
      if (!res.ok) {
        throw new Error(responseData.error || "Failed to update profile details.");
      }

      setIsSuccess(true);
      setTimeout(() => {
        router.push("/profile");
      }, 1500);

    } catch (err: any) {
      console.error("Failed to save changes:", err);
      setSubmitError(err?.message || "An unexpected error occurred while saving.");
      setIsSaving(false);
    }
  };

  // Prevent hydration mismatch
  if (!mounted) return null;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F7F6F3] dark:bg-[#0B1120] flex flex-col items-center justify-center font-semibold text-[#6B7280]">
        <svg className="animate-spin h-8 w-8 text-[#0F8B7E] mb-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>
        <span>Loading career identity details...</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F6F3] dark:bg-[#0B1120] text-[#0F1720] dark:text-[#F3F4F6] font-sans selection:bg-[#E8F7F4] selection:text-[#0F8B7E] dark:selection:bg-[#0F8B7E]/30 dark:selection:text-[#34D399] transition-colors duration-300 pb-32">
      
      {/* CSS Overrides to perfectly integrate Onboarding Comboboxes in Light & Dark Mode */}
      <style dangerouslySetInnerHTML={{__html: `
        .combobox-dark-support input {
          background-color: #F7F6F3 !important;
          color: #0F1720 !important;
          border-color: #E5E7EB !important;
        }
        .combobox-dark-support button.w-full {
          background-color: #F7F6F3 !important;
          color: #0F1720 !important;
          border-color: #E5E7EB !important;
        }
        .combobox-dark-support button {
          color: #6B7280 !important;
        }
        .combobox-dark-support ul {
          background-color: #FFFFFF !important;
          border-color: #E5E7EB !important;
        }
        .combobox-dark-support li {
          color: #0F1720 !important;
        }
        .combobox-dark-support li:hover {
          background-color: rgba(95, 211, 196, 0.15) !important;
        }

        /* Dark mode overrides */
        .dark .combobox-dark-support input {
          background-color: #0F172A !important;
          color: #F3F4F6 !important;
          border-color: #334155 !important;
        }
        .dark .combobox-dark-support button.w-full {
          background-color: #0F172A !important;
          color: #F3F4F6 !important;
          border-color: #334155 !important;
        }
        .dark .combobox-dark-support button {
          color: #9CA3AF !important;
        }
        .dark .combobox-dark-support ul {
          background-color: #1E293B !important;
          border-color: #334155 !important;
        }
        .dark .combobox-dark-support li {
          color: #F3F4F6 !important;
        }
        .dark .combobox-dark-support li:hover {
          background-color: rgba(95, 211, 196, 0.15) !important;
        }
        .dark .combobox-dark-support .bg-\\[\\#F4F7F6\\]\\/30 {
          background-color: #0F172A !important;
        }
        .dark .combobox-dark-support .border-\\[\\#D9E5E2\\]\\/50 {
          border-color: #334155 !important;
        }
        .dark .combobox-dark-support input::placeholder {
          color: #4B5563 !important;
        }
      `}} />

      {/* MINIMAL NAVBAR */}
      <header className="sticky top-0 z-40 flex items-center px-6 lg:px-10 py-6 bg-[#F7F6F3]/80 dark:bg-[#0B1120]/80 backdrop-blur-md transition-colors duration-300">
        <Link
          href="/profile"
          className="group flex items-center gap-2 text-[14px] font-bold text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#0F8B7E] dark:hover:text-[#34D399] transition-colors"
        >
          <div className="w-8 h-8 rounded-full bg-white dark:bg-[#1E293B] border border-[#E5E7EB] dark:border-[#334155] flex items-center justify-center group-hover:border-[#0F8B7E]/30 dark:group-hover:border-[#34D399]/30 group-hover:shadow-sm transition-all">
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
          </div>
          Back to Profile
        </Link>
      </header>

      <main className="px-6 lg:px-10 max-w-3xl mx-auto mt-4 md:mt-8 flex flex-col gap-8 md:gap-10">
        {/* PAGE HEADER */}
        <div className="text-center md:text-left">
          <h1 className="text-3xl font-extrabold tracking-tight mb-2 text-[#0F1720] dark:text-[#F3F4F6]">
            Edit Profile
          </h1>
          <p className="text-[15px] text-[#6B7280] dark:text-[#9CA3AF] font-medium">
            Update your career identity, professional roles, and skillset levels.
          </p>
        </div>

        {submitError && (
          <div className="p-4 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 rounded-xl text-sm font-medium flex items-start gap-2">
            <svg className="w-4 h-4 mt-0.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <span>{submitError}</span>
          </div>
        )}

        {isSuccess && (
          <div className="p-4 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900 text-emerald-600 dark:text-emerald-400 rounded-xl text-sm font-semibold flex items-center gap-2 animate-bounce">
            <svg className="w-5 h-5 flex-shrink-0 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
            </svg>
            <span>Changes saved successfully! Redirecting to profile...</span>
          </div>
        )}

        {/* MAIN FORM CONTAINER */}
        <form
          onSubmit={handleSubmit}
          className="bg-[#FFFFFF] dark:bg-[#1E293B] rounded-[2rem] p-8 md:p-10 shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.2)] border border-[#E5E7EB] dark:border-[#334155] transition-colors duration-300 flex flex-col gap-12"
        >
          {/* SECTION 1 — BASIC PROFILE */}
          <section className="flex flex-col gap-6">
            <div className="border-b border-[#E5E7EB] dark:border-[#334155] pb-4">
              <h2 className="text-xl font-bold tracking-tight text-[#0F1720] dark:text-[#F3F4F6]">
                Basic Profile
              </h2>
            </div>

            <div className="flex flex-col gap-6">
              <div>
                <label className="block text-[13px] font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider mb-2">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  className={`w-full bg-[#F7F6F3] dark:bg-[#0F172A] border ${formErrors.name ? 'border-red-400 focus:ring-red-200' : 'border-[#E5E7EB] dark:border-[#334155]'} text-[#0F1720] dark:text-[#F3F4F6] text-[15px] font-medium rounded-xl px-4 py-3.5 focus:outline-none focus:ring-2 focus:ring-[#0F8B7E]/50 transition-colors`}
                  placeholder="Enter your full name"
                />
                {formErrors.name && (
                  <p className="mt-1 text-xs text-red-500 font-semibold">{formErrors.name}</p>
                )}
              </div>

              <div>
                <label className="block text-[13px] font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider mb-2">
                  Profile Photo URL
                </label>
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 flex-shrink-0 rounded-full bg-[#E8F7F4] dark:bg-[#0F8B7E]/20 text-[#0F8B7E] dark:text-[#34D399] flex items-center justify-center font-bold text-lg border border-[#0F8B7E]/20 overflow-hidden">
                    {form.avatar_url ? (
                      <img src={form.avatar_url} alt={form.name} className="w-full h-full object-cover" onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }} />
                    ) : (
                      form.name.charAt(0) || "?"
                    )}
                  </div>
                  <input
                    type="text"
                    name="avatar_url"
                    value={form.avatar_url}
                    onChange={handleChange}
                    placeholder="https://example.com/avatar.jpg"
                    className="flex-1 bg-[#F7F6F3] dark:bg-[#0F172A] border border-[#E5E7EB] dark:border-[#334155] text-[#0F1720] dark:text-[#F3F4F6] text-[15px] font-medium rounded-xl px-4 py-3.5 focus:outline-none focus:ring-2 focus:ring-[#0F8B7E]/50 transition-colors placeholder:text-[#9CA3AF] dark:placeholder:text-[#4B5563]"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 2 — ACADEMIC BACKGROUND */}
          <section className="flex flex-col gap-6">
            <div className="border-b border-[#E5E7EB] dark:border-[#334155] pb-4">
              <h2 className="text-xl font-bold tracking-tight text-[#0F1720] dark:text-[#F3F4F6]">
                Academic Background
              </h2>
            </div>

            <div className="flex flex-col gap-6">
              <div>
                <label className="block text-[13px] font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider mb-2">
                  College / Institution
                </label>
                <input
                  type="text"
                  name="college"
                  value={form.college}
                  onChange={handleChange}
                  className="w-full bg-[#F7F6F3] dark:bg-[#0F172A] border border-[#E5E7EB] dark:border-[#334155] text-[#0F1720] dark:text-[#F3F4F6] text-[15px] font-medium rounded-xl px-4 py-3.5 focus:outline-none focus:ring-2 focus:ring-[#0F8B7E]/50 transition-colors"
                  placeholder="Your college name (optional)"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-[13px] font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider mb-2">
                    College Tier
                  </label>
                  <div className="relative">
                    <select
                      name="college_tier"
                      value={form.college_tier}
                      onChange={handleChange}
                      className="w-full appearance-none bg-[#F7F6F3] dark:bg-[#0F172A] border border-[#E5E7EB] dark:border-[#334155] text-[#0F1720] dark:text-[#F3F4F6] text-[15px] font-medium rounded-xl px-4 py-3.5 pr-10 focus:outline-none focus:ring-2 focus:ring-[#0F8B7E]/50 transition-colors cursor-pointer"
                    >
                      <option value="">Select Tier (optional)</option>
                      <option value="tier1">Tier 1 — IIT / NIT / BITS</option>
                      <option value="tier2">Tier 2</option>
                      <option value="tier3">Tier 3</option>
                    </select>
                    <div className="absolute inset-y-0 right-0 flex items-center px-4 pointer-events-none text-[#6B7280] dark:text-[#9CA3AF]">
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
                      </svg>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[13px] font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider mb-2">
                    City / Location
                  </label>
                  <SearchableAutocomplete
                    value={form.city}
                    onChange={(val) => setFieldValue('city', val)}
                    options={TECH_CITIES}
                    placeholder="Select or search city"
                    className="combobox-dark-support"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 3 — CONDITIONAL ROLE-BASED EDITOR */}
          {role === 'learner' && (
            <section className="flex flex-col gap-6">
              <div className="border-b border-[#E5E7EB] dark:border-[#334155] pb-4">
                <h2 className="text-xl font-bold tracking-tight text-[#0F1720] dark:text-[#F3F4F6]">
                  Career Identity & Goals (Learner)
                </h2>
              </div>

              <div className="flex flex-col gap-6">
                <div>
                  <label className="block text-[13px] font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider mb-2">
                    Domain / Interest Area
                  </label>
                  <SearchableCombobox
                    value={form.domain}
                    onChange={(val) => setFieldValue('domain', val)}
                    options={DOMAINS}
                    placeholder="Select domain / interest area"
                    className="combobox-dark-support"
                  />
                </div>

                <div>
                  <label className="block text-[13px] font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider mb-2">
                    Dream Role <span className="text-red-500">*</span>
                  </label>
                  <SearchableAutocomplete
                    value={form.target_role}
                    onChange={(val) => setFieldValue('target_role', val)}
                    options={ROLES}
                    placeholder="Select long-term dream role"
                    hasError={!!formErrors.target_role}
                    className="combobox-dark-support"
                  />
                  {formErrors.target_role && (
                    <p className="mt-1 text-xs text-red-500 font-semibold">{formErrors.target_role}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-[13px] font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider mb-2">
                      Target Company Type
                    </label>
                    <input
                      type="text"
                      name="company_type"
                      value={form.company_type}
                      onChange={handleChange}
                      placeholder="e.g. Startup, MNC, FAANG"
                      className="w-full bg-[#F7F6F3] dark:bg-[#0F172A] border border-[#E5E7EB] dark:border-[#334155] text-[#0F1720] dark:text-[#F3F4F6] text-[15px] font-medium rounded-xl px-4 py-3.5 focus:outline-none focus:ring-2 focus:ring-[#0F8B7E]/50 transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-[13px] font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider mb-2">
                      Workplace Type
                    </label>
                    <DropdownSelect
                      value={form.work_location}
                      onChange={(val) => setFieldValue('work_location', val)}
                      options={WORK_LOCATIONS}
                      placeholder="Select preferred workplace type"
                      className="combobox-dark-support"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[13px] font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider mb-2">
                    Preferred Employment Type
                  </label>
                  <div className="relative">
                    <select
                      name="employment_type"
                      value={form.employment_type}
                      onChange={handleChange}
                      className="w-full appearance-none bg-[#F7F6F3] dark:bg-[#0F172A] border border-[#E5E7EB] dark:border-[#334155] text-[#0F1720] dark:text-[#F3F4F6] text-[15px] font-medium rounded-xl px-4 py-3.5 pr-10 focus:outline-none focus:ring-2 focus:ring-[#0F8B7E]/50 transition-colors cursor-pointer"
                    >
                      <option value="full_time">Full Time</option>
                      <option value="part_time">Part Time</option>
                      <option value="internship">Internship</option>
                      <option value="contract">Contract</option>
                      <option value="freelance">Freelance</option>
                      <option value="apprenticeship">Apprenticeship</option>
                    </select>
                    <div className="absolute inset-y-0 right-0 flex items-center px-4 pointer-events-none text-[#6B7280] dark:text-[#9CA3AF]">
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
                      </svg>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[13px] font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider mb-2">
                    Career Goals & Vision
                  </label>
                  <textarea
                    name="career_description"
                    value={form.career_description}
                    onChange={handleChange}
                    placeholder="Briefly describe what you're working towards and why..."
                    rows={3}
                    className="w-full bg-[#F7F6F3] dark:bg-[#0F172A] border border-[#E5E7EB] dark:border-[#334155] text-[#0F1720] dark:text-[#F3F4F6] text-[15px] font-medium rounded-xl px-4 py-3.5 focus:outline-none focus:ring-2 focus:ring-[#0F8B7E]/50 transition-colors resize-none"
                  />
                </div>

                <div>
                  <label className="block text-[13px] font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider mb-2">
                    Next Career Milestone
                  </label>
                  <input
                    type="text"
                    name="target_next_role"
                    value={form.target_next_role}
                    onChange={handleChange}
                    placeholder="e.g. Land my first React Developer role by Dec 2026"
                    className="w-full bg-[#F7F6F3] dark:bg-[#0F172A] border border-[#E5E7EB] dark:border-[#334155] text-[#0F1720] dark:text-[#F3F4F6] text-[15px] font-medium rounded-xl px-4 py-3.5 focus:outline-none focus:ring-2 focus:ring-[#0F8B7E]/50 transition-colors"
                  />
                </div>
              </div>
            </section>
          )}

          {role === 'pioneer' && (
            <section className="flex flex-col gap-6">
              <div className="border-b border-[#E5E7EB] dark:border-[#334155] pb-4">
                <h2 className="text-xl font-bold tracking-tight text-[#0F1720] dark:text-[#F3F4F6]">
                  Professional Identity & Experience (Pioneer)
                </h2>
              </div>

              <div className="flex flex-col gap-6">
                <div>
                  <label className="block text-[13px] font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider mb-2">
                    Domain / Field of Expertise
                  </label>
                  <SearchableCombobox
                    value={form.domain}
                    onChange={(val) => setFieldValue('domain', val)}
                    options={DOMAINS}
                    placeholder="Select expert domain"
                    className="combobox-dark-support"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-[13px] font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider mb-2">
                      Job Title / Role <span className="text-red-500">*</span>
                    </label>
                    <SearchableAutocomplete
                      value={form.job_title}
                      onChange={(val) => setFieldValue('job_title', val)}
                      options={ROLES}
                      placeholder="Select current or last job title"
                      hasError={!!formErrors.job_title}
                      className="combobox-dark-support"
                    />
                    {formErrors.job_title && (
                      <p className="mt-1 text-xs text-red-500 font-semibold">{formErrors.job_title}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-[13px] font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider mb-2">
                      Company Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="company"
                      value={form.company}
                      onChange={handleChange}
                      placeholder="Company you work at"
                      className={`w-full bg-[#F7F6F3] dark:bg-[#0F172A] border ${formErrors.company ? 'border-red-400 focus:ring-red-200' : 'border-[#E5E7EB] dark:border-[#334155]'} text-[#0F1720] dark:text-[#F3F4F6] text-[15px] font-medium rounded-xl px-4 py-3.5 focus:outline-none focus:ring-2 focus:ring-[#0F8B7E]/50 transition-colors`}
                    />
                    {formErrors.company && (
                      <p className="mt-1 text-xs text-red-500 font-semibold">{formErrors.company}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-[13px] font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider mb-2">
                      Company Type
                    </label>
                    <input
                      type="text"
                      name="company_type"
                      value={form.company_type}
                      onChange={handleChange}
                      placeholder="e.g. Startup, MNC, FAANG"
                      className="w-full bg-[#F7F6F3] dark:bg-[#0F172A] border border-[#E5E7EB] dark:border-[#334155] text-[#0F1720] dark:text-[#F3F4F6] text-[15px] font-medium rounded-xl px-4 py-3.5 focus:outline-none focus:ring-2 focus:ring-[#0F8B7E]/50 transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-[13px] font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider mb-2">
                      Workplace Type
                    </label>
                    <DropdownSelect
                      value={form.work_location}
                      onChange={(val) => setFieldValue('work_location', val)}
                      options={WORK_LOCATIONS}
                      placeholder="Select workplace type"
                      className="combobox-dark-support"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-[13px] font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider mb-2">
                      Employment Type
                    </label>
                    <div className="relative">
                      <select
                        name="employment_type"
                        value={form.employment_type}
                        onChange={handleChange}
                        className="w-full appearance-none bg-[#F7F6F3] dark:bg-[#0F172A] border border-[#E5E7EB] dark:border-[#334155] text-[#0F1720] dark:text-[#F3F4F6] text-[15px] font-medium rounded-xl px-4 py-3.5 pr-10 focus:outline-none focus:ring-2 focus:ring-[#0F8B7E]/50 transition-colors cursor-pointer"
                      >
                        <option value="full_time">Full Time</option>
                        <option value="part_time">Part Time</option>
                        <option value="internship">Internship</option>
                        <option value="contract">Contract</option>
                        <option value="freelance">Freelance</option>
                        <option value="apprenticeship">Apprenticeship</option>
                      </select>
                      <div className="absolute inset-y-0 right-0 flex items-center px-4 pointer-events-none text-[#6B7280] dark:text-[#9CA3AF]">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
                        </svg>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[13px] font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider mb-2">
                      Role Status
                    </label>
                    <div className="relative">
                      <select
                        name="role_status"
                        value={form.role_status}
                        onChange={(e) => {
                          const status = e.target.value as 'current' | 'past';
                          setForm((prev) => ({
                            ...prev,
                            role_status: status,
                            end_date: status === 'current' ? '' : prev.end_date
                          }));
                          setFormErrors((prev) => {
                            const next = { ...prev };
                            delete next.role_status;
                            delete next.end_date;
                            return next;
                          });
                        }}
                        className="w-full appearance-none bg-[#F7F6F3] dark:bg-[#0F172A] border border-[#E5E7EB] dark:border-[#334155] text-[#0F1720] dark:text-[#F3F4F6] text-[15px] font-medium rounded-xl px-4 py-3.5 pr-10 focus:outline-none focus:ring-2 focus:ring-[#0F8B7E]/50 transition-colors cursor-pointer"
                      >
                        <option value="current">Current Role</option>
                        <option value="past">Past Role</option>
                      </select>
                      <div className="absolute inset-y-0 right-0 flex items-center px-4 pointer-events-none text-[#6B7280] dark:text-[#9CA3AF]">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
                        </svg>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-[13px] font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider mb-2">
                      Start Date <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      name="start_date"
                      value={form.start_date}
                      onChange={handleChange}
                      className={`w-full bg-[#F7F6F3] dark:bg-[#0F172A] border ${formErrors.start_date ? 'border-red-400 focus:ring-red-200' : 'border-[#E5E7EB] dark:border-[#334155]'} text-[#0F1720] dark:text-[#F3F4F6] text-[15px] font-medium rounded-xl px-4 py-3.5 focus:outline-none focus:ring-2 focus:ring-[#0F8B7E]/50 transition-colors`}
                    />
                    {formErrors.start_date && (
                      <p className="mt-1 text-xs text-red-500 font-semibold">{formErrors.start_date}</p>
                    )}
                  </div>

                  {form.role_status === 'past' && (
                    <div>
                      <label className="block text-[13px] font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider mb-2">
                        End Date <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="date"
                        name="end_date"
                        value={form.end_date}
                        onChange={handleChange}
                        className={`w-full bg-[#F7F6F3] dark:bg-[#0F172A] border ${formErrors.end_date ? 'border-red-400 focus:ring-red-200' : 'border-[#E5E7EB] dark:border-[#334155]'} text-[#0F1720] dark:text-[#F3F4F6] text-[15px] font-medium rounded-xl px-4 py-3.5 focus:outline-none focus:ring-2 focus:ring-[#0F8B7E]/50 transition-colors`}
                      />
                      {formErrors.end_date && (
                        <p className="mt-1 text-xs text-red-500 font-semibold">{formErrors.end_date}</p>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-[13px] font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider mb-2">
                    Role Description
                  </label>
                  <textarea
                    name="role_description"
                    value={form.role_description}
                    onChange={handleChange}
                    placeholder="Brief description of key achievements or responsibilities..."
                    rows={3}
                    className="w-full bg-[#F7F6F3] dark:bg-[#0F172A] border border-[#E5E7EB] dark:border-[#334155] text-[#0F1720] dark:text-[#F3F4F6] text-[15px] font-medium rounded-xl px-4 py-3.5 focus:outline-none focus:ring-2 focus:ring-[#0F8B7E]/50 transition-colors resize-none"
                  />
                </div>
              </div>
            </section>
          )}

          {/* SECTION 4 — DYNAMIC SKILLS & STAR RATINGS */}
          <section className="flex flex-col gap-6">
            <div className="border-b border-[#E5E7EB] dark:border-[#334155] pb-4">
              <h2 className="text-xl font-bold tracking-tight text-[#0F1720] dark:text-[#F3F4F6]">
                Skills & Expertise
              </h2>
            </div>

            {skillsLoading ? (
              <div className="flex items-center justify-center py-6">
                <svg className="animate-spin h-6 w-6 text-[#0F8B7E] mr-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                <span className="text-sm text-[#6B7280] dark:text-[#9CA3AF]">Loading skill options...</span>
              </div>
            ) : (
              <div className="flex flex-col gap-6">
                {/* Search field */}
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[#6B7280] dark:text-[#9CA3AF]/60">
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </div>
                  <input
                    type="text"
                    value={skillSearch}
                    onChange={(e) => setSkillSearch(e.target.value)}
                    placeholder="Search skills catalog..."
                    className="w-full bg-[#F7F6F3] dark:bg-[#0F172A] border border-[#E5E7EB] dark:border-[#334155] text-[#0F1720] dark:text-[#F3F4F6] text-[15px] font-medium rounded-xl pl-11 pr-4 py-3.5 focus:outline-none focus:ring-2 focus:ring-[#0F8B7E]/50 transition-colors placeholder:text-[#9CA3AF] dark:placeholder:text-[#4B5563]"
                  />
                </div>

                {/* Skill selection limit helper feedback */}
                <div className="flex justify-between items-center text-xs mt-1 px-1">
                  <span className="text-[#6B7280] dark:text-[#9CA3AF]">
                    Select your core technical or domain skills.
                  </span>
                  {selectedSkills.length >= 10 ? (
                    <span className="text-amber-600 dark:text-amber-400 font-semibold animate-pulse">
                      Maximum 10 skills selected.
                    </span>
                  ) : (
                    <span className="text-[#6B7280] dark:text-[#9CA3AF] font-medium">
                      {selectedSkills.length} / 10 selected
                    </span>
                  )}
                </div>

                {/* Skill Pills catalog */}
                <div className="space-y-4 max-h-60 overflow-y-auto pr-1">
                  {Object.keys(groupedSkillsets).length === 0 ? (
                    <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF] text-center py-4">No skills match your search.</p>
                  ) : (
                    Object.entries(groupedSkillsets).map(([cat, catSkills]) => (
                      <div key={cat} className="space-y-2">
                        <p className="text-[10px] font-bold tracking-widest uppercase text-[#6B7280] dark:text-[#9CA3AF]">{cat}</p>
                        <div className="flex flex-wrap gap-2">
                          {catSkills.map((skill) => {
                            const selected = isSelected(skill.id);
                            const limitReached = selectedSkills.length >= 10;
                            const disabled = !selected && limitReached;
                            return (
                              <button
                                key={skill.id}
                                type="button"
                                disabled={disabled}
                                onClick={() => toggleSkill(skill)}
                                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-all duration-200 border cursor-pointer ${
                                  selected
                                    ? 'bg-[#0F8B7E] text-white border-[#0F8B7E] shadow-sm'
                                    : disabled
                                      ? 'bg-[#F2F5F4] dark:bg-[#0F172A]/50 text-[#B0C0BC] dark:text-[#4B5563] border-[#E2EAE7] dark:border-[#334155]/60 cursor-not-allowed opacity-50'
                                      : 'bg-white dark:bg-[#0F172A] text-[#6B7280] dark:text-[#9CA3AF] border-[#E5E7EB] dark:border-[#334155] hover:border-[#0F8B7E]/50 hover:text-[#0F8B7E]'
                                }`}
                              >
                                {selected && (
                                  <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                  </svg>
                                )}
                                {skill.name}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Star Ratings list */}
                {selectedSkills.length > 0 && (
                  <div className="border-t border-[#E5E7EB] dark:border-[#334155] pt-6 flex flex-col gap-4">
                    <p className="text-sm font-bold tracking-wider uppercase text-[#0F8B7E] dark:text-[#34D399]">
                      Set Skill Levels ({selectedSkills.length} selected)
                    </p>
                    <div className="grid grid-cols-1 gap-3">
                      {selectedSkills.map((skill) => (
                        <div
                          key={skill.skillset_id}
                          className={`flex items-center justify-between bg-[#F7F6F3] dark:bg-[#0F172A] rounded-xl px-5 py-3.5 border ${
                            formErrors[`prof_${skill.skillset_id}`] ? 'border-red-400' : 'border-[#E5E7EB] dark:border-[#334155]'
                          } transition-all shadow-sm`}
                        >
                          <span className="text-[15px] font-semibold text-[#0F1720] dark:text-[#F3F4F6]">{skill.name}</span>
                          <div className="flex items-center gap-4">
                            <div className={formErrors[`prof_${skill.skillset_id}`] ? 'border border-red-300 rounded-lg p-0.5 bg-red-50/20' : ''}>
                              <SkillRatingStars
                                value={skill.proficiency}
                                onChange={(val) => setSkillProficiency(skill.skillset_id, val)}
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => toggleSkill({ id: skill.skillset_id, name: skill.name, category: null })}
                              className="text-[#6B7280] dark:text-[#9CA3AF] hover:text-red-500 dark:hover:text-red-400 transition-colors p-1 cursor-pointer"
                              aria-label={`Remove ${skill.name}`}
                            >
                              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                              </svg>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                    {Object.keys(formErrors).some((k) => k.startsWith('prof_')) && (
                      <p className="text-xs text-red-500 font-bold">
                        Please set a star-rating proficiency level for all selected skills.
                      </p>
                    )}
                    {formErrors._skills_limit && (
                      <p className="text-xs text-red-500 font-bold mt-2">
                        {formErrors._skills_limit}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* SECTION 5 — VISIBILITY */}
          <section className="flex flex-col gap-6">
            <div className="border-b border-[#E5E7EB] dark:border-[#334155] pb-4">
              <h2 className="text-xl font-bold tracking-tight text-[#0F1720] dark:text-[#F3F4F6]">
                Visibility
              </h2>
            </div>

            <div className="bg-[#F7F6F3] dark:bg-[#0F172A] p-5 rounded-2xl border border-[#E5E7EB] dark:border-[#334155]">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="font-bold text-[15px] text-[#0F1720] dark:text-[#F3F4F6] mb-1">
                    Visible to recruiters
                  </div>
                  <div className="text-[13px] text-[#6B7280] dark:text-[#9CA3AF] font-medium">
                    Allow recruiters to discover your profile.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleToggle}
                  className={`relative inline-flex h-7 w-12 flex-shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-[#0F8B7E]/50 ${form.recruiter_visible
                    ? "bg-[#0F8B7E]"
                    : "bg-[#E5E7EB] dark:bg-[#334155]"
                    }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${form.recruiter_visible
                      ? "translate-x-5"
                      : "translate-x-0"
                      }`}
                  />
                </button>
              </div>
            </div>
          </section>

          {/* BOTTOM ACTIONS */}
          <div className="pt-8 border-t border-[#E5E7EB] dark:border-[#334155] flex flex-col md:flex-row items-center justify-end gap-4 mt-2">
            <button
              type="button"
              onClick={() => router.push("/profile")}
              disabled={isSaving}
              className="w-full md:w-auto px-8 py-3.5 rounded-full border border-[#E5E7EB] dark:border-[#334155] text-[15px] font-bold text-[#0F1720] dark:text-[#F3F4F6] hover:bg-[#F7F6F3] dark:hover:bg-[#0F172A] transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="w-full md:w-auto px-8 py-3.5 rounded-full bg-[#0F8B7E] text-white text-[15px] font-bold hover:bg-[#16A394] transition-all shadow-[0_4px_14px_rgba(15,139,126,0.39)] hover:shadow-[0_6px_20px_rgba(15,139,126,0.39)] hover:-translate-y-0.5 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
            >
              {isSaving && (
                <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
              )}
              {isSaving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </main>
    </div >
  );
}
