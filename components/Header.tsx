"use client";

import { registrationStatus, SEASON } from "@/lib/season";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

const NAV = [
  { href: "/#about", label: "About" },
  { href: "/#prizes", label: "Prizes" },
  { href: "/#how-to-participate", label: "How to Participate" },
  { href: "/#contact", label: "Contact" },
];

export default function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const status = registrationStatus();
  const registerLabel = status === "open" ? "Register" : status === "closed" ? "Registration Closed" : `Registration opens ${SEASON.registrationStartShort}`;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${scrolled || isMenuOpen ? "bg-[#230000]/90 backdrop-blur-md border-b border-[#d9a43c]/40 shadow-[0_4px_20px_rgba(0,0,0,0.4)]" : "bg-transparent border-b border-transparent"}`}>
      <nav className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 md:h-20">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-3 hover:opacity-90 transition-opacity">
            <Image src="/images/s5/trust-logo.webp" alt="Dr. Abdul Shakeel Charitable Trust" width={50} height={50} className="w-10 h-10 md:w-12 md:h-12 object-contain" priority />
            <div className="flex flex-col leading-tight">
              <span className="font-poster-serif text-lg md:text-xl font-bold text-white tracking-tight">Qira&apos;at</span>
              <span className="font-poster-sans text-[10px] md:text-xs text-[var(--poster-gold-light)] font-semibold tracking-[0.18em] uppercase">Season {SEASON.number}</span>
            </div>
          </Link>

          {/* Desktop nav */}
          <div className="hidden md:flex items-center gap-8">
            {NAV.map((item) => (
              <Link key={item.href} href={item.href} className="font-poster-sans text-sm font-medium text-[#f3e2c7] hover:text-[var(--poster-gold-light)] transition-colors">
                {item.label}
              </Link>
            ))}
            <Link href="/student/register" className="poster-gold-button font-poster-sans px-6 py-2 rounded-full text-sm">
              {registerLabel}
            </Link>
          </div>

          {/* Mobile Menu Button */}
          <button onClick={() => setIsMenuOpen(!isMenuOpen)} className="md:hidden text-white p-2" aria-label="Toggle menu" aria-expanded={isMenuOpen}>
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {isMenuOpen ? <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /> : <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />}
            </svg>
          </button>
        </div>

        {/* Mobile Menu */}
        {isMenuOpen && (
          <div className="md:hidden pb-5 pt-2 border-t border-[#d9a43c]/30">
            <div className="flex flex-col gap-1">
              {NAV.map((item) => (
                <Link key={item.href} href={item.href} onClick={() => setIsMenuOpen(false)} className="font-poster-sans px-2 py-3 text-[#f3e2c7] hover:text-[var(--poster-gold-light)] border-b border-white/5">
                  {item.label}
                </Link>
              ))}
              <Link href="/student/register" onClick={() => setIsMenuOpen(false)} className="poster-gold-button font-poster-sans mt-3 px-4 py-3 rounded-full text-center">
                {registerLabel}
              </Link>
            </div>
          </div>
        )}
      </nav>
    </header>
  );
}
