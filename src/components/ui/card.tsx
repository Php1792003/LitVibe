import * as React from "react";
import Link from "next/link";
import { cn, initials } from "@/lib/utils";
import { Inbox } from "lucide-react";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("card", className)} {...props} />;
}

export function CardHeader({ title, description, action, className }: { title: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line px-4 py-3.5 sm:px-5 sm:py-4", className)}>
      <div className="min-w-0 flex-1">
        <h3 className="text-base font-semibold text-navy sm:text-lg">{title}</h3>
        {description && <p className="mt-0.5 text-[12.5px] text-muted sm:text-[13px]">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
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
    <div className={cn("mb-6 flex flex-col gap-4 sm:mb-8 md:flex-row md:items-end md:justify-between animate-fade-up", className)}>
      <div className="min-w-0 max-w-2xl">
        {eyebrow && <p className="eyebrow mb-1.5 sm:mb-2">{eyebrow}</p>}
        <h1 className="text-2xl font-semibold leading-tight text-navy sm:text-3xl md:text-[40px]">{title}</h1>
        {description && <p className="mt-2 text-sm leading-relaxed text-muted sm:text-[15px]">{description}</p>}
      </div>
      {actions && (
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center [&>a]:w-full sm:[&>a]:w-auto [&>button]:w-full sm:[&>button]:w-auto [&>form]:w-full sm:[&>form]:w-auto [&>form>button]:w-full sm:[&>form>button]:w-auto">
          {actions}
        </div>
      )}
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
    <Card className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium leading-snug text-muted sm:text-[13px]">{label}</p>
        <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg sm:size-9", toneCls)}>
          <Icon className="size-4 sm:size-[18px]" />
        </span>
      </div>
      <p className="mt-2 font-display text-2xl font-semibold text-navy sm:text-3xl">{value}</p>
      {hint && <p className="mt-1 text-[11.5px] text-muted sm:text-xs">{hint}</p>}
    </Card>
  );
}

/** Link-based segmented tabs (keeps state in URL) */
export function LinkTabs({ tabs, active, className }: { tabs: { href: string; label: string; count?: number; key: string }[]; active: string; className?: string }) {
  return (
    <div className={cn("scrollbar-thin -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1.5", className)}>
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          className={cn(
            "inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition",
            active === t.key ? "border-navy bg-navy text-white shadow-xs" : "border-line bg-white text-navy-700 hover:border-navy-200",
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
