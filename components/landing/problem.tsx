function IconMail() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/>
    </svg>
  );
}
function IconMap() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/>
    </svg>
  );
}
function IconClock() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
    </svg>
  );
}
function IconCompass() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>
    </svg>
  );
}

const problems = [
  { icon: <IconMail />,    title: "Cold outreach fatigue",      body: "You've sent 50 LinkedIn messages. Maybe 2 replied. The rest? Silence. It's not you — it's the system." },
  { icon: <IconMap />,     title: "Generic advice everywhere",  body: "\"Just grind LeetCode.\" \"Build projects.\" Advice written for someone else's journey, not yours." },
  { icon: <IconClock />,   title: "Outdated mentorship",        body: "The senior who cracked Google in 2018 doesn't know what the 2024 hiring bar looks like. Context matters." },
  { icon: <IconCompass />, title: "No contextual guidance",     body: "A Tier-1 CS grad's roadmap doesn't translate to a Tier-3 college or a non-CS background. You need your story." },
];

export default function Problem() {
  return (
    <section className="py-24 px-6 bg-[#0B1120]">
      <div className="max-w-5xl mx-auto">
        <div className="max-w-2xl mb-16">
          <span className="text-sm font-medium text-[#0F8B7E] uppercase tracking-widest">The Problem</span>
          <h2 className="font-serif text-4xl sm:text-5xl text-[#F3F4F6] mt-3 leading-tight">
            The advice you find<br />wasn&apos;t made for you.
          </h2>
          <p className="mt-4 text-[#9CA3AF] text-lg leading-relaxed">
            Most career guidance is built for the median — the IIT grad, the CS major, the metro city kid.
            If that&apos;s not you, you&apos;re left piecing together a path alone.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-5">
          {problems.map((p) => (
            <div
              key={p.title}
              className="bg-[#1E293B] border border-[#334155] rounded-2xl p-7 hover:border-[#0F8B7E]/40 transition-all hover:scale-[1.01]"
            >
              <div className="w-10 h-10 rounded-xl bg-[#0F8B7E]/10 flex items-center justify-center text-[#0F8B7E] mb-5">
                {p.icon}
              </div>
              <h3 className="font-semibold text-[#F3F4F6] text-lg mb-2">{p.title}</h3>
              <p className="text-[#9CA3AF] leading-relaxed text-sm">{p.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
