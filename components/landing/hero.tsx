export default function Hero() {
  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden pt-16">
      {/* Soft background blobs */}
      <div
        aria-hidden
        className="absolute -top-32 -left-32 w-[600px] h-[600px] rounded-full opacity-20"
        style={{ background: "radial-gradient(circle, #0F8B7E 0%, transparent 70%)" }}
      />
      <div
        aria-hidden
        className="absolute -bottom-32 -right-32 w-[500px] h-[500px] rounded-full opacity-10"
        style={{ background: "radial-gradient(circle, #0F8B7E 0%, transparent 70%)" }}
      />

      <div className="relative max-w-4xl mx-auto px-6 text-center">
        {/* Eyebrow */}
        <span className="inline-flex items-center gap-2 text-sm font-medium text-[#0F8B7E] bg-[#e6f4f3] px-4 py-1.5 rounded-full mb-8">
          <span className="w-1.5 h-1.5 rounded-full bg-[#0F8B7E] pulse-dot" />
          Peer-driven career discovery
        </span>

        {/* Headline */}
        <h1 className="font-serif text-5xl sm:text-6xl md:text-7xl text-[#0F1720] leading-[1.1] tracking-tight mb-6">
          Grow with people who<br />
          <em className="not-italic text-[#0F8B7E]">started where you did.</em>
        </h1>

        {/* Subtext */}
        <p className="text-lg sm:text-xl text-[#6B7280] max-w-2xl mx-auto leading-relaxed mb-10">
          Discover real internship, placement, and career-switch journeys from
          pioneers with backgrounds similar to yours.
        </p>

        {/* CTAs */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <a
            href="#"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#0F8B7E] text-white font-medium px-8 py-3.5 rounded-xl hover:bg-[#0d7a6e] transition-all shadow-md hover:shadow-lg hover:scale-[1.01]"
          >
            I&apos;m a Learner
          </a>
          <a
            href="#"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-white text-[#0F1720] font-medium px-8 py-3.5 rounded-xl border border-[#E5E7EB] hover:border-[#0F8B7E] hover:text-[#0F8B7E] transition-all shadow-sm hover:shadow-md hover:scale-[1.01]"
          >
            I&apos;m a Pioneer
          </a>
        </div>


      </div>
    </section>
  );
}
