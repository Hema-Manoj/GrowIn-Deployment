export default function Footer() {
  return (
    <footer className="bg-[#0B1120] py-24 px-6">
      <div className="max-w-3xl mx-auto text-center">
        <h2 className="font-serif text-4xl sm:text-5xl text-[#F3F4F6] leading-tight">
          Start building your<br />path today.
        </h2>
        <p className="mt-5 text-[#9CA3AF] text-lg">
          Join thousands of learners and pioneers already on GrowIn.
        </p>

        <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
          <a
            href="#"
            className="w-full sm:w-auto inline-flex items-center justify-center bg-[#0F8B7E] text-white font-medium px-8 py-3.5 rounded-xl hover:bg-[#0d7a6e] transition-all shadow-md hover:shadow-lg hover:scale-[1.01]"
          >
            Join as Learner
          </a>
          <a
            href="#"
            className="w-full sm:w-auto inline-flex items-center justify-center bg-transparent text-[#F3F4F6] font-medium px-8 py-3.5 rounded-xl border border-[#334155] hover:border-[#0F8B7E] hover:text-[#0F8B7E] transition-all hover:scale-[1.01]"
          >
            Share Your Journey
          </a>
        </div>

        <p className="mt-16 text-xs text-[#334155]">
          © {new Date().getFullYear()} GrowIn. Built for every learner who started from scratch.
        </p>
      </div>
    </footer>
  );
}
