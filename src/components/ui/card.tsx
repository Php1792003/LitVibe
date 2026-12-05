import * as React from "react";
import Link from "next/link";
import { cn, initials } from "@/lib/utils";
import { Inbox } from "lucide-react";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("card", className)} {...props} />;
}

export function CardHeader({ title, description, action, className }: { title: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-start justify-between gap-4 border-b border-line px-5 py-4", className)}>
      <div className="min-w-0">
        <h3 className="text-lg font-semibold text-navy">{title}</h3>
        {description && <p className="mt-0.5 text-[13px] text-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between animate-fade-up", className)}>
      <div className="max-w-2xl">
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="text-3xl font-semibold leading-tight text-navy md:text-[40px]">{title}</h1>
        {description && <p className="mt-2 text-[15px] leading-relaxed text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Avatar({ name, src, color = "#172D4C", size = 40, className }: { name: string; src?: string | null; color?: string; size?: number; className?: string }) {
  return (
    <span
      className={cn("relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold text-white ring-2 ring-white", className)}
      style={{ width: size, height: size, backgroundColor: color, fontSize: size * 0.38 }}
      aria-label={name}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={name} className="size-full object-cover" />
      ) : (
        initials(name)
      )}
    </span>
  );
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center rounded-[var(--radius-card)] border border-dashed border-cream-300 bg-paper px-6 py-14 text-center", className)}>
      <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-orange-50 text-orange-700">
        <Icon className="size-6" />
      </div>
      <h3 className="text-lg font-semibold text-navy">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-cream-300/60", className)} />;
}

export function ProgressBar({ value, className, tone = "orange" }: { value: number; className?: string; tone?: "orange" | "navy" | "teal" }) {
  const color = tone === "navy" ? "bg-navy" : tone === "teal" ? "bg-teal" : "bg-orange";
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-cream-200", className)} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn("h-full rounded-full transition-all duration-700", color)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function StatCard({ label, value, icon: Icon, hint, tone = "navy" }: { label: string; value: React.ReactNode; icon: React.ComponentType<{ className?: string }>; hint?: string; tone?: "navy" | "orange" | "teal" | "plum" }) {
  const toneCls = { navy: "bg-navy-50 text-navy", orange: "bg-orange-50 text-orange-700", teal: "bg-teal/10 text-teal", plum: "bg-plum/10 text-plum" }[tone];
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between">
        <p className="text-[13px] font-medium text-muted">{label}</p>
        <span className={cn("flex size-9 items-center justify-center rounded-lg", toneCls)}>
          <Icon className="size-[18px]" />
        </span>
      </div>
      <p className="mt-2 font-display text-3xl font-semibold text-navy">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </Card>
  );
}

/** Link-based segmented tabs (keeps state in URL) */
export function LinkTabs({ tabs, active, className }: { tabs: { href: string; label: string; count?: number; key: string }[]; active: string; className?: string }) {
  return (
    <div className={cn("scrollbar-thin -mx-1 flex gap-1 overflow-x-auto px-1 pb-1", className)}>
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          className={cn(
            "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition",
            active === t.key ? "border-navy bg-navy text-white" : "border-line bg-white text-navy-700 hover:border-navy-200",
          )}
        >
          {t.label}
          {t.count !== undefined && (
            <span className={cn("rounded-full px-1.5 text-[11px]", active === t.key ? "bg-white/20" : "bg-cream-200")}>{t.count}</span>
          )}
        </Link>
      ))}
    </div>
  );
}
