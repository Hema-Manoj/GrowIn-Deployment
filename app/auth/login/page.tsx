"use client";

import { createClient } from "@/lib/supabase/client";
import Link from "next/link";

const getURL = () => {
    let url =
        process.env.NEXT_PUBLIC_SITE_URL ??
        process.env.NEXT_PUBLIC_VERCEL_URL ??
        "http://localhost:3000/";

    url = url.includes("http") ? url : `https://${url}`;

    if (!url.endsWith("/")) url += "/";

    return url;
};

export default function LoginPage() {
    const supabase = createClient();

    const handleGoogleLogin = async () => {
        await supabase.auth.signInWithOAuth({
            provider: "google",
            options: {
                redirectTo: `${getURL()}select-role`,
            },
        });
    };

    return (
        <div className="min-h-screen flex flex-col font-sans bg-[#F7F6F3] selection:bg-[#E8F7F4] selection:text-[#0F8B7E]">

            {/* Navbar */}
            <header className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-6 lg:px-10 py-4 bg-[#F7F6F3]/80 backdrop-blur-md border-b border-[#E5E7EB]">
                <div className="flex-1 flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-[#0F8B7E] flex items-center justify-center text-white font-bold text-sm shadow-sm">G</div>
                    <span className="text-xl font-bold text-[#0F1720] tracking-tight">GrowIn</span>
                </div>
                <nav className="hidden lg:flex items-center justify-center gap-8 text-sm font-medium text-[#6B7280]">
                    <Link href="#how-it-works" onClick={(e) => { e.preventDefault(); document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' }); }} className="hover:text-[#0F1720] transition-colors">How it works</Link>
                    <Link href="#explore-paths" className="hover:text-[#0F1720] transition-colors">Explore paths</Link>
                    <Link href="#ai-features" onClick={(e) => { e.preventDefault(); document.getElementById('ai-features')?.scrollIntoView({ behavior: 'smooth' }); }} className="hover:text-[#0F1720] transition-colors">AI features</Link>
                </nav>
                <div className="flex-1 hidden lg:flex justify-end">
                </div>
            </header>

            <main className="flex flex-col flex-1">

                {/* HERO SECTION */}
                <section className="flex flex-col lg:flex-row mt-[73px] lg:mt-0 min-h-[calc(100vh-73px)] lg:h-screen border-b border-[#E5E7EB]">

                    {/* LEFT SIDE: Hero Section */}
                    <div className="relative flex-1 flex flex-col justify-center px-6 py-16 lg:px-20 lg:py-0 overflow-hidden bg-[#F7F6F3]">

                        {/* Subtle Grid Background */}
                        <div className="absolute inset-0 z-0 pointer-events-none" style={{ backgroundImage: 'linear-gradient(to right, #ECE9E2 1px, transparent 1px), linear-gradient(to bottom, #ECE9E2 1px, transparent 1px)', backgroundSize: '40px 40px' }}></div>
                        <div className="absolute inset-0 z-0 bg-gradient-to-b lg:bg-gradient-to-r from-transparent via-[#F7F6F3]/50 to-[#F7F6F3] pointer-events-none"></div>

                        {/* Soft radial teal glow */}
                        <div className="absolute top-1/2 left-1/4 -translate-y-1/2 w-[500px] h-[500px] bg-[#E8F7F4] rounded-full blur-[100px] pointer-events-none"></div>

                        <div className="relative z-10 max-w-xl mx-auto lg:mx-0 w-full">
                            {/* Headline */}
                            <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-[#0F1720] leading-[1.05] tracking-tight mb-6">
                                Career advice <br />
                                that maps your <br />
                                <span className="relative inline-block text-[#6B7280]/40 line-through decoration-[#0F1720]/20 mr-2 md:mr-3 font-bold">guesswork</span>
                                <span className="relative inline-block mt-2 md:mt-0">
                                    <span className="absolute -inset-1 bg-[#E8F7F4] -z-10 rounded-lg transform -rotate-1"></span>
                                    <span className="text-[#0F8B7E]">background</span>
                                </span> <br />
                                exactly.
                            </h1>

                            {/* Supporting Paragraph */}
                            <p className="text-base md:text-lg text-[#6B7280] leading-relaxed mb-8 max-w-[500px] font-medium">
                                No cold outreach. No generic tips. <br className="hidden md:block" />
                                Real paths documented by people who got here from exactly where you are — matched by AI, scored for freshness.
                            </p>

                            {/* Feature Cards */}
                            <div className="flex flex-wrap gap-2.5 max-w-[550px] mb-12 lg:mb-0">
                                {['Real journeys', 'AI matched', 'Verified pioneers', 'Fresh insights', 'Privacy-first'].map((feature, i) => (
                                    <div key={i} className="flex items-center gap-2 px-3 py-1.5 bg-white rounded-2xl border border-[#E5E7EB] shadow-[0_2px_10px_rgba(0,0,0,0.02)] text-sm font-semibold text-[#0F1720] hover:-translate-y-1 hover:shadow-[0_8px_20px_rgba(0,0,0,0.06)] hover:border-[#E8F7F4] transition-all duration-300 cursor-default">
                                        <svg className="w-4 h-4 text-[#16A394]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                                        </svg>
                                        {feature}
                                    </div>
                                ))}
                            </div>
                        </div>

                    </div>

                    {/* RIGHT SIDE: Auth Card */}
                    <div className="flex-1 flex items-center justify-center p-6 lg:p-16 bg-[#F7F6F3] relative lg:h-screen">
                        {/* Inner shadow/gradient border for the split line */}
                        <div className="absolute inset-y-0 left-0 w-px bg-gradient-to-b from-transparent via-[#E5E7EB] to-transparent hidden lg:block"></div>

                        <div className="w-full max-w-[400px] bg-white rounded-[2rem] p-8 lg:p-12 shadow-[0_8px_40px_rgba(0,0,0,0.04)] border border-[#E5E7EB] relative z-10 flex flex-col items-center hover:shadow-[0_16px_60px_rgba(0,0,0,0.06)] transition-shadow duration-500">

                            <div className="mb-8 text-center flex flex-col items-center">
                                <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#E8F7F4] text-[#0F8B7E] mb-5 shadow-sm border border-[#0F8B7E]/10">
                                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                    </svg>
                                </div>
                                <h2 className="text-2xl font-extrabold text-[#0F1720] mb-2 tracking-tight">Welcome to GrowIn</h2>
                                <p className="text-[#6B7280] font-medium text-sm text-center">Sign in to start your personalized career journey.</p>
                            </div>

                            <button
                                onClick={handleGoogleLogin}
                                className="w-full flex items-center justify-center gap-3 px-6 py-3.5 bg-white border border-[#E5E7EB] rounded-2xl text-[#0F1720] font-bold text-[15px] shadow-[0_2px_8px_rgba(0,0,0,0.04)] hover:shadow-[0_8px_24px_rgba(0,0,0,0.08)] hover:border-[#E5E7EB] hover:-translate-y-0.5 transition-all duration-300"
                            >
                                <svg className="w-5 h-5" viewBox="0 0 24 24">
                                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                                </svg>
                                Continue with Google
                            </button>

                            <p className="mt-6 text-center text-[11px] text-[#6B7280] font-medium leading-relaxed max-w-[260px]">
                                By signing in, you agree to our <br />
                                <Link href="#" className="text-[#0F1720] hover:text-[#0F8B7E] underline decoration-[#E5E7EB] hover:decoration-[#0F8B7E] underline-offset-4 transition-colors">Terms of Service</Link> and <Link href="#" className="text-[#0F1720] hover:text-[#0F8B7E] underline decoration-[#E5E7EB] hover:decoration-[#0F8B7E] underline-offset-4 transition-colors">Privacy Policy</Link>.
                            </p>
                        </div>
                    </div>
                </section>

                {/* HOW IT WORKS SECTION */}
                <section id="how-it-works" className="py-16 lg:py-0 lg:min-h-screen lg:flex lg:flex-col lg:justify-center px-6 lg:px-20 bg-[#F7F6F3] relative overflow-hidden">
                    {/* Subtle Grid Background */}
                    <div className="absolute inset-0 z-0 pointer-events-none" style={{ backgroundImage: 'linear-gradient(to right, #ECE9E2 1px, transparent 1px), linear-gradient(to bottom, #ECE9E2 1px, transparent 1px)', backgroundSize: '40px 40px' }}></div>
                    <div className="absolute inset-0 z-0 bg-gradient-to-b from-[#F7F6F3] via-transparent to-[#F7F6F3] pointer-events-none"></div>

                    <div className="max-w-7xl mx-auto w-full relative z-10 flex flex-col lg:flex-row gap-12 lg:gap-20 items-center">

                        {/* LEFT COLUMN: Text & Timeline */}
                        <div className="flex-1 lg:max-w-xl">
                            <div className="inline-block mb-4">
                                <span className="text-[11px] font-bold text-[#0F8B7E] tracking-widest uppercase bg-[#E8F7F4] px-3 py-1 rounded-full border border-[#0F8B7E]/10">HOW IT WORKS</span>
                            </div>

                            <h2 className="text-3xl lg:text-4xl font-extrabold text-[#0F1720] leading-[1.1] tracking-tight mb-4">
                                One 15-minute interview.<br />
                                Infinite guidance.
                            </h2>

                            <p className="text-base md:text-lg text-[#6B7280] leading-relaxed mb-10 font-medium max-w-lg">
                                We flipped the mentorship model.<br className="hidden md:block" />
                                Instead of asking busy professionals to commit ongoing time, we ask them to document their journey once — then AI does the heavy lifting forever.
                            </p>

                            {/* Vertical Step Timeline */}
                            <div className="relative pl-4 border-l-2 border-[#E5E7EB] space-y-8">

                                {/* STEP 1 */}
                                <div className="relative">
                                    <div className="absolute -left-[25px] top-0.5 w-6 h-6 rounded-full bg-[#0F8B7E] flex items-center justify-center text-white text-xs font-bold ring-4 ring-[#F7F6F3]">1</div>
                                    <h3 className="text-lg font-bold text-[#0F1720] mb-1">Pioneer documents their path</h3>
                                    <p className="text-[14px] text-[#6B7280] leading-relaxed font-medium">An AI interviews you for 15 minutes, extracting what actually worked. No writing — just a conversation. Your knowledge gets structured, tagged, and published.</p>
                                </div>

                                {/* STEP 2 */}
                                <div className="relative opacity-70 transition-opacity hover:opacity-100">
                                    <div className="absolute -left-[25px] top-0.5 w-6 h-6 rounded-full bg-[#E5E7EB] flex items-center justify-center text-[#6B7280] text-xs font-bold ring-4 ring-[#F7F6F3]">2</div>
                                    <h3 className="text-lg font-bold text-[#0F1720] mb-1">Background Mirror Matching</h3>
                                    <p className="text-[14px] text-[#6B7280] leading-relaxed font-medium">AI surfaces threads from pioneers who started from your exact college tier, degree, city, and context. Not just 'same job' — same starting point.</p>
                                </div>

                                {/* STEP 3 */}
                                <div className="relative opacity-70 transition-opacity hover:opacity-100">
                                    <div className="absolute -left-[25px] top-0.5 w-6 h-6 rounded-full bg-[#E5E7EB] flex items-center justify-center text-[#6B7280] text-xs font-bold ring-4 ring-[#F7F6F3]">3</div>
                                    <h3 className="text-lg font-bold text-[#0F1720] mb-1">Temporal Decay Scoring</h3>
                                    <p className="text-[14px] text-[#6B7280] leading-relaxed font-medium">Every insight is stamped with age and a confidence score. A 2-year-old interview tip gets flagged. You always know what's still relevant.</p>
                                </div>

                            </div>
                        </div>
                        {/* RIGHT COLUMN: Interview UI Mockup */}
                        <div className="flex-1 flex items-center justify-center lg:justify-end w-full">
                            <div className="w-full max-w-[420px] bg-white rounded-3xl shadow-[0_20px_60px_rgba(0,0,0,0.06)] border border-[#E5E7EB] overflow-hidden">

                                {/* Top Bar */}
                                <div className="flex items-center justify-between px-4 py-3 border-b border-[#E5E7EB] bg-white">
                                    <div className="flex items-center gap-2">
                                        <div className="w-6 h-6 rounded-md bg-[#0F8B7E] flex items-center justify-center text-white font-bold text-xs">G</div>
                                        <span className="text-sm font-bold text-[#0F1720]">GrowIn</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className="text-[10px] font-bold text-[#0F8B7E] bg-[#E8F7F4] px-2 py-0.5 rounded-full border border-[#0F8B7E]/10 tracking-wider uppercase">Background</span>
                                        <span className="text-[11px] font-semibold text-[#6B7280]">1 of 7</span>
                                        <svg className="w-4 h-4 text-[#6B7280] animate-spin" fill="none" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"></circle>
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4l3-3-3-3v4a8 8 0 00-8 8h4z"></path>
                                        </svg>
                                    </div>
                                </div>

                                {/* Chat Area */}
                                <div className="px-4 py-4 space-y-3 bg-[#F7F6F3] relative">

                                    {/* AI Opening Message */}
                                    <div className="flex gap-2.5 items-start">
                                        <div className="w-7 h-7 rounded-full bg-[#0F8B7E] flex items-center justify-center text-white text-[10px] font-bold shrink-0 mt-0.5">G</div>
                                        <div className="bg-white rounded-2xl rounded-tl-sm px-4 py-3 border border-[#E5E7EB] shadow-[0_2px_8px_rgba(0,0,0,0.03)]">
                                            <p className="text-[12px] text-[#0F1720] leading-relaxed font-medium">
                                                Welcome to GrowIn. Tell us where you started — your educational background, the city you were in, and what resources or constraints shaped your situation.
                                            </p>
                                        </div>
                                    </div>

                                    {/* User Reply */}
                                    <div className="flex justify-end">
                                        <div className="bg-[#0F8B7E] rounded-2xl rounded-tr-sm px-4 py-3 max-w-[80%]">
                                            <p className="text-[12px] text-white leading-relaxed font-medium">
                                                Tier-3 college in Bhopal, no mentors, mostly self-taught through YouTube juggling academics and limited time.
                                            </p>
                                        </div>
                                    </div>

                                    {/* AI Clarifying Question */}
                                    <div className="flex gap-2.5 items-start">
                                        <div className="w-7 h-7 rounded-full bg-[#0F8B7E] flex items-center justify-center text-white text-[10px] font-bold shrink-0 mt-0.5">G</div>
                                        <div className="space-y-1">
                                            <div className="bg-white rounded-2xl rounded-tl-sm px-4 py-3 border border-[#E5E7EB] shadow-[0_2px_8px_rgba(0,0,0,0.03)]">
                                                <p className="text-[12px] text-[#0F1720] leading-relaxed font-medium">That gives us a good understanding. What was your starting skill level before you began learning?</p>
                                            </div>
                                            <p className="text-[10px] font-bold text-[#0F8B7E] tracking-wider uppercase pl-1">↳ Clarifying question</p>
                                        </div>
                                    </div>

                                    {/* Teal Feature Callout */}
                                    <div className="mt-3 bg-[#E8F7F4] border border-[#0F8B7E]/20 rounded-xl px-3 py-2 inline-block">
                                        <p className="text-[11px] font-bold text-[#0F8B7E] leading-snug">Text + voice enabled · 7-section interview flow</p>
                                    </div>

                                </div>

                                {/* Recording Bar */}
                                <div className="bg-white border-t border-[#E5E7EB] px-4 pt-3 pb-3">
                                    <div className="flex items-center gap-2 mb-2">
                                        <div className="flex gap-[2px] items-end h-4">
                                            {[3, 5, 7, 4, 6, 3, 5].map((h, i) => (
                                                <div key={i} className="w-[3px] bg-[#0F8B7E] rounded-full animate-pulse" style={{ height: `${h * 2}px`, animationDelay: `${i * 0.1}s` }}></div>
                                            ))}
                                        </div>
                                        <span className="text-[10px] font-bold text-[#0F8B7E]">Recording... 4s</span>
                                        <span className="text-[10px] text-[#6B7280] font-medium">· tap mic to stop</span>
                                    </div>
                                    <div className="flex items-center gap-2 border border-[#E5E7EB] rounded-xl px-3 py-2 bg-[#F7F6F3]">
                                        <span className="text-[11px] text-[#9CA3AF] flex-1 font-medium">Recording... tap mic to stop</span>
                                        <button className="w-6 h-6 rounded-md bg-[#EF4444] flex items-center justify-center">
                                            <div className="w-2.5 h-2.5 bg-white rounded-sm"></div>
                                        </button>
                                        <button className="w-6 h-6 rounded-md bg-[#0F8B7E] flex items-center justify-center">
                                            <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 24 24"><path d="M2 21l21-9L2 3v7l15 2-15 2v7z" /></svg>
                                        </button>
                                    </div>
                                    <p className="text-[9px] text-[#9CA3AF] font-medium text-center mt-2 tracking-wide">MINIMUM 10 WORDS · ENTER TO SEND · SHIFT+ENTER FOR NEW LINE · MIC TO SPEAK</p>
                                </div>

                            </div>
                        </div>

                    </div>
                </section>
                {/* EXPLORE PATHS SECTION */}
                <section id="explore-paths" className="py-16 lg:py-0 lg:min-h-screen lg:flex lg:flex-col lg:justify-center px-6 lg:px-20 bg-[#F7F6F3] relative overflow-hidden border-t border-[#E5E7EB]">
                    <div className="absolute inset-0 z-0 pointer-events-none" style={{ backgroundImage: 'linear-gradient(to right, #ECE9E2 1px, transparent 1px), linear-gradient(to bottom, #ECE9E2 1px, transparent 1px)', backgroundSize: '40px 40px' }}></div>
                    <div className="absolute inset-0 z-0 bg-gradient-to-b from-[#F7F6F3] via-transparent to-[#F7F6F3] pointer-events-none"></div>

                    <div className="max-w-7xl mx-auto w-full relative z-10">

                        {/* Header */}
                        <div className="mb-8">
                            <div className="inline-block mb-4">
                                <span className="text-[11px] font-bold text-[#0F8B7E] tracking-widest uppercase bg-[#E8F7F4] px-3 py-1 rounded-full border border-[#0F8B7E]/10">EXPLORE PATHS</span>
                            </div>
                            <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
                                <div>
                                    <h2 className="text-3xl lg:text-4xl font-extrabold text-[#0F1720] leading-[1.1] tracking-tight mb-3">
                                        Intelligent journey search<br className="hidden lg:block" /> for learners building their next move.
                                    </h2>
                                    <p className="text-base text-[#6B7280] leading-relaxed font-medium max-w-lg">
                                        Search by keyword while onboarding data personalises the feed automatically behind the scenes.
                                    </p>
                                </div>
                                <div className="bg-white rounded-2xl border border-[#E5E7EB] px-5 py-4 shadow-[0_4px_12px_rgba(0,0,0,0.02)] shrink-0">
                                    <p className="text-[10px] font-bold text-[#6B7280] tracking-widest uppercase mb-1">Matched Journeys</p>
                                    <p className="text-4xl font-extrabold text-[#0F1720]">4</p>
                                </div>
                            </div>
                        </div>

                        {/* Search Bar */}
                        <div className="bg-white rounded-2xl border border-[#E5E7EB] px-5 py-4 flex items-center justify-between gap-4 mb-8 shadow-[0_4px_12px_rgba(0,0,0,0.02)]">
                            <div className="flex items-center gap-3 flex-1">
                                <div className="w-8 h-8 rounded-full bg-[#E8F7F4] flex items-center justify-center shrink-0">
                                    <svg className="w-4 h-4 text-[#0F8B7E]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                                </div>
                                <div>
                                    <p className="text-[9px] font-bold text-[#0F8B7E] tracking-widest uppercase mb-0.5">Discovery Search</p>
                                    <p className="text-[13px] text-[#9CA3AF] font-medium">Search journeys, roles, mentors, case studies</p>
                                </div>
                            </div>
                            <div className="shrink-0 bg-[#F7F6F3] border border-[#E5E7EB] rounded-xl px-3 py-1.5">
                                <p className="text-[10px] font-bold text-[#6B7280] tracking-wider uppercase">Live Feed · 4 Matches</p>
                            </div>
                        </div>

                        {/* Journey Count */}
                        <div className="mb-5">
                            <span className="text-[12px] font-bold text-[#0F1720] bg-white border border-[#E5E7EB] px-3 py-1.5 rounded-full shadow-[0_2px_8px_rgba(0,0,0,0.02)]">4 journeys</span>
                        </div>

                        {/* Thread Cards */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">

                            {/* Card 1 */}
                            <div className="bg-white rounded-2xl border border-[#E5E7EB] p-5 shadow-[0_4px_12px_rgba(0,0,0,0.02)] hover:shadow-[0_12px_30px_rgba(0,0,0,0.06)] hover:-translate-y-0.5 transition-all duration-300 flex flex-col gap-3">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex items-center gap-2">
                                        <span className="text-[10px] font-bold text-[#6B7280] bg-[#F7F6F3] border border-[#E5E7EB] px-2 py-0.5 rounded-full">tier1</span>
                                        <span className="text-[10px] font-bold text-[#10B981] bg-[#10B981]/10 px-2 py-0.5 rounded-full">Fresh</span>
                                    </div>
                                    <div className="bg-[#F7F6F3] rounded-xl border border-[#E5E7EB] px-3 py-1.5 text-center shrink-0">
                                        <p className="text-[9px] font-bold text-[#6B7280] tracking-widest uppercase">Freshness</p>
                                        <p className="text-[15px] font-extrabold text-[#0F1720]">100%</p>
                                    </div>
                                </div>
                                <div>
                                    <h3 className="text-[14px] font-bold text-[#0F1720] leading-snug mb-1">From Backend Engineer @Google to Senior SWE @LinkedIn</h3>
                                    <p className="text-[12px] text-[#6B7280] font-medium">Aarav Sharma</p>
                                </div>
                                <p className="text-[12px] text-[#6B7280] leading-relaxed font-medium line-clamp-2">A tier1 college graduate became a Senior SWE at LinkedIn in ~2 years of focused effort, starting from a Backend Engineer role at Google.</p>
                                <div className="grid grid-cols-3 gap-2">
                                    <div className="bg-[#F7F6F3] rounded-xl p-2.5 border border-[#E5E7EB]">
                                        <p className="text-[9px] font-bold text-[#6B7280] uppercase tracking-wider mb-1">Pioneer</p>
                                        <p className="font-bold text-[#0F1720] text-[11px]">Aarav Sharma</p>
                                        <p className="text-[#6B7280] text-[10px]">IIT Bhubaneswar</p>
                                    </div>
                                    <div className="bg-[#F7F6F3] rounded-xl p-2.5 border border-[#E5E7EB]">
                                        <p className="text-[9px] font-bold text-[#6B7280] uppercase tracking-wider mb-1">Reactions</p>
                                        <p className="font-bold text-[#0F1720] text-[15px]">1</p>
                                        <p className="text-[#6B7280] text-[10px]">1 question</p>
                                    </div>
                                    <div className="bg-[#F7F6F3] rounded-xl p-2.5 border border-[#E5E7EB]">
                                        <p className="text-[9px] font-bold text-[#6B7280] uppercase tracking-wider mb-1">Bookmarks</p>
                                        <p className="font-bold text-[#0F1720] text-[15px]">1</p>
                                        <p className="text-[#6B7280] text-[10px]">saved</p>
                                    </div>
                                </div>
                                <div className="flex justify-end">
                                    <button className="px-4 py-2 bg-[#0F8B7E] text-white text-[12px] font-bold rounded-xl hover:bg-[#0d7a6e] transition-colors">Open journey</button>
                                </div>
                            </div>

                            {/* Card 2 */}
                            <div className="bg-white rounded-2xl border border-[#E5E7EB] p-5 shadow-[0_4px_12px_rgba(0,0,0,0.02)] hover:shadow-[0_12px_30px_rgba(0,0,0,0.06)] hover:-translate-y-0.5 transition-all duration-300 flex flex-col gap-3">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex items-center gap-2">
                                        <span className="text-[10px] font-bold text-[#6B7280] bg-[#F7F6F3] border border-[#E5E7EB] px-2 py-0.5 rounded-full">tier1</span>
                                        <span className="text-[10px] font-bold text-[#10B981] bg-[#10B981]/10 px-2 py-0.5 rounded-full">Fresh</span>
                                    </div>
                                    <div className="bg-[#F7F6F3] rounded-xl border border-[#E5E7EB] px-3 py-1.5 text-center shrink-0">
                                        <p className="text-[9px] font-bold text-[#6B7280] tracking-widest uppercase">Freshness</p>
                                        <p className="text-[15px] font-extrabold text-[#0F1720]">100%</p>
                                    </div>
                                </div>
                                <div>
                                    <h3 className="text-[14px] font-bold text-[#0F1720] leading-snug mb-1">Why solving real problems mattered more than solving 1000 LeetCode questions</h3>
                                    <p className="text-[12px] text-[#6B7280] font-medium">Neha Kapoor · 10 months</p>
                                </div>
                                <p className="text-[12px] text-[#6B7280] leading-relaxed font-medium line-clamp-2">How obsessing over real-world projects instead of grinding algorithmic puzzles led to a product engineering role at a Series B startup.</p>
                                <div className="grid grid-cols-3 gap-2">
                                    <div className="bg-[#F7F6F3] rounded-xl p-2.5 border border-[#E5E7EB]">
                                        <p className="text-[9px] font-bold text-[#6B7280] uppercase tracking-wider mb-1">Pioneer</p>
                                        <p className="font-bold text-[#0F1720] text-[11px]">Neha Kapoor</p>
                                        <p className="text-[#6B7280] text-[10px]">DTU Delhi</p>
                                    </div>
                                    <div className="bg-[#F7F6F3] rounded-xl p-2.5 border border-[#E5E7EB]">
                                        <p className="text-[9px] font-bold text-[#6B7280] uppercase tracking-wider mb-1">Reactions</p>
                                        <p className="font-bold text-[#0F1720] text-[15px]">1</p>
                                        <p className="text-[#6B7280] text-[10px]">0 questions</p>
                                    </div>
                                    <div className="bg-[#F7F6F3] rounded-xl p-2.5 border border-[#E5E7EB]">
                                        <p className="text-[9px] font-bold text-[#6B7280] uppercase tracking-wider mb-1">Bookmarks</p>
                                        <p className="font-bold text-[#0F1720] text-[15px]">0</p>
                                        <p className="text-[#6B7280] text-[10px]">saved</p>
                                    </div>
                                </div>
                                <div className="flex justify-end">
                                    <button className="px-4 py-2 bg-[#0F8B7E] text-white text-[12px] font-bold rounded-xl hover:bg-[#0d7a6e] transition-colors">Open journey</button>
                                </div>
                            </div>

                        </div>

                        {/* CTA */}
                        <div className="mt-8 text-center">
                            <button className="inline-flex items-center gap-2 px-6 py-3 bg-white border border-[#E5E7EB] rounded-2xl text-[#0F1720] font-bold text-[14px] shadow-[0_2px_8px_rgba(0,0,0,0.04)] hover:shadow-[0_8px_24px_rgba(0,0,0,0.08)] hover:-translate-y-0.5 transition-all duration-300">
                                Browse all paths
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 8l4 4m0 0l-4 4m4-4H3" /></svg>
                            </button>
                        </div>

                    </div>
                </section>

                {/* AI FEATURES SECTION */}
                <section id="ai-features" className="py-16 lg:py-0 lg:min-h-screen lg:flex lg:flex-col lg:justify-center px-6 lg:px-20 bg-[#F7F6F3] relative overflow-hidden border-t border-[#E5E7EB]">
                    {/* Background elements */}
                    <div className="absolute inset-0 z-0 pointer-events-none" style={{ backgroundImage: 'linear-gradient(to right, #ECE9E2 1px, transparent 1px), linear-gradient(to bottom, #ECE9E2 1px, transparent 1px)', backgroundSize: '40px 40px' }}></div>

                    <div className="max-w-6xl mx-auto w-full relative z-10 flex flex-col gap-8 lg:gap-10">

                        {/* Header */}
                        <div className="text-center max-w-2xl mx-auto">
                            <div className="inline-block mb-3">
                                <span className="text-[11px] font-bold text-[#0F8B7E] tracking-widest uppercase bg-[#E8F7F4] px-3 py-1 rounded-full border border-[#0F8B7E]/10">AI-POWERED</span>
                            </div>
                            <h2 className="text-3xl lg:text-4xl font-extrabold text-[#0F1720] leading-[1.1] tracking-tight mb-3">
                                Our AI Features<br className="hidden sm:block" /> for your career.
                            </h2>
                            <p className="text-base text-[#6B7280] leading-relaxed font-medium">
                                Not a chatbot wrapper.<br className="hidden sm:block" /> Every feature solves a gap that's been quietly hurting career advice for years.
                            </p>
                        </div>

                        {/* Grid Layout */}
                        <div className="flex flex-col gap-4 lg:gap-5">

                            {/* Top Featured Dark Card */}
                            <div className="bg-[#0F1720] rounded-[24px] p-6 lg:p-8 shadow-[0_20px_40px_rgba(0,0,0,0.1)] border border-[#1F2937] flex flex-col lg:flex-row gap-8 lg:gap-12 items-center relative overflow-hidden group">
                                {/* Subtle dark glow */}
                                <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-[#0F8B7E]/10 rounded-full blur-[80px] pointer-events-none"></div>

                                {/* Left Side */}
                                <div className="flex-1 relative z-10">
                                    <h3 className="text-xl lg:text-2xl font-bold text-white mb-3 tracking-tight">AI Gap Consensus Engine</h3>
                                    <p className="text-[#9CA3AF] text-[14px] leading-relaxed font-medium mb-6">
                                        The AI reads hundreds of successful threads and synthesises the hidden failure patterns nobody talks about publicly. Statistical consensus from real journeys — not guesswork.
                                    </p>
                                    <div className="inline-flex items-center gap-2 bg-[#0F8B7E]/10 border border-[#0F8B7E]/20 px-3 py-1.5 rounded-full">
                                        <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]"></span>
                                        <span className="text-[#34D399] text-[11px] font-semibold tracking-wide">Surfaces strategies to overcome identified skill gaps.</span>
                                    </div>
                                </div>

                                {/* Right Side */}
                                <div className="flex-1 w-full bg-[#1F2937]/50 rounded-2xl p-5 border border-[#374151] relative z-10">
                                    <div className="text-[10px] text-[#9CA3AF] font-bold tracking-widest uppercase mb-5">PATH: TIER-3 → FINTECH SWE · 214 THREADS</div>

                                    <div className="space-y-4">
                                        {/* Bar 1 */}
                                        <div>
                                            <div className="flex justify-between text-[12px] font-medium text-[#E5E7EB] mb-1.5">
                                                <span>Failed first interview: System Design</span>
                                                <span className="text-white font-bold">73%</span>
                                            </div>
                                            <div className="h-1.5 w-full bg-[#374151] rounded-full overflow-hidden">
                                                <div className="h-full bg-gradient-to-r from-[#EF4444] to-[#F87171] rounded-full w-[73%]"></div>
                                            </div>
                                        </div>

                                        {/* Bar 2 */}
                                        <div>
                                            <div className="flex justify-between text-[12px] font-medium text-[#E5E7EB] mb-1.5">
                                                <span>Underestimated behavioural round</span>
                                                <span className="text-white font-bold">61%</span>
                                            </div>
                                            <div className="h-1.5 w-full bg-[#374151] rounded-full overflow-hidden">
                                                <div className="h-full bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] rounded-full w-[61%]"></div>
                                            </div>
                                        </div>

                                        {/* Bar 3 */}
                                        <div>
                                            <div className="flex justify-between text-[12px] font-medium text-[#E5E7EB] mb-1.5">
                                                <span>Weak referral chain</span>
                                                <span className="text-white font-bold">48%</span>
                                            </div>
                                            <div className="h-1.5 w-full bg-[#374151] rounded-full overflow-hidden">
                                                <div className="h-full bg-gradient-to-r from-[#10B981] to-[#34D399] rounded-full w-[48%]"></div>
                                            </div>
                                        </div>

                                        {/* Bar 4 */}
                                        <div>
                                            <div className="flex justify-between text-[12px] font-medium text-[#E5E7EB] mb-1.5">
                                                <span>Stale online presence</span>
                                                <span className="text-white font-bold">39%</span>
                                            </div>
                                            <div className="h-1.5 w-full bg-[#374151] rounded-full overflow-hidden">
                                                <div className="h-full bg-gradient-to-r from-[#3B82F6] to-[#60A5FA] rounded-full w-[39%]"></div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Bottom 2x2 Grid */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-5">

                                {/* Card 1 */}
                                <div className="bg-white rounded-[24px] p-6 lg:p-7 shadow-[0_4px_12px_rgba(0,0,0,0.02)] border border-[#E5E7EB] hover:-translate-y-1 hover:shadow-[0_12px_30px_rgba(0,0,0,0.06)] transition-all duration-300">
                                    <div className="w-10 h-10 rounded-full bg-[#E8F7F4] text-[#0F8B7E] flex items-center justify-center mb-4">
                                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                                    </div>
                                    <h3 className="text-[17px] font-bold text-[#0F1720] mb-2 tracking-tight">Background Mirror Matching</h3>
                                    <p className="text-[14px] text-[#6B7280] leading-relaxed font-medium">We don't match job title to job title. Our vector similarity model matches you to pioneers who started from your exact college tier, degree, city, and economic context - so the advice actually transfers.</p>
                                </div>

                                {/* Card 2 */}
                                <div className="bg-white rounded-[24px] p-6 lg:p-7 shadow-[0_4px_12px_rgba(0,0,0,0.02)] border border-[#E5E7EB] hover:-translate-y-1 hover:shadow-[0_12px_30px_rgba(0,0,0,0.06)] transition-all duration-300">
                                    <div className="w-10 h-10 rounded-full bg-[#E8F7F4] text-[#0F8B7E] flex items-center justify-center mb-4">
                                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                                    </div>
                                    <h3 className="text-[17px] font-bold text-[#0F1720] mb-2 tracking-tight">Temporal Decay Scoring</h3>
                                    <p className="text-[14px] text-[#6B7280] leading-relaxed font-medium">Advice has a shelf life. An 18-month-old interview tip for a fast-moving tech company may be worthless. Every insight is tagged with age and a confidence score that decays over time.</p>
                                </div>

                                {/* Card 3 */}
                                <div className="bg-white rounded-[24px] p-6 lg:p-7 shadow-[0_4px_12px_rgba(0,0,0,0.02)] border border-[#E5E7EB] hover:-translate-y-1 hover:shadow-[0_12px_30px_rgba(0,0,0,0.06)] transition-all duration-300">
                                    <div className="w-10 h-10 rounded-full bg-[#E8F7F4] text-[#0F8B7E] flex items-center justify-center mb-4">
                                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg>
                                    </div>
                                    <h3 className="text-[17px] font-bold text-[#0F1720] mb-2 tracking-tight">Asynchronous Q&A</h3>
                                    <p className="text-[14px] text-[#6B7280] leading-relaxed font-medium">Followers leave questions on any thread. AI answers from context first. Only questions it genuinely cannot resolve escalate to the Pioneer - no cold outreach, no pressure, entirely on their schedule.</p>
                                </div>

                                {/* Card 4 */}
                                <div className="bg-white rounded-[24px] p-6 lg:p-7 shadow-[0_4px_12px_rgba(0,0,0,0.02)] border border-[#E5E7EB] hover:-translate-y-1 hover:shadow-[0_12px_30px_rgba(0,0,0,0.06)] transition-all duration-300">
                                    <div className="w-10 h-10 rounded-full bg-[#E8F7F4] text-[#0F8B7E] flex items-center justify-center mb-4">
                                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                strokeWidth="2"
                                                d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
                                            />
                                        </svg>
                                    </div>

                                    <h3 className="text-[17px] font-bold text-[#0F1720] mb-2 tracking-tight">
                                        AI Interview System
                                    </h3>

                                    <p className="text-[14px] text-[#6B7280] leading-relaxed font-medium">
                                        Structured voice and text interviews that transform experiences into rich, discoverable career journeys.
                                    </p>
                                </div>

                            </div>
                        </div>

                    </div>
                </section>

            </main>

            {/* Premium Footer */}
            <footer className="w-full bg-[#F7F6F3] border-t border-[#E5E7EB] py-12 px-6 lg:px-20 relative z-10">
                <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-start gap-8">
                    {/* Left Column */}
                    <div className="flex-1 max-w-sm">
                        <div className="flex items-center gap-2 mb-3">
                            <div className="w-6 h-6 rounded-md bg-[#0F8B7E] flex items-center justify-center text-white font-bold text-xs">G</div>
                            <span className="text-lg font-bold text-[#0F1720] tracking-tight">GrowIn</span>
                        </div>
                        <p className="text-xs text-[#6B7280] font-medium leading-relaxed">
                            AI-powered career guidance from people who started where you did.
                        </p>
                    </div>

                    {/* Center Column */}
                    <div className="flex flex-wrap gap-x-8 gap-y-4 text-xs font-semibold text-[#6B7280]">
                        <Link href="#how-it-works" onClick={(e) => { e.preventDefault(); document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' }); }} className="hover:text-[#0F1720] transition-colors">How it works</Link>
                        <Link href="#explore-paths" onClick={(e) => { e.preventDefault(); document.getElementById('explore-paths')?.scrollIntoView({ behavior: 'smooth' }); }} className="hover:text-[#0F1720] transition-colors">Explore paths</Link>
                        <Link href="#ai-features" onClick={(e) => { e.preventDefault(); document.getElementById('ai-features')?.scrollIntoView({ behavior: 'smooth' }); }} className="hover:text-[#0F1720] transition-colors">AI features</Link>
                        <Link href="#" className="hover:text-[#0F1720] transition-colors">Privacy</Link>
                        <Link href="#" className="hover:text-[#0F1720] transition-colors">Terms</Link>
                    </div>

                    {/* Right Column */}
                    <div className="text-left md:text-right">
                        <p className="text-xs text-[#0F1720] font-bold">© 2026 GrowIn</p>
                        <p className="text-[11px] text-[#6B7280] font-medium mt-1">Built for ambitious learners.</p>
                    </div>
                </div>
            </footer>
        </div>
    );
}