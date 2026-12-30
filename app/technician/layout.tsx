import type { Metadata } from "next";
export const metadata: Metadata = { title: "Chill Pros Tech", manifest: "/technician/manifest.webmanifest", icons: { icon: "/brand/logo-tech-app-192.png", apple: "/brand/logo-tech-app-180.png" }, appleWebApp: { capable: true, title: "CP Tech", statusBarStyle: "black" } };
export default function Layout({ children }: { children: React.ReactNode }) { return children; }
