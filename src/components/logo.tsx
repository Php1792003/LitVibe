"use client";

import { useId } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * LitVibe brand emblem: Open Book + Rising Fountain-Pen Nib + Creative Spark
 * Designed on a crisp 64x64 optical grid with unique gradient IDs per instance.
 */
export function LogoMark({ className, light = false }: { className?: string; light?: boolean }) {
  const uid = useId().replace(/:/g, "");
  const bgId = `lv-bg-${uid}`;
  const goldId = `lv-gold-${uid}`;
  const pageLId = `lv-pl-${uid}`;
  const pageRId = `lv-pr-${uid}`;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={cn("size-10 shrink-0", className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          {light ? (
            <>
              <stop offset="0%" stopColor="#264775" />
              <stop offset="55%" stopColor="#1B3559" />
              <stop offset="100%" stopColor="#12243E" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#1E3A62" />
              <stop offset="55%" stopColor="#172D4C" />
              <stop offset="100%" stopColor="#0E1D33" />
            </>
          )}
        </linearGradient>
        <linearGradient id={goldId} x1="32" y1="10" x2="32" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FCE0B3" />
          <stop offset="50%" stopColor="#F2A65A" />
          <stop offset="100%" stopColor="#D68334" />
        </linearGradient>
        <linearGradient id={pageLId} x1="13" y1="26" x2="31" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFDF9" />
          <stop offset="100%" stopColor="#EAE1D0" />
        </linearGradient>
        <linearGradient id={pageRId} x1="51" y1="26" x2="33" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFDF9" />
          <stop offset="100%" stopColor="#E5DAC6" />
        </linearGradient>
      </defs>

      {/* Editorial squircle badge */}
      <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${bgId})`} />
      <rect
        x="3.25"
        y="3.25"
        width="57.5"
        height="57.5"
        rx="14.75"
        stroke="#F2A65A"
        strokeOpacity={light ? "0.45" : "0.28"}
        strokeWidth="1"
      />

      {/* Warm glow behind nib */}
      <circle cx="32" cy="24" r="14" fill="#F2A65A" fillOpacity="0.11" />

      {/* Open book cover rim */}
      <path
        d="M32 50.5C24.2 46.8 16.8 45.8 11.2 47.2V44.2C16.8 42.8 24.2 43.8 32 47.5C39.8 43.8 47.2 42.8 52.8 44.2V47.2C47.2 45.8 39.8 46.8 32 50.5Z"
        fill="#F2A65A"
        fillOpacity="0.78"
      />

      {/* Open book ivory pages */}
      <path d="M31 46.5C24.6 43 18.2 42 13 43.4V27.2C18.6 26.2 25 28.4 31 33.4V46.5Z" fill={`url(#${pageLId})`} />
      <path d="M33 46.5C39.4 43 45.8 42 51 43.4V27.2C45.4 26.2 39 28.4 33 33.4V46.5Z" fill={`url(#${pageRId})`} />

      {/* Subtle page rules */}
      <path
        d="M16.8 32.2C20.6 32.1 24.4 33.3 27.6 35.5M16.8 36.8C20.6 36.7 24.4 37.8 27.6 39.8"
        stroke="#172D4C"
        strokeOpacity="0.22"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
      <path
        d="M47.2 32.2C43.4 32.1 39.6 33.3 36.4 35.5M47.2 36.8C43.4 36.7 39.6 37.8 36.4 39.8"
        stroke="#172D4C"
        strokeOpacity="0.22"
        strokeWidth="1.35"
        strokeLinecap="round"
      />

      {/* Sculpted golden fountain-pen nib */}
      <path
        d="M32 9.5C35.8 16.8 39.6 22.2 38.7 27.4C38.2 30.3 35.5 33.1 33.8 36H30.2C28.5 33.1 25.8 30.3 25.3 27.4C24.4 22.2 28.2 16.8 32 9.5Z"
        fill={`url(#${goldId})`}
      />
      <rect x="29.6" y="37.2" width="4.8" height="2.2" rx="1.1" fill="#F2A65A" />

      {/* Ink slit & breather hole */}
      <path d="M32 10.6V23.4" stroke="#172D4C" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="32" cy="25.4" r="2.15" fill="#172D4C" />

      {/* Creative Vibe 4-point spark & balancing dot */}
      <path d="M48.5 10.5Q49 15 53.5 15.5Q49 16 48.5 20.5Q48 16 43.5 15.5Q48 15 48.5 10.5Z" fill="#FCE0B3" />
      <circle cx="17" cy="17.5" r="1.65" fill="#F2A65A" fillOpacity="0.82" />
    </svg>
  );
}

const markSizes = { sm: "size-9", md: "size-10", lg: "size-12" };
const wordSizes = { sm: "text-[20px]", md: "text-[23px]", lg: "text-[28px]" };

export function Logo({
  className,
  light = false,
  href = "/dashboard",
  size = "md",
  showTagline = false,
  compactMobile = false,
}: {
  className?: string;
  light?: boolean;
  href?: string;
  size?: "sm" | "md" | "lg";
  showTagline?: boolean;
  compactMobile?: boolean;
}) {
  return (
    <Link href={href} className={cn("group inline-flex shrink-0 items-center select-none", compactMobile ? "gap-2 sm:gap-3" : "gap-3", className)}>
      <LogoMark
        light={light}
        className={cn(
          compactMobile ? "size-8 sm:size-10" : markSizes[size],
          "rounded-2xl shadow-sm transition-transform duration-300 ease-out group-hover:-translate-y-0.5 group-hover:scale-[1.03]",
        )}
      />
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "font-display font-semibold tracking-[-0.025em]",
            compactMobile ? "text-[19px] sm:text-[23px]" : wordSizes[size],
            light ? "text-white" : "text-navy",
          )}
        >
          Lit
          <span
            className={cn(
              "bg-gradient-to-r bg-clip-text italic text-transparent",
              light ? "from-[#FCE0B3] via-[#F2A65A] to-[#F2A65A]" : "from-[#E5923D] via-[#D9873A] to-[#B86D27]",
            )}
          >
            Vibe
          </span>
        </span>
        {showTagline && (
          <span
            className={cn(
              "mt-1 text-[9.5px] font-semibold uppercase tracking-[0.22em]",
              compactMobile && "hidden sm:block",
              light ? "text-white/55" : "text-muted",
            )}
          >
            Văn học số · Lớp 8
          </span>
        )}
      </span>
    </Link>
  );
}
