"use client";

import * as React from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { BookOpen } from "lucide-react";

const NAV_START_EVENT = "litvibe:nav-start";
const FALLBACK_ACTIVE_EVENT = "litvibe:fallback-active";

/** Call before programmatic `router.push(href)` to show the centered loading indicator immediately */
export function startNavigationLoading(targetHref?: string) {
  if (typeof window === "undefined") return;
  if (targetHref) {
    try {
      const dest = new URL(targetHref, window.location.href);
      if (dest.pathname === window.location.pathname && dest.search === window.location.search) {
        return;
      }
    } catch {
      /* proceed */
    }
  }
  window.dispatchEvent(new Event(NAV_START_EVENT));
}

/** Shared centered LitVibe editorial loading card */
export function CenterLoadingCard({
  label = "Đang tải dữ liệu...",
  sublabel = "Vui lòng chờ trong giây lát",
}: {
  label?: string;
  sublabel?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className="flex flex-col items-center gap-3.5 rounded-2xl border border-line/90 bg-white/95 px-7 py-6 shadow-[0_18px_48px_rgba(23,45,76,0.14)] backdrop-blur-md animate-fade-in"
    >
      <div className="relative flex size-14 items-center justify-center">
        {/* Soft ambient ring */}
        <span className="absolute inset-0 rounded-full border-[3px] border-navy/10" />
        {/* Primary dual-tone spinning arc */}
        <span className="absolute inset-0 animate-spin rounded-full border-[3px] border-transparent border-r-orange border-t-navy" />
        {/* Center LitVibe book emblem */}
        <span className="flex size-9 items-center justify-center rounded-full bg-navy/[0.06] text-navy">
          <BookOpen className="size-4 text-orange-600" />
        </span>
      </div>

      <div className="text-center">
        <p className="font-sans text-sm font-semibold tracking-tight text-navy">{label}</p>
        <p className="mt-0.5 text-xs text-muted">{sublabel}</p>
      </div>
    </div>
  );
}

/** Used inside Next.js `loading.tsx` files so Suspense route transitions match the exact centered style */
export function RouteLoadingFallback({
  label = "Đang tải dữ liệu...",
  sublabel = "Hệ thống đang chuẩn bị nội dung cho bạn",
}: {
  label?: string;
  sublabel?: string;
}) {
  React.useEffect(() => {
    window.dispatchEvent(new CustomEvent(FALLBACK_ACTIVE_EVENT, { detail: true }));
    return () => {
      window.dispatchEvent(new CustomEvent(FALLBACK_ACTIVE_EVENT, { detail: false }));
    };
  }, []);

  return (
    <div className="flex min-h-[62vh] w-full items-center justify-center p-4">
      <CenterLoadingCard label={label} sublabel={sublabel} />
    </div>
  );
}

function NavigationLoaderInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchKey = searchParams?.toString() ?? "";
  const routeKey = `${pathname}?${searchKey}`;

  const [visible, setVisible] = React.useState(false);
  const [fallbackActive, setFallbackActive] = React.useState(false);

  const delayTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const safetyTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = React.useCallback(() => {
    if (delayTimerRef.current) {
      clearTimeout(delayTimerRef.current);
      delayTimerRef.current = null;
    }
    if (safetyTimerRef.current) {
      clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }, []);

  const stopLoading = React.useCallback(() => {
    clearTimers();
    setVisible(false);
  }, [clearTimers]);

  const triggerLoading = React.useCallback(() => {
    clearTimers();
    // 80ms anti-flicker grace period so cached instant hits don't flash, while DB queries show immediately
    delayTimerRef.current = setTimeout(() => {
      setVisible(true);
    }, 80);
    // Failsafe timeout so overlay can never get stuck if navigation is aborted
    safetyTimerRef.current = setTimeout(() => {
      setVisible(false);
    }, 12000);
  }, [clearTimers]);

  // Dismiss overlay the instant Next.js finishes rendering the target route / query
  React.useEffect(() => {
    stopLoading();
  }, [routeKey, stopLoading]);

  React.useEffect(() => {
    const onNavStart = () => triggerLoading();
    const onFallback = (e: Event) => {
      const active = Boolean((e as CustomEvent<boolean>).detail);
      setFallbackActive(active);
      if (active) stopLoading();
    };

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const rawHref = anchor.getAttribute("href");
      if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("mailto:") || rawHref.startsWith("tel:") || rawHref.startsWith("javascript:")) {
        return;
      }

      let dest: URL;
      try {
        dest = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }
      if (dest.origin !== window.location.origin) return;
      // Ignore direct file download/view API endpoints
      if (dest.pathname.startsWith("/api/")) return;
      // Ignore clicking the exact same page + query (or hash-only jump on same page)
      if (dest.pathname === window.location.pathname && dest.search === window.location.search) {
        return;
      }

      triggerLoading();
    };

    const onSubmit = (e: SubmitEvent) => {
      if (e.defaultPrevented) return;
      const form = e.target as HTMLFormElement | null;
      if (!form) return;
      const method = (form.getAttribute("method") || form.method || "get").toLowerCase();
      // Only trigger route-navigation overlay on GET filter/search forms (POST Server Actions have their own SubmitButton spinner)
      if (method === "get" && !form.hasAttribute("data-no-nav-loader")) {
        triggerLoading();
      }
    };

    window.addEventListener(NAV_START_EVENT, onNavStart);
    window.addEventListener(FALLBACK_ACTIVE_EVENT, onFallback);
    document.addEventListener("click", onClick);
    document.addEventListener("submit", onSubmit);

    return () => {
      clearTimers();
      window.removeEventListener(NAV_START_EVENT, onNavStart);
      window.removeEventListener(FALLBACK_ACTIVE_EVENT, onFallback);
      document.removeEventListener("click", onClick);
      document.removeEventListener("submit", onSubmit);
    };
  }, [clearTimers, stopLoading, triggerLoading]);

  if (!visible || fallbackActive) return null;

  return (
    <>
      {/* Sleek top indeterminate progress bar */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px] overflow-hidden bg-navy/10">
        <div className="animate-lv-indeterminate h-full w-1/2 rounded-r-full bg-gradient-to-r from-navy via-orange to-navy" />
      </div>

      {/* Centered frosted overlay with LitVibe spinner card */}
      <div className="fixed inset-0 z-[95] flex items-center justify-center bg-cream/60 p-4 backdrop-blur-[2.5px] transition-opacity">
        <CenterLoadingCard />
      </div>
    </>
  );
}

export function NavigationLoader() {
  return (
    <React.Suspense fallback={null}>
      <NavigationLoaderInner />
    </React.Suspense>
  );
}
