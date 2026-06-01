const matches = [
  {
    from: { label: "Tier-3 College", sub: "B.Tech CSE, Nagpur" },
    to: { label: "SWE at Amazon", sub: "via DSA + open source" },
    avatar: "AS",
    name: "Aarav Sharma",
    tag: "College Match",
  },
  {
    from: { label: "Mechanical Eng.", sub: "NIT Trichy, 2022" },
    to: { label: "Product Manager", sub: "via MBA + side projects" },
    avatar: "PK",
    name: "Priya Krishnan",
    tag: "Domain Switch",
  },
  {
    from: { label: "Non-CS Graduate", sub: "B.Sc Physics, Pune" },
    to: { label: "Data Scientist", sub: "via Kaggle + bootcamp" },
    avatar: "RV",
    name: "Rohan Verma",
    tag: "Background Match",
  },
];

export default function Matching() {
  return (
    <section className="py-24 px-6 bg-white">
      <div className="max-w-5xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <span className="text-sm font-medium text-[#0F8B7E] uppercase tracking-widest">Background Mirror</span>
          <h2 className="font-serif text-4xl sm:text-5xl text-[#0F1720] mt-3 leading-tight">
            Matched by where<br />you started.
          </h2>
          <p className="mt-4 text-[#6B7280] text-lg leading-relaxed">
            Not just your target role — but your actual starting point.
          </p>
        </div>

        <div className="grid sm:grid-cols-3 gap-6">
          {matches.map((m) => (
            <div
              key={m.name}
              className="bg-[#F7F6F3] border border-[#E5E7EB] rounded-2xl p-6 hover:shadow-md hover:scale-[1.01] transition-all"
            >
              {/* Tag */}
              <span className="text-xs font-semibold text-[#0F8B7E] bg-[#e6f4f3] px-2.5 py-1 rounded-full">
                {m.tag}
              </span>

              {/* Journey arrow */}
              <div className="mt-5 flex items-center gap-3">
                <div className="flex-1 bg-white border border-[#E5E7EB] rounded-xl p-3 text-center">
                  <p className="text-xs font-semibold text-[#0F1720]">{m.from.label}</p>
                  <p className="text-xs text-[#6B7280] mt-0.5">{m.from.sub}</p>
                </div>
                <span className="text-[#0F8B7E] text-lg">→</span>
                <div className="flex-1 bg-[#0F8B7E] rounded-xl p-3 text-center">
                  <p className="text-xs font-semibold text-white">{m.to.label}</p>
                  <p className="text-xs text-[#e6f4f3] mt-0.5">{m.to.sub}</p>
                </div>
              </div>

              {/* Pioneer */}
              <div className="mt-5 flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-[#0F8B7E] flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                  {m.avatar}
                </div>
                <div>
                  <p className="text-sm font-medium text-[#0F1720]">{m.name}</p>
                  <p className="text-xs text-[#6B7280]">Pioneer</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
