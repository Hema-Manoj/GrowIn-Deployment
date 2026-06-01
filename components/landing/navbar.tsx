"use client";
import { useState, useEffect } from "react";
import NotificationBell from "@/components/notifications/bell";

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <nav
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
        scrolled
          ? "bg-white/80 backdrop-blur-md shadow-sm border-b border-[#E5E7EB]"
          : "bg-transparent"
      }`}
    >
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
        {/* Logo */}
        <a href="/" className="font-serif text-2xl text-[#0F1720] tracking-tight select-none">
          Grow<span className="text-[#0F8B7E]">In</span>
        </a>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <NotificationBell />
          <a
            href="#"
            className="hidden sm:inline-flex text-sm font-medium text-[#6B7280] hover:text-[#0F1720] transition-colors px-4 py-2 rounded-xl"
          >
            Log in
          </a>
          <a
            href="#"
            className="inline-flex items-center text-sm font-medium bg-[#0F8B7E] text-white px-5 py-2.5 rounded-xl hover:bg-[#0d7a6e] transition-all shadow-sm hover:shadow-md"
          >
            Get Started
          </a>
        </div>
      </div>
    </nav>
  );
}
