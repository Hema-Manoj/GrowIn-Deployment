function IconFile() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
      <polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>
    </svg>
  );
}
function IconUsers() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
      <path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
    </svg>
  );
}
function IconMessageSquare() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
    </svg>
  );
}
function IconHeart() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
    </svg>
  );
}
function IconLeaf() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 8C8 10 5.9 16.17 3.82 19.34a1 1 0 0 0 1.38 1.38C8.55 18.69 14.72 16.6 17 8z"/>
      <path d="M17 8L12 22"/>
    </svg>
  );
}

const metrics = [
  { label: "Threads Shared",     value: "6",   icon: <IconFile /> },
  { label: "Learners Helped",    value: "142", icon: <IconUsers /> },
  { label: "Questions Answered", value: "38",  icon: <IconMessageSquare /> },
  { label: "Reactions Received", value: "94",  icon: <IconHeart /> },
];

export default function PioneerScore() {
  return (
    <section className="py-24 px-6 bg-[#F7F6F3]">
      <div className="max-w-5xl mx-auto">
        <div className="grid md:grid-cols-2 gap-16 items-center">
          {/* Left copy */}
          <div>
            <span className="text-sm font-medium text-[#0F8B7E] uppercase tracking-widest">Pioneer Score</span>
            <h2 className="font-serif text-4xl sm:text-5xl text-[#0F1720] mt-3 leading-tight">
              Your impact,<br />quantified.
            </h2>
            <p className="mt-5 text-[#6B7280] text-lg leading-relaxed">
              Every thread you share, every question you answer, every learner you help — it all adds up.
              Your Pioneer Score reflects the real value you bring to the community.
            </p>
            <div className="mt-8 inline-flex items-center gap-2 bg-[#0F8B7E] text-white text-sm font-medium px-5 py-2.5 rounded-full">
              <IconLeaf />
              Pioneer Score: <span className="font-bold ml-0.5">148</span>
            </div>
          </div>

          {/* Right stats */}
          <div className="grid grid-cols-2 gap-4">
            {metrics.map((m) => (
              <div
                key={m.label}
                className="bg-white border border-[#E5E7EB] rounded-2xl p-6 shadow-sm hover:shadow-md hover:scale-[1.01] transition-all"
              >
                <div className="w-9 h-9 rounded-xl bg-[#E8F7F4] flex items-center justify-center text-[#0F8B7E]">
                  {m.icon}
                </div>
                <p className="font-serif text-3xl text-[#0F1720] mt-4">{m.value}</p>
                <p className="text-sm text-[#6B7280] mt-1">{m.label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
