'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { SearchableAutocomplete, SearchableCombobox, DropdownSelect } from '@/components/ui/combobox';
import { TECH_CITIES } from '@/lib/constants/cities';
import { DOMAINS } from '@/lib/constants/domains';
import { ROLES } from '@/lib/constants/roles';
import { COMPANY_TYPES } from '@/lib/constants/companyTypes';
import { WORK_LOCATIONS } from '@/lib/constants/workLocations';
import { SkillRatingStars } from '@/components/ui/skill-rating';

// ── Types ────────────────────────────────────────────────────────────────────

type Skillset = { id: string; name: string; category: string | null };
type SkillEntry = { skillset_id: string; name: string; proficiency: string };

type FormData = {
  // Step 1
  name: string;
  college: string;
  college_tier: string;
  city: string;
  recruiter_visible: boolean;
  // Step 2
  domain: string;
  job_title: string;
  company: string;
  company_type: string;
  employment_type: string;
  role_status: 'current' | 'past';
  start_date: string;
  end_date: string;
  work_location: string;
  role_description: string;
  target_next_role: string;
};

const STEP_LABELS = ['Profile', 'Role', 'Skills'];
const STEP_SUBTITLES = [
  'Tell us about yourself',
  'Share your professional background',
  'Showcase your expertise',
];

// ── Input helpers ─────────────────────────────────────────────────────────────

const inputClass = (hasError?: boolean) =>
  `w-full bg-white border ${
    hasError
      ? 'border-red-300 focus:border-red-400 focus:ring-red-100/30'
      : 'border-[#D9E5E2] focus:border-[#0F5C53] focus:ring-[#5FD3C4]/20'
  } rounded-xl px-4 py-3.5 outline-none transition-all duration-300 hover:border-[#1E8E7E] placeholder:text-[#6B7D79]/60 shadow-sm text-[#12312D]`;

const selectClass = (hasError?: boolean) =>
  `w-full appearance-none bg-white border ${
    hasError
      ? 'border-red-300 focus:border-red-400'
      : 'border-[#D9E5E2] focus:border-[#0F5C53] focus:ring-[#5FD3C4]/20'
  } rounded-xl px-4 py-3.5 outline-none transition-all duration-300 hover:border-[#1E8E7E] text-[#12312D] shadow-sm cursor-pointer`;

function FieldError({ msg }: { msg?: string }) {
  if (!msg) return null;
  return <p className="mt-1.5 text-xs text-red-500 font-medium">{msg}</p>;
}

function SectionHeader({ children }: { children: React.ReactNode }) {
  return (
    <div className="border-b border-[#D9E5E2] pb-2 mb-6">
      <h2 className="text-sm font-bold tracking-wider uppercase text-[#1E8E7E]">{children}</h2>
    </div>
  );
}

