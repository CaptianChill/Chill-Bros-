import type { ReactNode } from "react";

type StatusPillProps = {
  children: ReactNode;
  tone?: "cyan" | "emerald" | "amber" | "rose";
};

const toneMap = {
  cyan: "ds-badge-blue",
  emerald: "ds-badge-green",
  amber: "ds-badge-amber",
  rose: "ds-badge-red",
};

export function StatusPill({ children, tone = "cyan" }: StatusPillProps) {
  return <span className={`ds-badge capitalize ${toneMap[tone]}`}>{children}</span>;
}
