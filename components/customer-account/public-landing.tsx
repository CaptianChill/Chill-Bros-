import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { AirVent, CalendarCheck, Flame, MessageSquare, Phone, Refrigerator, Snowflake, Thermometer, CookingPot } from "lucide-react";

import { PlatformLogo } from "@/components/platform-logo";
import { BUSINESS } from "@/components/customer-portal/portal-frame";
import { DISPLAY, PHONE_DISPLAY, PHONE_SMS, PHONE_TEL, displayFont } from "@/components/customer-account/brand";
import { SanAntonioSkyline } from "@/components/customer-account/sa-skyline";

export { PHONE_DISPLAY, PHONE_SMS, PHONE_TEL };

// The two photos are decorative illustrations. Each sits on a navy gradient so the page holds up without them.
const FEATURED = [
  { icon: Refrigerator, title: "Walk-in coolers & freezers", body: "Coils · Compressors · Fans", photo: "/brand/hero-coldroom.webp" },
  { icon: CookingPot, title: "Kitchen equipment", body: "Ovens · Fryers · Griddles · Steamers", photo: "/brand/hero-kitchen.webp" },
];

const SERVICES: { icon: typeof Snowflake; title: string; body: string }[] = [
  { icon: Snowflake, title: "Ice machines", body: "Repair & sanitizing" },
  { icon: Thermometer, title: "Reach-ins & prep tables", body: "Undercounters & display cases" },
  { icon: AirVent, title: "Commercial AC & heat", body: "Rooftops · Splits · Make-up air" },
  { icon: Flame, title: "Home AC & heating", body: "No cool · No heat" },
];

const FACTS = [
  { big: "15 years", small: "In the trade" },
  { big: "24/7", small: "Emergencies" },
  { big: "Written quote", small: "Before repairs" },
  { big: "Commercial", small: "& residential" },
];

const STEPS = ["Call or book", "We diagnose", "You approve, we fix"];

const AREAS = ["Downtown", "Stone Oak", "Alamo Heights", "Medical Center", "Northwest Side", "Helotes", "Live Oak", "Schertz", "Converse", "Universal City", "Leon Valley", "Southside"];

const SHELL = "mx-auto max-w-6xl px-4 sm:px-6";
const PRIMARY = "inline-flex items-center justify-center gap-2.5 rounded-2xl bg-[linear-gradient(180deg,#2f86ff,#1560da)] font-bold text-white! shadow-[0_10px_30px_rgba(22,104,232,0.5)] ring-1 ring-inset ring-white/25 transition hover:brightness-110 active:scale-[0.985]";
const GHOST = "inline-flex items-center justify-center gap-2.5 rounded-2xl border border-[#bfe0ff]/45 bg-[#040b18]/50 font-bold text-white! backdrop-blur transition hover:border-[#bfe0ff] hover:bg-[#bfe0ff]/15";
const H2 = `${DISPLAY} text-[2.75rem]! leading-none! sm:text-[3.5rem]!`;

