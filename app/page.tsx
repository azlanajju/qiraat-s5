import ClosedNotice from "@/components/ClosedNotice";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import PageVisitTracker from "@/components/PageVisitTracker";
import Countdown from "@/components/poster/Countdown";
import GoldArch from "@/components/poster/GoldArch";
import PosterBackground from "@/components/poster/PosterBackground";
import { DEMO_MODE, registrationLabel, registrationStatus, SEASON } from "@/lib/season";
import Image from "next/image";
import Link from "next/link";

const INSTAGRAM_URL = `https://instagram.com/${SEASON.instagram}`;
const FACEBOOK_URL = `https://facebook.com/${SEASON.facebook}`;

function InstagramIcon({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center justify-center rounded-full ${className}`} style={{ background: "radial-gradient(circle at 30% 107%, #fdf497 0%, #fdf497 5%, #fd5949 45%, #d6249f 60%, #285AEB 90%)" }}>
      <svg viewBox="0 0 24 24" className="w-[58%] h-[58%]" fill="none" stroke="#fff" strokeWidth="2.2">
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4.2" />
        <circle cx="17.4" cy="6.6" r="1.1" fill="#fff" stroke="none" />
      </svg>
    </span>
  );
}

function FacebookIcon({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center justify-center rounded-full bg-[#1877F2] ${className}`}>
      <svg viewBox="0 0 24 24" className="w-[60%] h-[60%]" fill="#fff">
        <path d="M14 8h2.5V5H14c-2.2 0-3.8 1.7-3.8 3.9V11H8v3h2.2v7h3v-7h2.5l.5-3h-3V9.1c0-.6.4-1.1 1-1.1z" />
      </svg>
    </span>
  );
}

function Icon({ path }: { path: string }) {
  return (
    <span className="inline-flex w-12 h-12 shrink-0 items-center justify-center rounded-full poster-gold-surface">
      <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="#3a0206" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={path} />
      </svg>
    </span>
  );
}

const ICONS = {
  calendar: "M8 2v4M16 2v4M3 9h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z",
  pin: "M12 21s-7-6.2-7-12a7 7 0 1 1 14 0c0 5.8-7 12-7 12zM12 11.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  users: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
};

function SectionHeading({ eyebrow, title, gold, children }: { eyebrow: string; title: string; gold: string; children?: React.ReactNode }) {
  return (
    <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-14">
      <p className="font-poster-sans text-xs sm:text-sm font-semibold uppercase tracking-[0.25em] text-[var(--poster-gold)]">{eyebrow}</p>
      <h2 className="font-poster-serif mt-3 text-3xl sm:text-4xl md:text-5xl font-bold leading-tight">
        <span className="text-white">{title} </span>
        <span className="poster-gold-text">{gold}</span>
      </h2>
      <div className="flex items-center justify-center gap-3 mt-5" aria-hidden>
        <span className="h-px w-12 sm:w-20 bg-gradient-to-r from-transparent to-[var(--poster-gold)]" />
        <span className="w-2.5 h-2.5 rotate-45 poster-gold-surface" />
        <span className="h-px w-12 sm:w-20 bg-gradient-to-l from-transparent to-[var(--poster-gold)]" />
      </div>
      {children && <p className="font-poster-sans mt-5 text-[#f3e2c7]/90 text-sm sm:text-base md:text-lg leading-relaxed">{children}</p>}
    </div>
  );
}

const PRIZES = [
  { src: "/images/s5/prize-1.webp", place: "1st Prize", amount: SEASON.prizes.first },
  { src: "/images/s5/prize-2.webp", place: "2nd Prize", amount: SEASON.prizes.second },
  { src: "/images/s5/prize-3.webp", place: "3rd Prize", amount: SEASON.prizes.third },
];

const STEPS = [
  { title: "Record", text: "Record a clear 2-minute video reciting any surah of your choice." },
  { title: "Register", text: "Fill in the online form with your details and an ID card proof." },
  { title: "Upload", text: "Upload your recitation video. One registration per phone number." },
  { title: "Finale", text: `Shortlisted reciters compete live at ${SEASON.venue} on ${SEASON.finaleDateShort}.` },
];

// Re-check registration status every minute so it opens on time without a redeploy.
export const revalidate = 60;

