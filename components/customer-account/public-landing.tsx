import Link from "next/link";
import type { ReactNode } from "react";
import {
  AirVent, BadgeCheck, CalendarCheck, Clock, CookingPot, Flame, MapPin, MessageSquare, Phone,
  Refrigerator, ShieldCheck, Snowflake, Thermometer, Wrench,
} from "lucide-react";

import { PlatformLogo } from "@/components/platform-logo";
import { BUSINESS } from "@/components/customer-portal/portal-frame";
import { SanAntonioSkyline } from "@/components/customer-account/sa-skyline";

export const PHONE_DISPLAY = "(210) 816-1372";
export const PHONE_TEL = "tel:+12108161372";
export const PHONE_SMS = "sms:+12108161372";

const SERVICES: { icon: typeof Snowflake; title: string; body: string }[] = [
  { icon: Refrigerator, title: "Walk-in coolers & freezers", body: "Warm box, iced coil, compressor or fan down. We get product back to temp fast." },
  { icon: Snowflake, title: "Ice machines", body: "No ice, slow ice, leaks, cleaning and sanitizing. Every major brand." },
  { icon: Thermometer, title: "Reach-ins & prep tables", body: "Line coolers, undercounters and display cases holding temp again." },
  { icon: CookingPot, title: "Kitchen equipment", body: "Ovens, fryers, griddles, steamers and the rest of the hot line." },
  { icon: AirVent, title: "Commercial AC & heat", body: "Rooftop units, splits and make-up air for restaurants, shops and offices." },
  { icon: Flame, title: "Home AC & heating", body: "No cool, no heat, strange noises or high bills. Same-day service." },
];

const STEPS = [
  { title: "Call, text or book", body: "Tell us what's going on. Emergencies get a call back right away." },
  { title: "We diagnose on site", body: "A tech with 15 years in the trade finds the real problem." },
  { title: "You approve, we fix", body: "Written quote before any repair. Pay by card on the spot." },
];

const AREAS = ["Downtown", "Stone Oak", "Alamo Heights", "Medical Center", "Northwest Side", "Helotes", "Live Oak", "Schertz", "Converse", "Universal City", "Leon Valley", "Southside"];