function SelectWrapper({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative">
      {children}
      <div className="absolute inset-y-0 right-0 flex items-center px-4 pointer-events-none text-[#6B7D79]">
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
        </svg>
      </div>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function PioneerOnboardingPage() {
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [stepErrors, setStepErrors] = useState<Record<string, string>>({});
  const [existingAlternateProfile, setExistingAlternateProfile] = useState<any>(null);

  const [form, setForm] = useState<FormData>({
    name: '',
    college: '',
    college_tier: '',
    city: '',
    recruiter_visible: true,
    domain: '',
    job_title: '',
    company: '',
    company_type: '',
    employment_type: 'full_time',
    role_status: 'current',
    start_date: '',
    end_date: '',
    work_location: '',
    role_description: '',
    target_next_role: '',
  });

  const [pastRoles, setPastRoles] = useState<Array<{
    id: string;
    title: string;
    company: string;
    company_type: string;
    work_location: string;
    employment_type: string;
    start_date: string;
    end_date: string;
    description: string;
    target_next_role: string;
  }>>([]);

  const addPastRole = () => {
    if (pastRoles.length >= 5) return;
    setPastRoles((prev) => [
      ...prev,
      {
        id: Math.random().toString(36).substr(2, 9),
        title: '',
        company: '',
        company_type: '',
        work_location: '',
        employment_type: 'full_time',
        start_date: '',
        end_date: '',
        description: '',
        target_next_role: '',
      },
    ]);
  };

  const removePastRole = (id: string) => {
    setPastRoles((prev) => prev.filter((r) => r.id !== id));
    // Clear errors associated with the removed past role
    setStepErrors((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((k) => {
        if (k.startsWith('past_')) delete next[k];
      });
      return next;
    });
  };

  const updatePastRoleField = (id: string, field: string, value: any) => {
    setPastRoles((prev) =>
      prev.map((r) => (r.id === id ? { ...r, [field]: value } : r))
    );
    // Clear error for this field
    setStepErrors((prev) => {
      const next = { ...prev };
      const index = pastRoles.findIndex((r) => r.id === id);
      delete next[`past_${field}_${index}`];
      return next;
    });
  };

  // Skillsets
  const [skillsets, setSkillsets] = useState<Skillset[]>([]);
  const [skillsLoading, setSkillsLoading] = useState(true);
  const [skillsEmpty, setSkillsEmpty] = useState(false);
  const [selectedSkills, setSelectedSkills] = useState<SkillEntry[]>([]);
  const [skillSearch, setSkillSearch] = useState('');

  // Fetch skillsets on mount and detect Learner alternate profile
  useEffect(() => {
    (async () => {
      try {
        const supabase = createClient();
        
        // 1. Fetch skillsets
        const { data, error } = await supabase
          .from('skillsets')
          .select('id, name, category')
          .order('category', { ascending: true, nullsFirst: false })
          .order('name', { ascending: true });
        if (error) throw error;
        setSkillsets(data ?? []);
        setSkillsEmpty(!data || data.length === 0);

        // 2. Alternate persona detection (Check if user has a Learner profile)
        const { data: { session } } = await supabase.auth.getSession();
        if (session) {
          const userId = session.user.id;
          const { data: learnerProfile } = await supabase
            .from('learner_profiles')
            .select('user_id')
            .eq('user_id', userId)
            .maybeSingle();

          if (learnerProfile) {
            const { data: userData } = await supabase
              .from('users')
              .select('name, avatar_url, college, college_tier, city')
              .eq('id', userId)
              .maybeSingle();
            
            if (userData) {
              setExistingAlternateProfile(userData);
            }
          }
        }
      } catch (e) {
        console.error('Onboarding initialization failed:', e);
        setSkillsEmpty(true);
      } finally {
        setSkillsLoading(false);
      }
    })();
  }, []);

  const handlePrefill = () => {
    if (!existingAlternateProfile) return;
    
    const hasExistingData = 
      form.name.trim() !== '' || 
      form.college.trim() !== '' || 
      form.college_tier.trim() !== '' || 
      form.city.trim() !== '';

    let shouldOverwrite = true;
    if (hasExistingData) {
      shouldOverwrite = window.confirm("Would you like to overwrite your current profile details with the details from your existing profile?");
    }

    if (shouldOverwrite) {
      setForm((prev) => ({
        ...prev,
        name: existingAlternateProfile.name || prev.name,
        college: existingAlternateProfile.college || prev.college,
        college_tier: existingAlternateProfile.college_tier || prev.college_tier,
        city: existingAlternateProfile.city || prev.city,
      }));
    }
  };

  // ── Field helpers ──────────────────────────────────────────────────────────

  const setField = <K extends keyof FormData>(key: K, value: FormData[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setStepErrors((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  // When role_status changes to 'current', clear end_date
  const setRoleStatus = (status: 'current' | 'past') => {
    setForm((prev) => ({ ...prev, role_status: status, end_date: status === 'current' ? '' : prev.end_date }));
    setStepErrors((prev) => {
      const next = { ...prev };
      delete next.role_status;
      delete next.end_date;
      return next;
    });
  };

  // ── Validation ─────────────────────────────────────────────────────────────

  const validateStep1 = (): boolean => {
    const errs: Record<string, string> = {};
    if (!form.name.trim()) errs.name = 'Full name is required.';
    setStepErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const validateStep2 = (): boolean => {
    const errs: Record<string, string> = {};
    if (!form.job_title.trim()) errs.job_title = 'Job title is required.';
    if (!form.company.trim()) errs.company = 'Company name is required.';
    if (!form.start_date) errs.start_date = 'Start date is required.';

    pastRoles.forEach((role, index) => {
      if (!role.title.trim()) {
        errs[`past_title_${index}`] = 'Job title is required.';
      }
      if (!role.company.trim()) {
        errs[`past_company_${index}`] = 'Company name is required.';
      }
      if (!role.start_date) {
        errs[`past_start_date_${index}`] = 'Start date is required.';
      }
      if (!role.end_date) {
        errs[`past_end_date_${index}`] = 'End date is required for a past role.';
      } else if (role.start_date && new Date(role.end_date) <= new Date(role.start_date)) {
        errs[`past_end_date_${index}`] = 'End date must be after start date.';
      }
    });

    setStepErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const validateStep3 = (): boolean => {
    const errs: Record<string, string> = {};
    if (selectedSkills.length > 10) {
      errs._skills_limit = 'You can select a maximum of 10 skills.';
    }
    for (const skill of selectedSkills) {
      if (!skill.proficiency) {
        errs[`prof_${skill.skillset_id}`] = 'Select a proficiency level.';
      }
    }
    setStepErrors(errs);
    return Object.keys(errs).length === 0;
  };

  // ── Navigation ─────────────────────────────────────────────────────────────

  const handleNext = () => {
    setSubmitError(null);
    if (step === 1 && !validateStep1()) return;
    if (step === 2 && !validateStep2()) return;
    setStep((s) => s + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBack = () => {
    setSubmitError(null);
    setStepErrors({});
    if (step === 1) return;
    setStep((s) => s - 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // ── Skill picker helpers ───────────────────────────────────────────────────

  const isSelected = (id: string) => selectedSkills.some((s) => s.skillset_id === id);

  const toggleSkill = (skill: Skillset) => {
    setSelectedSkills((prev) => {
      if (prev.some((s) => s.skillset_id === skill.id)) {
        return prev.filter((s) => s.skillset_id !== skill.id);
      }
      if (prev.length >= 10) return prev;
      return [...prev, { skillset_id: skill.id, name: skill.name, proficiency: '' }];
    });
    setStepErrors((prev) => {
      const next = { ...prev };
      delete next[`prof_${skill.id}`];
      return next;
    });
  };

  const setSkillProficiency = (skillset_id: string, proficiency: string) => {
    setSelectedSkills((prev) =>
      prev.map((s) => (s.skillset_id === skillset_id ? { ...s, proficiency } : s))
    );
    setStepErrors((prev) => {
      const next = { ...prev };
      delete next[`prof_${skillset_id}`];
      return next;
    });
  };

  const filteredSkillsets = useMemo(
    () => skillsets.filter((s) => s.name.toLowerCase().includes(skillSearch.toLowerCase())),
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

  // ── Submit ─────────────────────────────────────────────────────────────────

  const handleSubmit = async () => {
    if (!validateStep3()) return;
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch('/api/onboarding/pioneer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name.trim(),
          college: form.college.trim() || null,
          college_tier: form.college_tier || null,
          city: form.city.trim() || null,
          recruiter_visible: form.recruiter_visible,
          domain: form.domain.trim() || null,
          job_title: form.job_title.trim(),
          company: form.company.trim(),
          company_type: form.company_type.trim() || null,
          employment_type: form.employment_type,
          role_status: 'current',
          start_date: form.start_date,
          end_date: null,
          work_location: form.work_location.trim() || null,
          role_description: form.role_description.trim() || null,
          target_next_role: form.target_next_role.trim() || null,
          past_roles: pastRoles.map((r) => ({
            job_title: r.title.trim(),
            company: r.company.trim(),
            company_type: r.company_type.trim() || null,
            employment_type: r.employment_type,
            role_status: 'past',
            start_date: r.start_date,
            end_date: r.end_date || null,
            work_location: r.work_location.trim() || null,
            role_description: r.description.trim() || null,
            target_next_role: r.target_next_role.trim() || null,
          })),
          skills: selectedSkills.map((s) => ({
            skillset_id: s.skillset_id,
            proficiency: s.proficiency,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed to save onboarding data.');
      window.location.href = '/discovery';
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : 'An unexpected error occurred.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-[#F4F7F6] text-[#12312D] px-6 py-12 md:py-20 font-sans selection:bg-[#5FD3C4] selection:text-[#12312D] relative">

      {/* Back button */}
      {step === 1 ? (
        <Link
          href="/select-role"
          className="absolute top-6 left-6 md:top-10 md:left-10 z-10"
          aria-label="Back to role selection"
        >
          <BackIcon />
        </Link>
      ) : (
        <button
          onClick={handleBack}
          className="absolute top-6 left-6 md:top-10 md:left-10 z-10"
          aria-label="Back to previous step"
        >
          <BackIcon />
        </button>
      )}

      <div className="max-w-2xl mx-auto pt-10 md:pt-0">

        {/* Header */}
        <div className="mb-10 text-center">
          <div className="inline-flex items-center justify-center px-3 py-1 mb-6 rounded-full bg-white border border-[#D9E5E2] shadow-sm">
            <span className="text-xs font-semibold tracking-wide uppercase text-[#0F5C53]">GrowIn</span>
          </div>

          {/* Step progress */}
          <div className="flex justify-center items-center gap-2 mb-3">
            {STEP_LABELS.map((label, i) => (
              <div key={label} className="flex flex-col items-center gap-1">
                <div
                  className={`h-1.5 w-14 rounded-full transition-colors duration-300 ${
                    step > i + 1 ? 'bg-[#5FD3C4]' : step === i + 1 ? 'bg-[#0F5C53]' : 'bg-[#D9E5E2]'
                  }`}
                />
                <span
                  className={`text-[10px] font-semibold tracking-wide uppercase transition-colors ${
                    step === i + 1 ? 'text-[#0F5C53]' : 'text-[#D9E5E2]'
                  }`}
                >
                  {label}
                </span>
              </div>
            ))}
          </div>

          <h1 className="text-4xl md:text-5xl font-extrabold mb-3 tracking-tight text-[#12312D]">
            Pioneer Onboarding
          </h1>
          <p className="text-lg text-[#6B7D79]">{STEP_SUBTITLES[step - 1]}</p>
        </div>

        {/* Card */}
        <div className="bg-white/70 backdrop-blur-xl border border-[#D9E5E2] rounded-[2rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-8 md:p-12">

          {/* Global submit error */}
          {submitError && (
            <div className="mb-8 p-4 bg-red-50 border border-red-200 text-red-600 rounded-xl text-sm font-medium flex items-start gap-2">
              <svg className="w-4 h-4 mt-0.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              {submitError}
            </div>
          )}

          {/* ── STEP 1: Basic Profile ──────────────────────────────────────── */}
          {step === 1 && (
            <div className="space-y-8">
              <section className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#D9E5E2] pb-2 mb-6">
                  <h2 className="text-sm font-bold tracking-wider uppercase text-[#1E8E7E]">Basic Profile</h2>
                  {existingAlternateProfile && (
                    <button
                      type="button"
                      onClick={handlePrefill}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-full bg-[#E8F7F4] hover:bg-[#D4F2EC] text-[#0F8B7E] border border-[#BDE5DF] transition-all hover:scale-102 hover:shadow-sm"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M8 7v8a2 2 0 002 2h6M8 7V5a2 2 0 012-2h4a2 2 0 012 2v2m-6 0h6m-6 4h6m-6 4h6" />
                      </svg>
                      Prefill from existing profile
                    </button>
                  )}
                </div>

                <div>
                  <label className="block mb-2 text-sm font-medium text-[#12312D]">
                    Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setField('name', e.target.value)}
                    placeholder="Enter your full name"
                    className={inputClass(!!stepErrors.name)}
                  />
                  <FieldError msg={stepErrors.name} />
                </div>


              </section>

              <section className="space-y-5">
                <SectionHeader>Academic Background</SectionHeader>

                <div>
                  <label className="block mb-2 text-sm font-medium text-[#12312D]">College / Institution</label>
                  <input
                    type="text"
                    value={form.college}
                    onChange={(e) => setField('college', e.target.value)}
                    placeholder="Your college name (optional)"
                    className={inputClass()}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block mb-2 text-sm font-medium text-[#12312D]">College Tier</label>
                    <SelectWrapper>
                      <select
                        value={form.college_tier}
                        onChange={(e) => setField('college_tier', e.target.value)}
                        className={selectClass()}
                      >
                        <option value="">Select tier (optional)</option>
                        <option value="tier1">Tier 1</option>
                        <option value="tier2">Tier 2</option>
                        <option value="tier3">Tier 3</option>
                      </select>
                    </SelectWrapper>
                  </div>
                  <div>
                    <label className="block mb-2 text-sm font-medium text-[#12312D]">City / Location</label>
                    <SearchableAutocomplete
                      value={form.city}
                      onChange={(val) => setField('city', val)}
                      options={TECH_CITIES}
                      placeholder="Select or search city"
                      hasError={!!stepErrors.city}
                    />
                  </div>
                </div>
              </section>


            </div>
          )}

          {/* ── STEP 2: Professional Background ───────────────────────────── */}
          {step === 2 && (
            <div className="space-y-8">
              {/* Current Role Section */}
              <section className="space-y-5">
                <SectionHeader>Current Role Details</SectionHeader>

                <div>
                  <label className="block mb-2 text-sm font-medium text-[#12312D]">
                    Job Title / Current Role <span className="text-red-500">*</span>
                  </label>
                  <SearchableAutocomplete
                    value={form.job_title}
                    onChange={(val) => setField('job_title', val)}
                    options={ROLES}
                    placeholder="Select or search current role"
                    hasError={!!stepErrors.job_title}
                  />
                  <FieldError msg={stepErrors.job_title} />
                  <p className="mt-1 text-xs text-[#6B7D79]">This will appear on your Pioneer profile.</p>
                </div>

                <div>
                  <label className="block mb-2 text-sm font-medium text-[#12312D]">
                    Company / Organisation <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.company}
                    onChange={(e) => setField('company', e.target.value)}
                    placeholder="e.g. Razorpay, Google, your own startup"
                    className={inputClass(!!stepErrors.company)}
                  />
                  <FieldError msg={stepErrors.company} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block mb-2 text-sm font-medium text-[#12312D]">Company Type</label>
                    <DropdownSelect
                      value={form.company_type}
                      onChange={(val) => setField('company_type', val)}
                      options={COMPANY_TYPES}
                      placeholder="Select company type"
                      hasError={!!stepErrors.company_type}
                    />
                  </div>
                  <div>
                    <label className="block mb-2 text-sm font-medium text-[#12312D]">Workplace Type</label>
                    <DropdownSelect
                      value={form.work_location}
                      onChange={(val) => setField('work_location', val)}
                      options={WORK_LOCATIONS}
                      placeholder="Select workplace type"
                      hasError={!!stepErrors.work_location}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block mb-2 text-sm font-medium text-[#12312D]">Domain / Field</label>
                    <SearchableCombobox
                      value={form.domain}
                      onChange={(val) => setField('domain', val)}
                      options={DOMAINS}
                      placeholder="Select domain / field"
                      hasError={!!stepErrors.domain}
                    />
                  </div>
                  <div>
                    <label className="block mb-2 text-sm font-medium text-[#12312D]">Employment Type</label>
                    <SelectWrapper>
                      <select
                        value={form.employment_type}
                        onChange={(e) => setField('employment_type', e.target.value)}
                        className={selectClass()}
                      >
                        <option value="full_time">Full Time</option>
                        <option value="part_time">Part Time</option>
                        <option value="internship">Internship</option>
                        <option value="contract">Contract</option>
                        <option value="freelance">Freelance</option>
                        <option value="apprenticeship">Apprenticeship</option>
                      </select>
                    </SelectWrapper>
                  </div>
                </div>

                <div>
                  <label className="block mb-2 text-sm font-medium text-[#12312D]">
                    Start Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={form.start_date}
                    onChange={(e) => setField('start_date', e.target.value)}
                    max={new Date().toISOString().split('T')[0]}
                    className={inputClass(!!stepErrors.start_date)}
                  />
                  <FieldError msg={stepErrors.start_date} />
                </div>
              </section>

              {/* About Current Role */}
              <section className="space-y-5">
                <SectionHeader>About Your Current Role</SectionHeader>

                <div>
                  <label className="block mb-2 text-sm font-medium text-[#12312D]">Role Description</label>
                  <textarea
                    value={form.role_description}
                    onChange={(e) => setField('role_description', e.target.value)}
                    placeholder="Briefly describe what you do in this role. What do you build, lead, or contribute?"
                    rows={3}
                    className={`${inputClass()} resize-none`}
                  />
                </div>

                <div>
                  <label className="block mb-2 text-sm font-medium text-[#12312D]">Next Career Goal</label>
                  <input
                    type="text"
                    value={form.target_next_role}
                    onChange={(e) => setField('target_next_role', e.target.value)}
                    placeholder="e.g. Staff Engineer at a fintech unicorn, Start my own company"
                    className={inputClass()}
                  />
                </div>
              </section>

              {/* Past Roles Section */}
              <section className="space-y-6">
                <div className="flex items-center justify-between border-b border-[#D9E5E2] pb-2 mb-4">
                  <h2 className="text-sm font-bold tracking-wider uppercase text-[#1E8E7E]">Past Roles (Optional)</h2>
                  <span className="text-xs font-semibold text-[#6B7D79]">{pastRoles.length} / 5</span>
                </div>

                {pastRoles.map((role, index) => (
                  <div key={role.id} className="relative bg-[#F4F7F6]/50 border border-[#D9E5E2] rounded-[1.5rem] p-6 md:p-8 space-y-5 hover:border-[#1E8E7E]/30 transition-all">
                    <button
                      type="button"
                      onClick={() => removePastRole(role.id)}
                      className="absolute top-6 right-6 text-xs font-bold text-red-500 hover:text-red-600 flex items-center gap-1.5 transition-all"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                      Remove
                    </button>

                    <h3 className="text-xs font-bold text-[#0F5C53] uppercase tracking-wider">Past Role #{index + 1}</h3>

                    <div className="space-y-4">
                      <div>
                        <label className="block mb-2 text-xs font-semibold text-[#12312D]">
                          Job Title <span className="text-red-500">*</span>
                        </label>
                        <SearchableAutocomplete
                          value={role.title}
                          onChange={(val) => updatePastRoleField(role.id, 'title', val)}
                          options={ROLES}
                          placeholder="Select or search past role"
                          hasError={!!stepErrors[`past_title_${index}`]}
                        />
                        <FieldError msg={stepErrors[`past_title_${index}`]} />
                      </div>

                      <div>
                        <label className="block mb-2 text-xs font-semibold text-[#12312D]">
                          Company / Organisation <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={role.company}
                          onChange={(e) => updatePastRoleField(role.id, 'company', e.target.value)}
                          placeholder="e.g. Google, Razorpay"
                          className={inputClass(!!stepErrors[`past_company_${index}`])}
                        />
                        <FieldError msg={stepErrors[`past_company_${index}`]} />
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="block mb-2 text-xs font-semibold text-[#12312D]">Company Type</label>
                          <DropdownSelect
                            value={role.company_type}
                            onChange={(val) => updatePastRoleField(role.id, 'company_type', val)}
                            options={COMPANY_TYPES}
                            placeholder="Select company type"
                          />
                        </div>
                        <div>
                          <label className="block mb-2 text-xs font-semibold text-[#12312D]">Workplace Type</label>
                          <DropdownSelect
                            value={role.work_location}
                            onChange={(val) => updatePastRoleField(role.id, 'work_location', val)}
                            options={WORK_LOCATIONS}
                            placeholder="Select workplace type"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="block mb-2 text-xs font-semibold text-[#12312D]">Employment Type</label>
                          <SelectWrapper>
                            <select
                              value={role.employment_type}
                              onChange={(e) => updatePastRoleField(role.id, 'employment_type', e.target.value)}
                              className={selectClass()}
                            >
                              <option value="full_time">Full Time</option>
                              <option value="part_time">Part Time</option>
                              <option value="internship">Internship</option>
                              <option value="contract">Contract</option>
                              <option value="freelance">Freelance</option>
                              <option value="apprenticeship">Apprenticeship</option>
                            </select>
                          </SelectWrapper>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block mb-2 text-xs font-semibold text-[#12312D]">
                              Start Date <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="date"
                              value={role.start_date}
                              onChange={(e) => updatePastRoleField(role.id, 'start_date', e.target.value)}
                              max={new Date().toISOString().split('T')[0]}
                              className={inputClass(!!stepErrors[`past_start_date_${index}`])}
                            />
                            <FieldError msg={stepErrors[`past_start_date_${index}`]} />
                          </div>
                          <div>
                            <label className="block mb-2 text-xs font-semibold text-[#12312D]">
                              End Date <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="date"
                              value={role.end_date}
                              onChange={(e) => updatePastRoleField(role.id, 'end_date', e.target.value)}
                              min={role.start_date || undefined}
                              max={new Date().toISOString().split('T')[0]}
                              className={inputClass(!!stepErrors[`past_end_date_${index}`])}
                            />
                            <FieldError msg={stepErrors[`past_end_date_${index}`]} />
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="block mb-2 text-xs font-semibold text-[#12312D]">Role Description</label>
                        <textarea
                          value={role.description}
                          onChange={(e) => updatePastRoleField(role.id, 'description', e.target.value)}
                          placeholder="What did you build, lead, or contribute in this role?"
                          rows={2}
                          className={`${inputClass()} resize-none`}
                        />
                      </div>
                    </div>
                  </div>
                ))}

                {pastRoles.length < 5 && (
                  <button
                    type="button"
                    onClick={addPastRole}
                    className="w-full py-4 border-2 border-dashed border-[#D9E5E2] hover:border-[#1E8E7E] rounded-[1.5rem] flex items-center justify-center gap-2 text-sm font-semibold text-[#0F5C53] hover:text-[#1E8E7E] bg-white transition-all hover:shadow-sm"
                  >
                    <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
                    </svg>
                    Add Past Role
                  </button>
                )}
              </section>
            </div>
          )}

          {/* ── STEP 3: Skills ─────────────────────────────────────────────── */}
          {step === 3 && (
            <div className="space-y-6">
              <SectionHeader>Your Expertise</SectionHeader>

              {skillsLoading ? (
                <div className="flex items-center justify-center py-12">
                  <svg className="animate-spin h-8 w-8 text-[#0F5C53]" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                </div>
              ) : skillsEmpty ? (
                <div className="p-5 bg-amber-50 border border-amber-200 rounded-2xl text-sm text-amber-700">
                  <p className="font-semibold mb-1">⚠️ No skills found in the database.</p>
                  <p>The skills catalogue appears to be empty. You can complete onboarding now and add skills later from your profile settings.</p>
                </div>
              ) : (
                <>
                  {/* Search */}
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <svg className="h-5 w-5 text-[#6B7D79]/60" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                    </div>
                    <input
                      type="text"
                      value={skillSearch}
                      onChange={(e) => setSkillSearch(e.target.value)}
                      placeholder="Search expertise areas…"
                      className={`${inputClass()} pl-11`}
                    />
                  </div>

                  {/* Skill selection limit helper feedback */}
                  <div className="flex justify-between items-center text-xs mt-1 px-1">
                    <span className="text-[#6B7D79]">
                      Select your core technical or domain skills.
                    </span>
                    {selectedSkills.length >= 10 ? (
                      <span className="text-amber-600 font-semibold animate-pulse">
                        Maximum 10 skills selected.
                      </span>
                    ) : (
                      <span className="text-[#6B7D79] font-medium">
                        {selectedSkills.length} / 10 selected
                      </span>
                    )}
                  </div>

                  {/* Skill pills grouped by category */}
                  <div className="space-y-4 max-h-72 overflow-y-auto pr-1">
                    {Object.keys(groupedSkillsets).length === 0 ? (
                      <p className="text-sm text-[#6B7D79] text-center py-4">No skills match your search.</p>
                    ) : (
                      Object.entries(groupedSkillsets).map(([cat, catSkills]) => (
                        <div key={cat}>
                          <p className="text-[10px] font-bold tracking-widest uppercase text-[#6B7D79] mb-2">{cat}</p>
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
                                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-all duration-200 border ${
                                    selected
                                      ? 'bg-[#0F5C53] text-white border-[#0F5C53] shadow-sm'
                                      : disabled
                                        ? 'bg-[#F2F5F4] text-[#B0C0BC] border-[#E2EAE7] cursor-not-allowed opacity-60'
                                        : 'bg-white text-[#6B7D79] border-[#D9E5E2] hover:border-[#1E8E7E]/60 hover:text-[#0F5C53]'
                                  }`}
                                >
                                  {selected && (
                                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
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

                  {/* Selected skills with proficiency */}
                  {selectedSkills.length > 0 && (
                    <div className="border-t border-[#D9E5E2] pt-6">
                      <p className="text-sm font-bold tracking-wider uppercase text-[#1E8E7E] mb-4">
                        {selectedSkills.length} skill{selectedSkills.length !== 1 ? 's' : ''} selected — set your level
                      </p>
                      <div className="space-y-3">
                        {selectedSkills.map((skill) => (
                          <div
                            key={skill.skillset_id}
                            className={`flex items-center gap-3 bg-white rounded-xl p-3.5 border ${
                              stepErrors[`prof_${skill.skillset_id}`] ? 'border-red-300' : 'border-[#D9E5E2]'
                            } shadow-sm`}
                          >
                            <span className="flex-1 text-sm font-semibold text-[#12312D]">{skill.name}</span>
                            <div className={stepErrors[`prof_${skill.skillset_id}`] ? 'border border-red-300 rounded-lg p-0.5 bg-red-50/20' : ''}>
                              <SkillRatingStars
                                value={skill.proficiency}
                                onChange={(val) => setSkillProficiency(skill.skillset_id, val)}
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => toggleSkill({ id: skill.skillset_id, name: skill.name, category: null })}
                              className="text-[#6B7D79] hover:text-red-400 transition-colors p-1"
                              aria-label={`Remove ${skill.name}`}
                            >
                              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                              </svg>
                            </button>
                          </div>
                        ))}
                      </div>
                      {Object.keys(stepErrors).some((k) => k.startsWith('prof_')) && (
                        <p className="mt-3 text-xs text-red-500 font-medium">
                          Please select a proficiency level for every chosen skill.
                        </p>
                      )}
                      {stepErrors._skills_limit && (
                        <p className="mt-3 text-xs text-red-500 font-semibold">
                          {stepErrors._skills_limit}
                        </p>
                      )}
                    </div>
                  )}

                  {selectedSkills.length === 0 && (
                    <p className="text-xs text-[#6B7D79] text-center">
                      Skills are optional — you can always add them later from your profile.
                    </p>
                  )}
                </>
              )}
            </div>
          )}

          {/* ── Navigation ─────────────────────────────────────────────────── */}
          <div
            className={`pt-8 border-t border-[#D9E5E2] flex ${
              step > 1 ? 'justify-between' : 'justify-end'
            } items-center gap-4`}
          >
            {step > 1 && (
              <button
                type="button"
                onClick={handleBack}
                className="px-6 py-3 rounded-xl border border-[#D9E5E2] text-[#6B7D79] font-medium hover:bg-white hover:border-[#1E8E7E]/40 hover:text-[#0F5C53] transition-all duration-200"
              >
                ← Back
              </button>
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={handleNext}
                className="px-10 py-3.5 bg-[#0F5C53] text-white font-medium rounded-xl shadow-[0_4px_14px_0_rgba(15,92,83,0.39)] hover:bg-[#1E8E7E] hover:shadow-[0_6px_20px_rgba(15,92,83,0.23)] hover:-translate-y-0.5 transition-all duration-200 focus:outline-none focus:ring-4 focus:ring-[#5FD3C4]/50"
              >
                Continue →
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="px-10 py-3.5 bg-[#0F5C53] text-white font-medium rounded-xl shadow-[0_4px_14px_0_rgba(15,92,83,0.39)] hover:bg-[#1E8E7E] hover:shadow-[0_6px_20px_rgba(15,92,83,0.23)] hover:-translate-y-0.5 transition-all duration-200 focus:outline-none focus:ring-4 focus:ring-[#5FD3C4]/50 disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isSubmitting && (
                  <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                )}
                {isSubmitting ? 'Saving…' : 'Complete Setup →'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Shared sub-components ─────────────────────────────────────────────────────

function BackIcon() {
  return (
    <div className="flex items-center justify-center w-10 h-10 rounded-full bg-white/80 backdrop-blur-sm border border-[#D9E5E2] hover:bg-white hover:border-[#1E8E7E] hover:shadow-[0_4px_12px_rgba(30,142,126,0.15)] transition-all duration-300 text-[#6B7D79] hover:text-[#0F5C53]">
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 19l-7-7 7-7" />
      </svg>
    </div>
  );
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-[#5FD3C4] focus:ring-offset-2 ${
        checked ? 'bg-[#0F5C53]' : 'bg-[#D9E5E2]'
      }`}
    >
      <span
        aria-hidden="true"
        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  );
}