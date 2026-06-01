function IconPen() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>
    </svg>
  );
}
function IconCpu() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/>
      <line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/>
      <line x1="9" y1="20" x2="9" y2="23"/><line x1="15" y1="20" x2="15" y2="23"/>
      <line x1="20" y1="9" x2="23" y2="9"/><line x1="20" y1="14" x2="23" y2="14"/>
      <line x1="1" y1="9" x2="4" y2="9"/><line x1="1" y1="14" x2="4" y2="14"/>
    </svg>
  );
}
function IconSearch() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
    </svg>
  );
}

const steps = [
  { step: "01", icon: <IconPen />,    title: "Pioneer shares their journey",   body: "A recent grad documents their real path — the resources, the rejections, the timeline, the turning points." },
  { step: "02", icon: <IconCpu />,    title: "AI structures the experience",   body: "Gemini extracts skills, milestones, and context into a searchable, structured thread anyone can learn from." },
  { step: "03", icon: <IconSearch />, title: "Learners discover relevant paths",body: "You get matched with journeys that mirror your background — same college tier, domain, or starting point." },
];

export default function HowItWorks() {
  return (
    <section className="py-24 px-6 bg-[#F7F6F3]">
      <div className="max-w-5xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <span className="text-sm font-medium text-[#0F8B7E] uppercase tracking-widest">How it works</span>
          <h2 className="font-serif text-4xl sm:text-5xl text-[#0F1720] mt-3 leading-tight">
            Three steps to your<br />next breakthrough.
          </h2>
        </div>

        <div className="grid sm:grid-cols-3 gap-6">
          {steps.map((s) => (
            <div
              key={s.step}
              className="bg-white border border-[#E5E7EB] rounded-2xl p-8 shadow-sm hover:shadow-md hover:scale-[1.01] transition-all"
            >
              <div className="flex items-center justify-between mb-6">
                <div className="w-10 h-10 rounded-xl bg-[#E8F7F4] flex items-center justify-center text-[#0F8B7E]">
                  {s.icon}
                </div>
                <span className="text-xs font-semibold text-[#0F8B7E] bg-[#E8F7F4] px-2.5 py-1 rounded-full">
                  Step {s.step}
                </span>
              </div>
              <h3 className="font-semibold text-[#0F1720] text-lg mb-3 leading-snug">{s.title}</h3>
              <p className="text-[#6B7280] text-sm leading-relaxed">{s.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