function CallButton({ className = "", children }: { className?: string; children?: ReactNode }) {
  return (
    <a href={PHONE_TEL} className={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#1F6FEB] font-bold text-white shadow-[0_6px_20px_rgba(31,111,235,0.45)] transition hover:bg-[#1a5fd0] ${className}`}>
      <Phone className="h-5 w-5" aria-hidden="true" />{children ?? `Call ${PHONE_DISPLAY}`}
    </a>
  );
}

/** Public Chill Pros landing page: emergency call path up top, online booking below. */
export function PublicLanding({ form, hoodActive }: { form: ReactNode; hoodActive: boolean }) {
  return (
    <div className="cb-platform flex min-h-dvh flex-col bg-[#05070A] text-white">
      {/* Sticky header with tap-to-call, always in reach */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#05070A]/90 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
          <Link href="/book" className="flex items-center gap-2" aria-label="Chill Pros home">
            <PlatformLogo priority className="h-14 w-[62px] shrink-0 sm:h-16 sm:w-[70px]" />
            <span className="hidden text-[11px] font-bold uppercase leading-tight tracking-[0.18em] text-[#9CCBFF] sm:block">HVAC &amp; Refrigeration<br />San Antonio, TX</span>
          </Link>
          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full border border-[#1F8A4C]/50 bg-[#1F8A4C]/15 px-3 py-1 text-xs font-semibold text-[#7BE0A6] md:inline-flex">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[#3FD17F]" />Open 24/7 for emergencies
            </span>
            <CallButton className="h-11 px-4 text-[15px]"><span className="sm:hidden">Call now</span><span className="hidden sm:inline">Call {PHONE_DISPLAY}</span></CallButton>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(31,111,235,0.35),transparent_60%)]" aria-hidden="true" />
          <div className="pointer-events-none absolute inset-0 opacity-[0.045] [background-image:url('/brand/chill-pros-camo-blue.svg')] [background-size:420px]" aria-hidden="true" />
          <div className="relative mx-auto max-w-6xl px-4 pb-44 pt-10 sm:px-6 sm:pb-72 sm:pt-16 lg:pb-80">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#9CCBFF]/30 bg-[#9CCBFF]/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-[#9CCBFF]">
              <Snowflake className="h-3.5 w-3.5" aria-hidden="true" />Same-day service · San Antonio
            </p>
            <h1 className="mt-4 max-w-3xl text-[38px] font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
              Walk-in down? Ice machine out? <span className="bg-gradient-to-r from-[#9CCBFF] to-[#1F6FEB] bg-clip-text text-transparent">AC or heat quit?</span>
            </h1>
            <p className="mt-4 max-w-2xl text-lg text-white/80 sm:text-xl">
              Chill Pros keeps San Antonio kitchens, businesses and homes running. Commercial refrigeration, kitchen equipment and HVAC, fixed right by a tech with 15 years in the trade.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <CallButton className="h-14 px-6 text-lg">Call now · {PHONE_DISPLAY}</CallButton>
              <a href="#book" className="inline-flex h-14 items-center justify-center gap-2 rounded-xl border border-[#9CCBFF]/40 bg-white/5 px-6 text-lg font-bold text-white backdrop-blur transition hover:bg-white/10">
                <CalendarCheck className="h-5 w-5" aria-hidden="true" />Book online
              </a>
              <a href={PHONE_SMS} className="inline-flex h-14 items-center justify-center gap-2 rounded-xl px-4 text-base font-semibold text-[#9CCBFF] hover:text-white">
                <MessageSquare className="h-5 w-5" aria-hidden="true" />Text us
              </a>
            </div>
          </div>
          <SanAntonioSkyline className="pointer-events-none absolute inset-x-0 bottom-0 h-40 w-full sm:h-56" />
        </section>

        {/* Trust bar */}
        <section className="border-y border-white/10 bg-[#0A1220]">
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-4 px-4 py-5 sm:px-6 md:grid-cols-4">
            {[
              { icon: BadgeCheck, title: "15 years in the trade", body: "Hot side & cold side" },
              { icon: Clock, title: "Open 24/7", body: "Emergencies get priority" },
              { icon: ShieldCheck, title: "Written quote first", body: "Nothing done without your OK" },
              { icon: Wrench, title: "Commercial & residential", body: "Restaurants, shops, homes" },
            ].map(({ icon: Icon, title, body }) => (
              <div key={title} className="flex items-start gap-3">
                <Icon className="mt-0.5 h-6 w-6 shrink-0 text-[#9CCBFF]" aria-hidden="true" />
                <div><p className="text-[15px] font-bold">{title}</p><p className="text-sm text-white/60">{body}</p></div>
              </div>
            ))}
          </div>
        </section>

        {/* Emergency strip */}
        <section className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
          <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#F04438]/40 bg-gradient-to-r from-[#3A0D0D] to-[#1A0A0A] p-5 sm:flex-row sm:items-center sm:p-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#FDA29B]">Emergency?</p>
              <p className="mt-1 text-xl font-bold sm:text-2xl">Product melting or kitchen down right now? Don&apos;t wait for a slot.</p>
              <p className="mt-1 text-white/70">Call or text and we&apos;ll head your way, nights and weekends included.</p>
            </div>
            <CallButton className="h-14 w-full shrink-0 px-6 text-lg sm:w-auto" />
          </div>
        </section>

        {/* Services */}
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">What we fix</h2>
          <p className="mt-2 max-w-2xl text-white/70">One call covers the cold side, the hot line and the air.{hoodActive ? " Vent hood cleaning too." : ""}</p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SERVICES.map(({ icon: Icon, title, body }) => (
              <div key={title} className="group relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-b from-[#0E1B30] to-[#0A1220] p-5 transition hover:border-[#1F6FEB]/60">
                <div className="absolute -right-8 -top-8 h-24 w-24 rounded-full bg-[#1F6FEB]/20 blur-2xl transition group-hover:bg-[#1F6FEB]/40" aria-hidden="true" />
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#1F6FEB]/20 text-[#9CCBFF]"><Icon className="h-6 w-6" aria-hidden="true" /></span>
                <h3 className="mt-3 text-lg font-bold">{title}</h3>
                <p className="mt-1 text-[15px] text-white/70">{body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section className="bg-[#0A1220] py-12">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">How it works</h2>
            <ol className="mt-6 grid gap-4 md:grid-cols-3">
              {STEPS.map((step, i) => (
                <li key={step.title} className="rounded-2xl border border-white/10 bg-[#05070A] p-5">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#1F6FEB] text-lg font-extrabold">{i + 1}</span>
                  <h3 className="mt-3 text-lg font-bold">{step.title}</h3>
                  <p className="mt-1 text-[15px] text-white/70">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Booking */}
        <section id="book" className="scroll-mt-24 mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr] lg:items-start">
            <div>
              <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Book online</h2>
              <p className="mt-2 text-white/70">Pick an open arrival window and tell us about the job. The tech calls when on the way.</p>
              <div className="mt-6 rounded-2xl border border-white/10 bg-[#0A1220] p-5">
                <p className="font-bold">Need it sooner than the next open slot?</p>
                <p className="mt-1 text-[15px] text-white/70">Same-day and emergency calls go by phone.</p>
                <CallButton className="mt-4 h-12 w-full px-5 text-base" />
                <a href={PHONE_SMS} className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-white/15 text-base font-semibold text-[#9CCBFF] hover:bg-white/5">
                  <MessageSquare className="h-5 w-5" aria-hidden="true" />Text {PHONE_DISPLAY}
                </a>
              </div>
            </div>
            <div className="relative overflow-hidden rounded-2xl bg-white p-5 text-[#0B1220] shadow-[0_20px_60px_rgba(31,111,235,0.25)] sm:p-6">
              <div className="absolute inset-x-0 top-0 h-[4px] bg-gradient-to-r from-[#1F6FEB] via-[#9CCBFF] to-[#1F6FEB]" aria-hidden="true" />
              {form}
            </div>
          </div>
        </section>

        {/* Service area */}
        <section className="border-t border-white/10 bg-[#0A1220] py-10">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="flex items-center gap-2 text-2xl font-extrabold"><MapPin className="h-6 w-6 text-[#9CCBFF]" aria-hidden="true" />Serving San Antonio &amp; surrounding areas</h2>
            <ul className="mt-4 flex flex-wrap gap-2">
              {AREAS.map((a) => <li key={a} className="rounded-full border border-white/15 px-3 py-1 text-sm text-white/80">{a}</li>)}
            </ul>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 bg-[#05070A] pb-[calc(env(safe-area-inset-bottom)+72px)] sm:pb-[env(safe-area-inset-bottom)]">
        <div className="h-[3px] bg-gradient-to-r from-[#1F6FEB] via-[#9CCBFF] to-[#1F6FEB]" aria-hidden="true" />
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-4">
            <PlatformLogo decorative className="h-14 w-16 shrink-0" />
            <div className="text-sm">
              <p className="font-bold">{BUSINESS.legalName}</p>
              <p className="text-white/70">HVAC &amp; commercial refrigeration · {BUSINESS.city}</p>
              <p className="cb-display mt-0.5 text-[13px] tracking-[0.18em] text-[#9CCBFF]">Keeping San Antonio chill</p>
            </div>
          </div>
          <div className="text-sm sm:text-right">
            <a href={PHONE_TEL} className="block text-lg font-bold text-white">{PHONE_DISPLAY}</a>
            <a href={`mailto:${BUSINESS.email}`} className="font-semibold text-[#9CCBFF] hover:underline">{BUSINESS.email}</a>
            <Link href="/sign-in" className="mt-2 block text-xs text-white/40 hover:text-white/70">Staff sign in</Link>
          </div>
        </div>
      </footer>

      {/* Mobile sticky call bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-2 gap-2 border-t border-white/10 bg-[#05070A]/95 p-3 pb-[calc(env(safe-area-inset-bottom)+12px)] backdrop-blur sm:hidden">
        <a href={PHONE_TEL} className="flex h-12 items-center justify-center gap-2 rounded-xl bg-[#1F6FEB] text-base font-bold text-white"><Phone className="h-5 w-5" aria-hidden="true" />Call now</a>
        <a href="#book" className="flex h-12 items-center justify-center gap-2 rounded-xl border border-[#9CCBFF]/40 text-base font-bold text-white"><CalendarCheck className="h-5 w-5" aria-hidden="true" />Book online</a>
      </div>
    </div>
  );
}
