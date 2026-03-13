import { ReactNode } from "react";

type Props = {
  title: string;
  description: string;
  children: ReactNode;
};

export function ModuleCard({ title, description, children }: Props) {
  return (
    <section className="rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-5 md:p-7">
      <div className="mb-4">
        <h3 className="text-xl font-semibold tracking-tight">{title}</h3>
        <p className="mt-1 text-sm text-[var(--muted)]">{description}</p>
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  );
}