export default function Home() {
  const status = registrationStatus();
  const open = status === "open";
  const closed = status === "closed";

  return (
    <div className="min-h-screen islamic-pattern relative overflow-hidden">
      <PosterBackground />
      <Header />
      <PageVisitTracker page="home" />
      {closed && <ClosedNotice instagram={<InstagramIcon className="w-6 h-6 shrink-0" />} />}

      {/* Hanging lanterns */}
      <div aria-hidden className="pointer-events-none absolute top-0 left-1 xl:left-[2%] z-20 w-[40px] sm:w-[56px] xl:w-[80px]">
        <Image src="/images/s5/lantern-left.webp" alt="" width={160} height={460} className="poster-lantern w-full h-auto" priority />
      </div>
      <div aria-hidden className="pointer-events-none absolute top-0 right-1 xl:right-[2%] z-20 w-[40px] sm:w-[56px] xl:w-[80px]">
        <Image src="/images/s5/lantern-right.webp" alt="" width={160} height={460} className="poster-lantern poster-lantern-delay w-full h-auto" priority />
      </div>

      <main className="relative z-10">
        {/* ===== Hero ===== */}
        <section className="container mx-auto px-4 sm:px-6 lg:px-8 pt-28 sm:pt-32 lg:pt-36 pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-12 lg:gap-14 items-center max-w-6xl mx-auto">
            {/* Text */}
            <div className="text-center lg:text-left order-2 lg:order-1">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#d9a43c]/50 bg-[#2a0104]/60 px-4 py-1.5 font-poster-sans text-xs sm:text-sm text-[#f3e2c7]">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--poster-gold-light)]" />
                Dr. Abdul Shakeel Charitable Trust presents
              </span>

              <p className="mt-6 text-2xl sm:text-3xl text-[var(--poster-gold-light)]" dir="rtl" style={{ fontFamily: "serif" }}>
                اقرأ باسم ربك الذي خلق
              </p>

              <h1 className="font-poster-serif mt-3 font-bold leading-[1.05]">
                <span className="block text-5xl sm:text-6xl lg:text-7xl poster-gold-text">Qira&apos;at</span>
                <span className="block text-3xl sm:text-4xl lg:text-5xl text-white mt-2">Season {SEASON.number}</span>
              </h1>
              <p className="font-poster-sans mt-4 text-sm sm:text-lg lg:text-xl font-semibold uppercase tracking-[0.12em] text-[#f3e2c7]">National Level Qur&apos;an Recitation Competition</p>
              <p className="font-poster-sans mt-4 text-sm sm:text-base text-[#f3e2c7]/80 max-w-xl mx-auto lg:mx-0 leading-relaxed">
                {closed
                  ? `Registration is now closed. The top ${SEASON.finalistCount} finalists will be announced on ${SEASON.finalistsAnnouncedLabel}. Follow us on Instagram for the results and further updates.`
                  : "Open for both boys and girls aged 10–16. Showcase your recitation and compete for cash prizes worth over two lakh rupees."}
              </p>

              <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center lg:justify-start">
                {open ? (
                  <Link href="/student/register" className="poster-gold-button font-poster-sans rounded-full px-8 py-3.5 text-base text-center">
                    Register Now
                  </Link>
                ) : (
                  <span className="poster-gold-button font-poster-sans rounded-full px-8 py-3.5 text-base text-center cursor-default">{status === "upcoming" ? `Registration Opens ${SEASON.registrationStartShort}` : "Registration Closed"}</span>
                )}
                <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="font-poster-sans inline-flex items-center justify-center gap-2 rounded-full border-2 border-[#d9a43c] px-7 py-3 text-base font-semibold text-[var(--poster-gold-light)] hover:bg-[#d9a43c]/10 transition-colors">
                  <InstagramIcon className="w-6 h-6" />
                  Follow for Updates
                </a>
              </div>
            </div>

            {/* Visual: poster arch */}
            <div className="order-1 lg:order-2 w-full max-w-[480px] mx-auto">
              <GoldArch className="pb-8">
                <div className="flex flex-col items-center text-center">
                  <Image src="/images/s5/trust-logo.webp" alt="" width={190} height={190} className="w-20 sm:w-24 h-auto drop-shadow-[0_6px_14px_rgba(0,0,0,0.6)]" priority />
                  <Image src="/images/s5/title-block.webp" alt={`Qira'at Season 5 – ${SEASON.finaleDateShort}, ${SEASON.venue}`} width={945} height={427} className="w-full h-auto mt-3" priority />
                  <p className="font-poster-sans mt-4 text-sm sm:text-base font-semibold text-white poster-text-shadow">Age Category: 10–16 Years</p>
                </div>
              </GoldArch>
            </div>
          </div>
        </section>

        {/* ===== Key info ===== */}
        <section className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
            {[
              { icon: ICONS.calendar, label: "Grand Finale", value: SEASON.finaleDate },
              { icon: ICONS.pin, label: "Venue", value: SEASON.venueFull },
              { icon: ICONS.users, label: "Eligibility", value: "Boys & girls, 10–16 years" },
            ].map((item) => (
              <div key={item.label} className="poster-panel flex items-center gap-4 p-5 sm:p-6">
                <Icon path={item.icon} />
                <div>
                  <p className="font-poster-sans text-xs uppercase tracking-[0.18em] text-[var(--poster-gold)]">{item.label}</p>
                  <p className="font-poster-sans mt-1 text-white font-semibold text-sm sm:text-base">{item.value}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ===== Countdown: only shown once registration has closed (page re-renders every 60 s) ===== */}
        {!DEMO_MODE && status === "closed" && (
        <section className="container mx-auto px-4 sm:px-6 lg:px-8 pt-20 sm:pt-28">
          <div className="max-w-3xl mx-auto text-center">
            <p className="font-poster-sans text-xs sm:text-sm font-semibold uppercase tracking-[0.25em] text-[var(--poster-gold)]">Grand Finale Countdown</p>
            <h2 className="font-poster-serif mt-3 text-2xl sm:text-4xl font-bold text-white">{SEASON.finaleDate}</h2>
            <div className="mt-8">
              <Countdown target={SEASON.finaleAt} />
            </div>
          </div>
        </section>
        )}

        {/* ===== Prizes ===== */}
        <section id="prizes" className="scroll-mt-24 container mx-auto px-4 sm:px-6 lg:px-8 pt-20 sm:pt-28">
          <SectionHeading eyebrow="Rewards" title="Competition" gold="Prizes">
            Cash prizes for the top three reciters of Season {SEASON.number}.
          </SectionHeading>
          <div className="max-w-5xl mx-auto grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-8">
            {PRIZES.map((p, i) => (
              <div key={p.place} className={`poster-panel p-6 text-center transition-transform duration-300 hover:-translate-y-2 ${i === 0 ? "sm:-translate-y-4" : ""}`}>
                <Image src={p.src} alt="" width={300} height={300} className="w-44 sm:w-full max-w-[220px] mx-auto h-auto drop-shadow-[0_10px_20px_rgba(0,0,0,0.55)]" />
                <p className="font-poster-sans mt-4 text-xs uppercase tracking-[0.2em] text-[var(--poster-gold)]">{p.place}</p>
                <p className="font-poster-serif mt-1 text-3xl font-bold poster-gold-text">₹{p.amount}</p>
              </div>
            ))}
          </div>
          <p className="font-poster-sans text-center mt-10 text-[#f3e2c7]">
            Total prize pool <span className="font-poster-serif text-2xl font-bold poster-gold-text ml-1">₹{SEASON.prizes.total}</span>
          </p>
        </section>

        {/* ===== About ===== */}
        <section id="about" className="scroll-mt-24 container mx-auto px-4 sm:px-6 lg:px-8 pt-20 sm:pt-28">
          <SectionHeading eyebrow="About" title="The" gold="Competition" />
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-6 lg:gap-8">
            <div className="poster-panel p-6 sm:p-10 font-poster-sans space-y-6 text-[#f3e2c7] text-sm sm:text-base leading-relaxed">
              <div>
                <h3 className="font-poster-serif text-xl sm:text-2xl font-bold poster-gold-text mb-2">Event Overview</h3>
                <p>
                  <span className="text-[var(--poster-gold-light)] font-semibold">Dr Abdul Shakeel Charitable Trust</span> presents Qiraat Season-5, a National Level Qur&apos;an recitation competition for boys and girls aged 10 to 16. The grand finale will be held on {SEASON.finaleDate}, at the {SEASON.venueFull}.
                </p>
              </div>
              <div>
                <h3 className="font-poster-serif text-xl sm:text-2xl font-bold poster-gold-text mb-2">Background</h3>
                <p>The first three seasons of this competition were held very successfully in Saudi Arabia, and Season 4 was held in Mangalore, Karnataka. Season 5 now opens the competition to participants at the national level.</p>
              </div>
              <div>
                <h3 className="font-poster-serif text-xl sm:text-2xl font-bold poster-gold-text mb-2">Final Competition</h3>
                <p>The final round for the shortlisted participants will be held on {SEASON.finaleDate}, at the {SEASON.venue} in the presence of dignitaries.</p>
              </div>
            </div>

            <div className="poster-panel p-6 sm:p-8">
              <h3 className="font-poster-serif text-xl sm:text-2xl font-bold poster-gold-text">At a Glance</h3>
              <dl className="font-poster-sans mt-5 divide-y divide-[#d9a43c]/20 text-sm sm:text-base">
                {[
                  ["Season", `${SEASON.number} · National Level`],
                  ["Age", "10–16 years"],
                  ["Open to", "Boys and girls"],
                  ["Registration", registrationLabel(status)],
                  ["Video", "2-minute recitation"],
                  ["Finale", `${SEASON.finaleDateShort}, ${SEASON.venue}`],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 py-3">
                    <dt className="text-[#f3e2c7]/70">{k}</dt>
                    <dd className="text-white font-semibold text-right">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>

        {/* ===== How to participate ===== */}
        <section id="how-to-participate" className="scroll-mt-24 container mx-auto px-4 sm:px-6 lg:px-8 pt-20 sm:pt-28">
          <SectionHeading eyebrow="Steps" title="How to" gold="Participate" />
          <ol className="max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
            {STEPS.map((s, i) => (
              <li key={s.title} className="poster-panel p-6 text-center sm:text-left">
                <span className="font-poster-serif inline-flex w-12 h-12 items-center justify-center rounded-full poster-gold-surface text-xl font-bold text-[#3a0206]">{i + 1}</span>
                <h3 className="font-poster-serif mt-4 text-xl font-bold text-white">{s.title}</h3>
                <p className="font-poster-sans mt-2 text-sm text-[#f3e2c7]/85 leading-relaxed">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* ===== Call to action (gold band from the poster) ===== */}
        <section className="container mx-auto px-4 sm:px-6 lg:px-8 pt-20 sm:pt-28">
          <div className="max-w-6xl mx-auto rounded-3xl poster-gold-surface px-6 sm:px-12 py-10 sm:py-12 text-[#3a0206] grid grid-cols-1 md:grid-cols-[1fr_auto] gap-8 items-center">
            <div className="text-center md:text-left">
              <h2 className="font-poster-serif text-2xl sm:text-4xl font-bold">{open ? "Registration is open" : status === "upcoming" ? `Registration opens ${SEASON.registrationStartLabel}` : "Registration is closed"}</h2>
              <p className="font-poster-sans mt-2 text-sm sm:text-base font-medium">Registration period: {SEASON.registrationPeriodLabel}. Follow us for announcements and results.</p>
              <Image src="/images/s5/signature-v2.webp" alt="Dr Abdul Shakeel signature" width={340} height={120} className="w-40 h-auto mt-4 mx-auto md:mx-0" />
            </div>
            <div className="flex flex-col gap-3 font-poster-sans min-w-0">
              <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-3 rounded-full bg-[#3a0206] px-5 py-3 text-[var(--poster-gold-light)] hover:bg-[#4a0208] transition-colors">
                <InstagramIcon className="w-8 h-8 shrink-0" />
                <span className="font-poster-condensed text-sm sm:text-lg break-all">{SEASON.instagram}</span>
              </a>
              <a href={FACEBOOK_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-3 rounded-full bg-[#3a0206] px-5 py-3 text-[var(--poster-gold-light)] hover:bg-[#4a0208] transition-colors">
                <FacebookIcon className="w-8 h-8 shrink-0" />
                <span className="font-poster-condensed text-sm sm:text-lg break-all">{SEASON.facebook}</span>
              </a>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
