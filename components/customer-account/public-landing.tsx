import Link from "next/link";
import Image, { getImageProps } from "next/image";
import type { ReactNode } from "react";
import { Bangers } from "next/font/google";
import {
  AirVent, BadgeCheck, CalendarCheck, Clock, CookingPot, Flame, MapPin, MessageSquare, Phone,
  Refrigerator, ShieldCheck, Snowflake, Thermometer, Wrench,
} from "lucide-react";

import "@/styles/ice-landing.css";
import { PlatformLogo } from "@/components/platform-logo";
import { BUSINESS } from "@/components/customer-portal/portal-frame";
import { Icicles } from "@/components/customer-account/ice-brand";

// Chunky street-sign lettering closest to the CHILL PROS logo type.
const iceFont = Bangers({ weight: "400", subsets: ["latin"], variable: "--font-ice", display: "swap" });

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
    <a href={PHONE_TEL} className={`cp-ice-btn inline-flex items-center justify-center gap-2 rounded-xl ${className}`}>
      <Phone className="h-5 w-5" aria-hidden="true" />{children ?? `Call ${PHONE_DISPLAY}`}
    </a>
  );
}

/** Public Chill Pros landing page, styled after the Texas ice logo. */
export function PublicLanding({ form, hoodActive }: { form: ReactNode; hoodActive: boolean }) {
  return (
    <div className={`cb-platform cp-landing ${iceFont.variable} flex min-h-dvh flex-col text-white`}>
      {/* Sticky header with tap-to-call */}
      <header className="sticky top-0 z-30 bg-[#020407]/95 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
          <Link href="/book" className="flex items-center gap-2" aria-label="Chill Pros home">
            <PlatformLogo priority className="h-14 w-[62px] shrink-0 drop-shadow-[0_0_10px_rgba(30,144,255,0.7)] sm:h-16 sm:w-[70px]" />
            <span className="cp-ice-title hidden text-xl sm:block" style={{ fontSize: "1.6rem" }}>Chill Pros</span>
          </Link>
          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full border-2 border-[#1E90FF] bg-black px-3 py-1 text-xs font-bold text-[#BFE3FF] shadow-[0_0_10px_rgba(30,144,255,0.5)] md:inline-flex">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[#3FD17F]" />Open 24/7 for emergencies
            </span>
            <CallButton className="h-11 px-4 text-[15px]"><span className="sm:hidden">Call now</span><span className="hidden sm:inline">Call {PHONE_DISPLAY}</span></CallButton>
          </div>
        </div>
        <div className="cp-neon-rule" />
        <Icicles className="absolute inset-x-0 top-full h-5 sm:h-7" seed={3} />
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(30,144,255,0.35),transparent_62%)]" aria-hidden="true" />
          <div className="cp-frost pointer-events-none absolute inset-0" aria-hidden="true" />
          <div className="relative mx-auto grid max-w-6xl gap-6 px-4 pb-8 pt-12 sm:px-6 sm:pb-10 sm:pt-20 lg:grid-cols-[minmax(0,1fr)_260px] lg:items-center lg:gap-10">
            <div className="min-w-0">
            <p className="inline-flex items-center gap-2 rounded-full border-2 border-[#1E90FF] bg-black/70 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-[#BFE3FF] shadow-[0_0_12px_rgba(30,144,255,0.5)]">
              <Snowflake className="h-3.5 w-3.5" aria-hidden="true" />Same-day service · San Antonio, TX
            </p>
            <h1 className="cp-ice-title mt-5 max-w-3xl">
              Walk-in down? Ice machine out? AC or heat quit?
            </h1>
            <p className="mt-5 max-w-2xl text-lg text-[#D6E9FF] sm:text-xl">
              Chill Pros keeps San Antonio kitchens, businesses and homes running. Commercial refrigeration, kitchen equipment and HVAC, fixed right by a tech with 15 years in the trade.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <CallButton className="h-14 px-6 text-lg">Call now · {PHONE_DISPLAY}</CallButton>
              <a href="#book" className="cp-ghost-btn inline-flex h-14 items-center justify-center gap-2 rounded-xl px-6 text-lg font-bold">
                <CalendarCheck className="h-5 w-5" aria-hidden="true" />Book online
              </a>
              <a href={PHONE_SMS} className="inline-flex h-14 items-center justify-center gap-2 rounded-xl px-4 text-base font-semibold text-[#9CCBFF] hover:text-white">
                <MessageSquare className="h-5 w-5" aria-hidden="true" />Text us
              </a>
            </div>
            </div>
            <div className="pointer-events-none mx-auto w-32 sm:w-40 lg:w-full" aria-hidden="true">
              <Image src="/brand/texas-flag.webp" alt="" width={1024} height={1024} sizes="(min-width: 1024px) 260px, (min-width: 640px) 160px, 128px" className="h-auto w-full object-contain drop-shadow-[0_0_20px_rgba(30,144,255,0.3)]" />
            </div>
          </div>
          <figure className="relative m-0 bg-[#020407]">
            {/* A separate flow row guarantees the skyline stays below every CTA. */}
            <div className="relative h-52 overflow-hidden sm:h-72 lg:h-96">
              <picture>
                <source media="(max-width: 639px)" srcSet={getImageProps({ src: "/brand/san-antonio-night-1200.webp", alt: "", width: 1200, height: 631, sizes: "100vw", priority: true }).props.srcSet} />
                <Image
                  src="/brand/san-antonio-night-2400.webp"
                  alt="San Antonio at night, with the Tower of the Americas above downtown."
                  fill
                  sizes="100vw"
                  loading="eager"
                  fetchPriority="high"
                  className="object-cover object-[63%_38%] [filter:grayscale(1)_sepia(1)_hue-rotate(170deg)_saturate(2.5)_brightness(0.85)_contrast(1.15)] sm:object-[center_38%]"
                />
              </picture>
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,#020407_0%,rgba(2,4,7,0.4)_15%,transparent_35%,transparent_65%,#020407_100%)]" />
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[#1E90FF]/15 mix-blend-color" />
            </div>
            <figcaption className="relative mx-auto max-w-6xl px-4 pb-3 text-right text-[10px] text-[#9CB7D6] sm:px-6">
              Photo: <a className="underline hover:text-white" href="https://www.flickr.com/photos/joncutrer/12216535856/">Jonathan Cutrer</a>{" · "}
              <a className="underline hover:text-white" href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</a>{" · cropped & blue toned"}
            </figcaption>
          </figure>
        </section>

        {/* Trust bar */}
        <section className="relative border-y-2 border-[#1E90FF] bg-black shadow-[0_0_18px_rgba(30,144,255,0.45)]">
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-4 px-4 py-5 sm:px-6 md:grid-cols-4">
            {[
              { icon: BadgeCheck, title: "15 years in the trade", body: "Hot side & cold side" },
              { icon: Clock, title: "Open 24/7", body: "Emergencies get priority" },
              { icon: ShieldCheck, title: "Written quote first", body: "Nothing done without your OK" },
              { icon: Wrench, title: "Commercial & residential", body: "Restaurants, shops, homes" },
            ].map(({ icon: Icon, title, body }) => (
              <div key={title} className="flex items-start gap-3">
                <span className="cp-ice-chip inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                <div><p className="text-[15px] font-bold">{title}</p><p className="text-sm text-[#9CB7D6]">{body}</p></div>
              </div>
            ))}
          </div>
          <Icicles className="absolute inset-x-0 top-full h-5 sm:h-6" seed={7} />
        </section>

        {/* Emergency strip */}
        <section className="mx-auto max-w-6xl px-4 pt-14 sm:px-6">
          <div className="cp-ice-panel flex flex-col items-start justify-between gap-4 overflow-hidden p-5 sm:flex-row sm:items-center sm:p-7">
            <div className="relative">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#FF8A80]">Emergency?</p>
              <h2 className="cp-ice-title mt-1">Product melting? Kitchen down?</h2>
              <p className="mt-2 text-[#D6E9FF]">Don&apos;t wait for a slot. Call or text and we&apos;ll head your way, nights and weekends included.</p>
            </div>
            <CallButton className="relative h-14 w-full shrink-0 px-6 text-lg sm:w-auto" />
          </div>
        </section>

        {/* Services */}
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <h2 className="cp-ice-title">What we fix</h2>
          <p className="mt-3 max-w-2xl text-[#B9D3EE]">One call covers the cold side, the hot line and the air.{hoodActive ? " Vent hood cleaning too." : ""}</p>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {SERVICES.map(({ icon: Icon, title, body }) => (
              <div key={title} className="cp-ice-panel overflow-hidden p-5">
                <span className="cp-ice-chip inline-flex h-12 w-12 items-center justify-center rounded-xl"><Icon className="h-6 w-6" aria-hidden="true" /></span>
                <h3 className="mt-4 text-lg font-bold text-white">{title}</h3>
                <p className="mt-1 text-[15px] text-[#B9D3EE]">{body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section className="relative border-y-2 border-[#1E90FF] bg-black py-14 shadow-[0_0_18px_rgba(30,144,255,0.35)]">
          <div className="cp-frost pointer-events-none absolute inset-0" aria-hidden="true" />
          <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="cp-ice-title">How it works</h2>
            <ol className="mt-8 grid gap-5 md:grid-cols-3">
              {STEPS.map((step, i) => (
                <li key={step.title} className="cp-ice-panel p-5">
                  <span className="cp-ice-title block" style={{ fontSize: "2.6rem" }}>{i + 1}</span>
                  <h3 className="mt-2 text-lg font-bold text-white">{step.title}</h3>
                  <p className="mt-1 text-[15px] text-[#B9D3EE]">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
          <Icicles className="absolute inset-x-0 top-full h-5 sm:h-6" seed={11} />
        </section>

        {/* Booking */}
        <section id="book" className="scroll-mt-24 mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr] lg:items-start">
            <div>
              <h2 className="cp-ice-title">Book online</h2>
              <p className="mt-3 text-[#B9D3EE]">Pick an open arrival window and tell us about the job. The tech calls when on the way.</p>
              <div className="cp-ice-panel mt-6 p-5">
                <p className="font-bold text-white">Need it sooner than the next open slot?</p>
                <p className="mt-1 text-[15px] text-[#B9D3EE]">Same-day and emergency calls go by phone.</p>
                <CallButton className="mt-4 h-12 w-full px-5 text-base" />
                <a href={PHONE_SMS} className="cp-ghost-btn mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl text-base font-semibold">
                  <MessageSquare className="h-5 w-5" aria-hidden="true" />Text {PHONE_DISPLAY}
                </a>
              </div>

            </div>
            <div className="cp-ice-panel overflow-hidden p-5 sm:p-6">
              <Icicles className="absolute inset-x-0 top-0 h-5" seed={5} />
              <div className="pt-3">{form}</div>
            </div>
          </div>
        </section>

        {/* Service area */}
        <section className="relative border-t-2 border-[#1E90FF] bg-black py-12">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="cp-ice-title flex items-center gap-3"><MapPin className="h-8 w-8 shrink-0 text-[#1E90FF]" aria-hidden="true" />Serving San Antonio</h2>
            <p className="mt-2 text-[#B9D3EE]">And the surrounding areas.</p>
            <ul className="mt-5 flex flex-wrap gap-2">
              {AREAS.map((a) => <li key={a} className="rounded-full border-2 border-[#1E90FF] bg-[#04080f] px-3 py-1 text-sm font-semibold text-[#D6E9FF] shadow-[0_0_8px_rgba(30,144,255,0.35)]">{a}</li>)}
            </ul>
          </div>
        </section>
      </main>

      <footer className="relative bg-[#020407] pb-[calc(env(safe-area-inset-bottom)+72px)] sm:pb-[env(safe-area-inset-bottom)]">
        <div className="cp-neon-rule" />
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-7 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-4">
            <PlatformLogo decorative className="h-20 w-[88px] shrink-0 drop-shadow-[0_0_10px_rgba(30,144,255,0.7)]" />
            <div className="text-sm">
              <p className="font-bold">{BUSINESS.legalName}</p>
              <p className="text-[#9CB7D6]">HVAC &amp; commercial refrigeration · {BUSINESS.city}</p>
              <p className="cp-ice-title mt-1" style={{ fontSize: "1.25rem" }}>Keeping San Antonio chill</p>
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
      <div className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-2 gap-2 border-t-2 border-[#1E90FF] bg-[#020407]/95 p-3 pb-[calc(env(safe-area-inset-bottom)+12px)] shadow-[0_-4px_18px_rgba(30,144,255,0.4)] backdrop-blur sm:hidden">
        <a href={PHONE_TEL} className="cp-ice-btn flex h-12 items-center justify-center gap-2 rounded-xl text-base"><Phone className="h-5 w-5" aria-hidden="true" />Call now</a>
        <a href="#book" className="cp-ghost-btn flex h-12 items-center justify-center gap-2 rounded-xl text-base font-bold"><CalendarCheck className="h-5 w-5" aria-hidden="true" />Book online</a>
      </div>
    </div>
  );
}