/** Public Chill Pros landing page: call and book, always within reach. */
export function PublicLanding({ form, hoodActive }: { form: ReactNode; hoodActive: boolean }) {
  return (
    <div className={`${displayFont.variable} cb-platform flex min-h-dvh flex-col bg-[#040b18]! text-white`}>
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#040b18]/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className={`${SHELL} flex items-center justify-between gap-3 py-2`}>
          <Link href="/book" className="flex items-center gap-3" aria-label="Chill Pros home">
            <PlatformLogo priority className="h-14 w-[62px] shrink-0 sm:h-16 sm:w-[70px]" />
            <span className="hidden text-[11px] font-bold uppercase leading-tight tracking-[0.18em] text-[#bfe0ff] md:block">HVAC &amp; Refrigeration<br />San Antonio, TX</span>
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.1em] text-[#7ee7ad]">
              <span className="h-2 w-2 rounded-full bg-[#3fd17f] motion-safe:animate-pulse" aria-hidden="true" />Open 24/7
            </span>
            <a href="#book" className={`${GHOST} h-11 rounded-xl! px-4 text-[15px] max-md:hidden`}>Book online</a>
            <a href={PHONE_TEL} className={`${PRIMARY} h-11 rounded-xl! px-4 text-[15px]`}>
              <Phone className="h-4 w-4" aria-hidden="true" />
              <span className="sm:hidden">Call</span><span className="hidden sm:inline">{PHONE_DISPLAY}</span>
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative isolate flex min-h-[calc(100svh-156px)] items-end overflow-hidden sm:min-h-[600px] sm:items-center lg:min-h-[700px]">
          <div className="absolute inset-0 -z-10 bg-[linear-gradient(155deg,#16447f_0%,#0a1f40_45%,#040b18_100%)]" aria-hidden="true">
            <Image src="/brand/hero-coldroom.webp" alt="" fill sizes="100vw" loading="eager" fetchPriority="high" className="object-cover brightness-125" />
            <div className="absolute inset-0 bg-[#040b18]/30 sm:bg-transparent sm:bg-[linear-gradient(90deg,rgba(4,11,24,0.95)_0%,rgba(4,11,24,0.78)_45%,rgba(4,11,24,0.2)_100%)]" />
            <div className="absolute inset-0 bg-[linear-gradient(0deg,#040b18_2%,rgba(4,11,24,0.55)_40%,rgba(4,11,24,0)_75%)]" />
          </div>

          <div className={`${SHELL} w-full pb-8 pt-10 sm:py-20`}>
            <p className="inline-flex items-center gap-2 rounded-full border border-[#bfe0ff]/35 bg-[#040b18]/55 px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-[#bfe0ff] backdrop-blur">
              <Snowflake className="h-3.5 w-3.5" aria-hidden="true" />Same-day service · San Antonio
            </p>
            <h1 className={`${DISPLAY} mt-4 text-[clamp(2.9rem,13vw,7.5rem)] leading-[0.9]! [text-shadow:0_4px_30px_rgba(0,0,0,0.55)]!`}>
              <span className="block">Walk-in down?</span>
              <span className="block">Ice machine out?</span>
              <span className="block text-[#8fd0ff]">AC quit?</span>
            </h1>
            <p className="mt-4 text-base font-semibold text-[#dcecff] sm:text-xl">Refrigeration · Kitchen equipment · HVAC</p>
            <div className="mt-6 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:items-center">
              <a href={PHONE_TEL} className={`${PRIMARY} h-16 px-7 text-xl`}>
                <Phone className="h-6 w-6" aria-hidden="true" />Call {PHONE_DISPLAY}
              </a>
              <a href="#book" className={`${GHOST} h-14 px-7 text-lg sm:h-16`}>
                <CalendarCheck className="h-5 w-5" aria-hidden="true" />Book online
              </a>
              <a href={PHONE_SMS} className="inline-flex h-11 items-center justify-center gap-2 px-3 text-base font-bold text-[#bfe0ff]! hover:underline">
                <MessageSquare className="h-5 w-5" aria-hidden="true" />Text us
              </a>
            </div>
          </div>
        </section>

        {/* Facts */}
        <section aria-label="Why Chill Pros" className="border-y border-[#bfe0ff]/15 bg-[#0a1830]">
          <ul className={`${SHELL} grid grid-cols-2 gap-y-5 py-6 md:grid-cols-4`}>
            {FACTS.map((fact) => (
              <li key={fact.big} className="border-l-2 border-[#3d9bff] pl-3">
                <p className="font-[family-name:var(--font-barlow-condensed)] text-[1.75rem] font-extrabold uppercase leading-none sm:text-4xl">{fact.big}</p>
                <p className="mt-1 text-xs font-bold uppercase tracking-[0.14em] text-[#9fbbdd]">{fact.small}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* Services */}
        <section className={`${SHELL} py-14 sm:py-20`}>
          <h2 className={H2}>What we fix</h2>
          <div className="mt-7 grid gap-3 sm:gap-4 md:grid-cols-2">
            {FEATURED.map(({ icon: Icon, title, body, photo }) => (
              <div key={title} className="relative isolate flex min-h-[230px] items-end overflow-hidden rounded-3xl border border-[#bfe0ff]/20 bg-[linear-gradient(140deg,#17457f,#0a1830_70%)] p-5 sm:min-h-[320px] sm:p-7">
                <Image src={photo} alt="" fill sizes="(max-width: 768px) 100vw, 560px" className="-z-10 object-cover" />
                <div className="absolute inset-0 -z-10 bg-[linear-gradient(0deg,rgba(4,11,24,0.96)_5%,rgba(4,11,24,0.55)_55%,rgba(4,11,24,0.1)_100%)]" aria-hidden="true" />
                <div>
                  <Icon className="h-8 w-8 text-[#8fd0ff]" aria-hidden="true" />
                  <h3 className={`${DISPLAY} mt-2 text-[2rem] leading-none! sm:text-4xl`}>{title}</h3>
                  <p className="mt-1.5 text-sm font-semibold text-[#c9e2ff] sm:text-base">{body}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:mt-4 sm:gap-4 lg:grid-cols-4">
            {SERVICES.map(({ icon: Icon, title, body }) => (
              <div key={title} className="rounded-2xl border border-[#bfe0ff]/15 bg-[linear-gradient(180deg,#0e2344,#09162b)] p-4 transition hover:border-[#3d9bff] sm:p-5">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#1668e8]/25 text-[#8fd0ff]"><Icon className="h-6 w-6" aria-hidden="true" /></span>
                <h3 className={`${DISPLAY} mt-3 text-[1.35rem] leading-[1.05]! sm:text-2xl`}>{title}</h3>
                <p className="mt-1.5 text-sm text-[#a9c3e2]">{body}</p>
              </div>
            ))}
          </div>
          {hoodActive ? (
            <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#bfe0ff]/25 px-4 py-2 text-sm font-bold text-[#bfe0ff]">
              <Snowflake className="h-4 w-4" aria-hidden="true" />Vent hood cleaning
            </p>
          ) : null}
        </section>

        {/* Emergency */}
        <section className="bg-[linear-gradient(110deg,#d9edff,#8fd0ff)] text-[#061226]">
          <div className={`${SHELL} flex flex-col gap-5 py-9 md:flex-row md:items-center md:justify-between`}>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em]">Emergency · Nights &amp; weekends</p>
              <h2 className={`${H2} mt-1`}>Kitchen down?</h2>
            </div>
            <a href={PHONE_TEL} className="inline-flex h-16 items-center justify-center gap-3 rounded-2xl bg-[#061226] px-8 text-xl font-bold text-white! shadow-[0_12px_30px_rgba(6,18,38,0.35)] transition hover:bg-[#10294f]">
              <Phone className="h-6 w-6" aria-hidden="true" />Call {PHONE_DISPLAY}
            </a>
          </div>
        </section>

        {/* Booking */}
        <section id="book" className={`${SHELL} scroll-mt-20 py-14 sm:py-20`}>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:items-start lg:gap-12">
            <div className="lg:sticky lg:top-28">
              <h2 className={H2}>Book online</h2>
              <ol className="mt-6 space-y-3">
                {STEPS.map((step, i) => (
                  <li key={step} className="flex items-center gap-3 text-lg font-bold">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#3d9bff] bg-[#1668e8]/25 text-base text-[#bfe0ff]">{i + 1}</span>
                    {step}
                  </li>
                ))}
              </ol>
              <div className="mt-7 rounded-2xl border border-[#bfe0ff]/20 bg-[#0a1830] p-5">
                <p className="font-bold">Same-day or emergency? Call.</p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
                  <a href={PHONE_TEL} className={`${PRIMARY} h-12 rounded-xl! text-base`}><Phone className="h-5 w-5" aria-hidden="true" />{PHONE_DISPLAY}</a>
                  <a href={PHONE_SMS} className={`${GHOST} h-12 rounded-xl! text-base`}><MessageSquare className="h-5 w-5" aria-hidden="true" />Text us</a>
                </div>
              </div>
            </div>
            <div className="relative min-w-0 overflow-hidden rounded-3xl border border-[#bfe0ff]/25 bg-[#0b1a32] p-4 pt-6 shadow-[0_30px_80px_rgba(22,104,232,0.28)] sm:p-7">
              <div className="absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,#1668e8,#bfe0ff,#1668e8)]" aria-hidden="true" />
              {form}
            </div>
          </div>
        </section>

        {/* Service area */}
        <section className="border-t border-[#bfe0ff]/15 bg-[#07132a] pt-12">
          <div className={SHELL}>
            <h2 className={`${DISPLAY} text-[2rem]! leading-none! sm:text-[2.5rem]!`}>San Antonio &amp; nearby</h2>
            <ul className="mt-5 flex flex-wrap gap-2">
              {AREAS.map((a) => <li key={a} className="rounded-full border border-[#bfe0ff]/25 px-3 py-1 text-sm font-semibold text-[#c9e2ff]">{a}</li>)}
            </ul>
          </div>
          <SanAntonioSkyline className="mt-2 block aspect-[10/3] max-h-[380px] w-full" />
        </section>
      </main>

      <footer className="border-t border-[#3d9bff]/50 bg-[#030811] pb-[calc(env(safe-area-inset-bottom)+84px)] sm:pb-[env(safe-area-inset-bottom)]">
        <div className={`${SHELL} flex flex-col gap-5 py-7 sm:flex-row sm:items-center sm:justify-between`}>
          <div className="flex items-center gap-4">
            <PlatformLogo decorative className="h-14 w-16 shrink-0" />
            <div className="text-sm">
              <p className="font-bold">{BUSINESS.legalName}</p>
              <p className="text-white/70">{BUSINESS.city}</p>
              <p className="mt-0.5 font-[family-name:var(--font-barlow-condensed)] text-sm font-bold uppercase tracking-[0.18em] text-[#8fd0ff]">Keeping San Antonio chill</p>
            </div>
          </div>
          <div className="text-sm sm:text-right">
            <a href={PHONE_TEL} className="block text-lg font-bold text-white!">{PHONE_DISPLAY}</a>
            <a href={`mailto:${BUSINESS.email}`} className="font-semibold text-[#8fd0ff]! hover:underline">{BUSINESS.email}</a>
            <Link href="/sign-in" className="mt-3 block text-xs text-white/50! hover:text-white/80!">Staff sign in</Link>
          </div>
        </div>
      </footer>

      {/* Phone action bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-2 gap-2 border-t border-[#bfe0ff]/20 bg-[#040b18]/95 px-3 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-3 backdrop-blur sm:hidden">
        <a href={PHONE_TEL} className={`${PRIMARY} h-[52px] rounded-xl! text-base`}><Phone className="h-5 w-5" aria-hidden="true" />Call now</a>
        <a href="#book" className={`${GHOST} h-[52px] rounded-xl! text-base`}><CalendarCheck className="h-5 w-5" aria-hidden="true" />Book online</a>
      </div>
    </div>
  );
}
