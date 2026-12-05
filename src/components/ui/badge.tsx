import * as React from "react";
import { cn } from "@/lib/utils";
import { SUBMISSION_STATUS_LABELS, type SubmissionStatus } from "@/lib/constants";

type Tone = "navy" | "orange" | "neutral" | "green" | "red" | "purple" | "blue" | "outline";
const tones: Record<Tone, string> = {
  navy: "bg-navy text-white",
  orange: "bg-orange-100 text-orange-700",
  neutral: "bg-cream-200 text-navy-700",
  green: "bg-teal/12 text-teal",
  red: "bg-rose/12 text-rose",
  purple: "bg-plum/12 text-plum",
  blue: "bg-navy-50 text-navy-500",
  outline: "border border-line text-navy-700 bg-white",
};

export function Badge({ tone = "neutral", className, ...props }: React.HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return (
    <span
      className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold [&_svg]:size-3", tones[tone], className)}
      {...props}
    />
  );
}

const statusTone: Record<SubmissionStatus, Tone> = {
  DRAFT: "neutral",
  PENDING: "orange",
  APPROVED: "green",
  REVISION: "purple",
  REJECTED: "red",
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const s = status as SubmissionStatus;
  return (
    <Badge tone={statusTone[s] ?? "neutral"} className={className}>
      <span className="size-1.5 rounded-full bg-current" />
      {SUBMISSION_STATUS_LABELS[s] ?? status}
    </Badge>
  );
}
