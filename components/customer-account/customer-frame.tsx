import { PlatformLogo } from "@/components/platform-logo";
import Link from "next/link";
import { Phone, Snowflake } from "lucide-react";
import type { ReactNode } from "react";

import { BUSINESS } from "@/components/customer-portal/portal-frame";
import { PHONE_DISPLAY, PHONE_TEL, displayFont } from "@/components/customer-account/brand";

/** Customer account frame using the shared platform brand and surfaces. */
export function CustomerFrame({ children, accountName, right }: { children: ReactNode; accountName?: string | null; right?: ReactNode }) {
  return (
    <div className={`${displayFont.variable} cb-platform cb-portal flex min-h-dvh flex-col`}>
      <header className="bg-[#040b18] text-white pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
          <Link href="/my" className="flex shrink-0 items-center gap-3" aria-label="Chill Pros home">
            <PlatformLogo priority className="h-16 w-[70px] shrink-0 sm:h-[76px] sm:w-[83px]" />
          </Link>
          <div className="flex min-w-0 items-center gap-3">
            <div className="min-w-0 text-right">
              {accountName ? (
                <p className="max-w-[170px] truncate text-[13px] font-semibold text-white sm:max-w-xs">{accountName}</p>
              ) : (
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#bfe0ff]">HVAC &amp; Refrigeration</p>
              )}
              {right}
            </div>
            <a href={PHONE_TEL} aria-label={`Call ${PHONE_DISPLAY}`} className="inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[linear-gradient(180deg,#2f86ff,#1560da)] px-3 text-[15px] font-bold text-white! shadow-[0_6px_18px_rgba(22,104,232,0.45)] hover:brightness-110">
              <Phone className="h-4 w-4" aria-hidden="true" /><span className="hidden sm:inline">{PHONE_DISPLAY}</span>
            </a>
          </div>
        </div>
        <div className="h-[3px] bg-gradient-to-r from-[#1F6FEB] via-[#9CCBFF] to-[#1F6FEB]" aria-hidden="true" />
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 sm:px-6 sm:py-8">{children}</main>

      <footer className="bg-[#05070A] text-white pb-[env(safe-area-inset-bottom)]">
        <div className="h-[3px] bg-gradient-to-r from-[#1F6FEB] via-[#9CCBFF] to-[#1F6FEB]" aria-hidden="true" />
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-4 py-5 sm:px-6">
          <PlatformLogo decorative className="h-14 w-16 shrink-0" />
          <div className="min-w-0 text-sm">
            <p className="font-bold">{BUSINESS.legalName}</p>
            <a href={PHONE_TEL} className="block font-semibold text-white!">{PHONE_DISPLAY}</a>
            <a href={`mailto:${BUSINESS.email}`} style={{ color: "#9CCBFF" }} className="font-semibold underline-offset-2 hover:underline">{BUSINESS.email}</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

export function Card({ children, className = "", title, action }: { children: ReactNode; className?: string; title?: string; action?: ReactNode }) {
  return (
    <section className={`cp-surface relative min-w-0 overflow-hidden rounded-2xl border p-4 pt-5 shadow-[0_2px_10px_rgba(11,35,70,0.07)] sm:p-5 sm:pt-6 ${className}`}>
      <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#1F6FEB] via-[#9CCBFF] to-[#1F6FEB]" aria-hidden="true" />
      {title ? (
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="cb-display flex items-center gap-1.5 text-[17px] tracking-[0.06em] text-[#0B1220]">
            <Snowflake className="h-4 w-4 text-[#1F6FEB]" aria-hidden="true" />{title}
          </h2>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export const money = (value: number) => value.toLocaleString("en-US", { style: "currency", currency: "USD" });
export const shortDate = (value: string | null | undefined) =>
  value ? new Date(value).toLocaleDateString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric", year: "numeric" }) : "";
