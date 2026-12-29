import type { ReactNode } from "react";

type SectionCardProps = {
  eyebrow?: string;
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
  id?: string;
};

export function SectionCard({ title, children, className = "", id }: SectionCardProps) {
  return (
    <section id={id} className={`panel neon-frame sign-surface p-4 sm:p-5 ${className}`}>
      <h2 className="ds-title mb-3">{title}</h2>
      <div className="txt">{children}</div>
    </section>
  );
}
