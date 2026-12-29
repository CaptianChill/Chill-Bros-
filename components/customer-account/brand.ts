import { Barlow_Condensed } from "next/font/google";

/** Contact details and display type shared by the customer-facing screens. */
export const PHONE_DISPLAY = "(210) 816-1372";
export const PHONE_TEL = "tel:+12108161372";
export const PHONE_SMS = "sms:+12108161372";

export const displayFont = Barlow_Condensed({ subsets: ["latin"], weight: ["700", "800"], variable: "--font-barlow-condensed", display: "swap" });

// The platform theme styles h1–h4 outside Tailwind's layers, so these need "!".
export const DISPLAY = "font-[family-name:var(--font-barlow-condensed)]! font-extrabold! uppercase! tracking-normal!";
