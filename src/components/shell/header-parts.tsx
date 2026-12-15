"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { Bell, CheckCheck, LogOut, MessageCircleMore, PenTool, Search, Settings, UserRound, Volume2, VolumeX } from "lucide-react";
import { Avatar } from "@/components/ui/card";
import { startNavigationLoading } from "@/components/ui/navigation-loader";
import { cn, timeAgo } from "@/lib/utils";
import { ROLE_LABELS, type RoleKey } from "@/lib/constants";
import {
  SOUND_SETTINGS_EVENT,
  initChatSoundUnlock,
  isChatSoundMuted,
  playChatNotificationChime,
  setChatSoundMuted,
} from "@/lib/chat-sound";
import { logoutAction } from "@/actions/auth";
import { markAllNotificationsRead, markNotificationRead } from "@/actions/notifications";

function useClickOutside(ref: React.RefObject<HTMLElement | null>, onOut: () => void) {
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && onOut();
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [ref, onOut]);
}

export function HeaderSearch() {
  const router = useRouter();
  return (
    <form
      role="search"
      className="relative min-w-0 flex-1 max-w-md"
      onSubmit={(e) => {
        e.preventDefault();
        const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
        const dest = q ? `/discover?q=${encodeURIComponent(q)}` : "/discover";
        startNavigationLoading(dest);
        router.push(dest);
      }}
    >
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
      <input
        name="q"
        placeholder="Tìm tác phẩm, tác giả, chủ đề…"
        className="h-9 w-full rounded-full border border-line bg-cream/70 pl-9 pr-3 text-[13px] placeholder:text-muted/80 focus:border-navy-200 focus:bg-white focus:outline-none focus:ring-4 focus:ring-navy-50 sm:h-10 sm:pr-4 sm:text-sm"
        aria-label="Tìm kiếm"
      />
    </form>
  );
}

type Noti = {
  id: string;
  type?: string;
  title: string;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
};

function extractChatClassId(link: string | null): string | null {
  if (!link || !link.startsWith("/chat?classId=")) return null;
  return link.slice("/chat?classId=".length).split("&")[0] || null;
}

export function NotificationBell({ items: initialItems, unread: initialUnread }: { items: Noti[]; unread: number }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Noti[]>(initialItems);
  const [unread, setUnread] = useState<number>(initialUnread);
  const [soundMuted, setSoundMuted] = useState(false);
  const [pending, start] = useTransition();
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const pathname = usePathname();
  useClickOutside(ref, () => setOpen(false));

  // Unlock browser audio on first gesture anywhere in LitVibe & keep sound state synced
  useEffect(() => {
    initChatSoundUnlock();
    const syncSound = () => setSoundMuted(isChatSoundMuted());
    syncSound();
    window.addEventListener(SOUND_SETTINGS_EVENT, syncSound);
    return () => window.removeEventListener(SOUND_SETTINGS_EVENT, syncSound);
  }, []);

  // Track last-seen timestamp per notification ID so we only alert on brand-new/bumped incoming alerts
  const seenStampsRef = useRef<Map<string, string>>(
    new Map(initialItems.map((n) => [n.id, n.createdAt])),
  );
  const pollVersionRef = useRef<string>("");

  useEffect(() => {
    setItems(initialItems);
    setUnread(initialUnread);
    for (const n of initialItems) {
      if (!seenStampsRef.current.has(n.id)) {
        seenStampsRef.current.set(n.id, n.createdAt);
      }
    }
  }, [initialItems, initialUnread]);

  const pollNotifications = useCallback(
    async (signal?: AbortSignal, forceFull = false) => {
      try {
        const vParam = !forceFull && pollVersionRef.current ? `?v=${encodeURIComponent(pollVersionRef.current)}` : "";
        const res = await fetch(`/api/notifications${vParam}`, { cache: "no-store", signal });
        if (!res.ok) return;
        const json = await res.json();
        if (!json.ok) return;

        if (typeof json.version === "string") {
          pollVersionRef.current = json.version;
        }

        if (json.unchanged) {
          return;
        }

        const nextItems: Noti[] = json.items ?? [];
        const activeChatClassId =
          pathname === "/chat" ? document.documentElement.dataset.activeChatClassId ?? null : null;

        // Detect newly arrived or freshly bumped unread notifications
        const freshAlerts: Noti[] = [];
        for (const n of nextItems) {
          const prevStamp = seenStampsRef.current.get(n.id);
          seenStampsRef.current.set(n.id, n.createdAt);
          if (!n.isRead && (!prevStamp || n.createdAt > prevStamp)) {
            const notiClassId = extractChatClassId(n.link);
            // Suppress duplicate banner if user is already staring directly at that exact chat room
            if (n.type === "CLASS_CHAT" && activeChatClassId && notiClassId === activeChatClassId) {
              continue;
            }
            freshAlerts.push(n);
          }
        }

        if (freshAlerts.length > 0) {
          const latest = freshAlerts[0];
          playChatNotificationChime();
          toast(latest.title, {
            description: latest.message,
            duration: 6000,
            action: latest.link
              ? {
                  label: latest.type === "CLASS_CHAT" ? "Mở chat" : "Xem ngay",
                  onClick: () => {
                    void markNotificationRead(latest.id);
                    startNavigationLoading(latest.link!);
                    router.push(latest.link!);
                  },
                }
              : undefined,
          });
        }

        setItems(nextItems);
        setUnread(Number(json.unread ?? 0));
        window.dispatchEvent(
          new CustomEvent("litvibe:unread-chat", {
            detail: {
              count: Number(json.unreadChat ?? 0),
              byClass: json.unreadChatByClass ?? {},
            },
          }),
        );
      } catch {
        /* ignore transient network/abort errors */
      }
    },
    [pathname, router],
  );

  useEffect(() => {
    const ac = new AbortController();
    let timer: ReturnType<typeof setTimeout> | null = null;
    let active = true;

    const getDelay = () => {
      if (document.hidden) return 15000;
      return pathname === "/chat" ? 12000 : 8000;
    };

    const schedule = () => {
      if (!active) return;
      timer = setTimeout(async () => {
        await pollNotifications(ac.signal);
        schedule();
      }, getDelay());
    };
    schedule();

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void pollNotifications(ac.signal);
      }
    };
    const onManualSync = () => {
      void pollNotifications(ac.signal, true);
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("litvibe:notifications-sync", onManualSync);
    return () => {
      active = false;
      ac.abort();
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("litvibe:notifications-sync", onManualSync);
    };
  }, [pathname, pollNotifications]);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="relative rounded-full p-2.5 text-navy transition hover:bg-navy-50"
        aria-label={`Thông báo (${unread} chưa đọc)`}
      >
        <Bell className="size-5" />
        {unread > 0 && (
          <span className="absolute right-1 top-1 flex min-w-[18px] items-center justify-center rounded-full bg-orange px-1 text-[10px] font-bold text-navy ring-2 ring-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="fixed inset-x-3 top-[68px] z-50 overflow-hidden rounded-xl border border-line bg-white shadow-[var(--shadow-lift)] animate-fade-up sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-[390px]">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <div className="flex items-center gap-2">
              <p className="font-display text-lg font-semibold text-navy">Thông báo</p>
              {unread > 0 && (
                <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[11px] font-bold text-orange-700">
                  {unread} mới
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = !soundMuted;
                  setSoundMuted(next);
                  setChatSoundMuted(next);
                  if (!next) playChatNotificationChime({ forcePreview: true });
                }}
                title={soundMuted ? "Bật âm thanh thông báo" : "Tắt âm thanh thông báo"}
                aria-label={soundMuted ? "Bật âm thanh thông báo" : "Tắt âm thanh thông báo"}
                className={cn(
                  "inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition",
                  soundMuted
                    ? "border-line bg-paper text-muted hover:text-navy"
                    : "border-navy-100 bg-navy-50/70 text-navy hover:bg-navy-50",
                )}
              >
                {soundMuted ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
                <span>{soundMuted ? "Tắt âm" : "Âm báo"}</span>
              </button>
              {unread > 0 && (
                <button
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      await markAllNotificationsRead();
                      setItems((prev) => prev.map((x) => ({ ...x, isRead: true })));
                      setUnread(0);
                      window.dispatchEvent(new CustomEvent("litvibe:unread-chat", { detail: { count: 0, byClass: {} } }));
                      router.refresh();
                    })
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-navy-500 hover:text-navy"
                >
                  <CheckCheck className="size-3.5" /> Đã đọc hết
                </button>
              )}
            </div>
          </div>
          <ul className="scrollbar-thin max-h-[380px] divide-y divide-line/50 overflow-y-auto">
            {items.length === 0 && (
              <li className="px-4 py-10 text-center text-sm text-muted">Bạn chưa có thông báo nào.</li>
            )}
            {items.map((n) => {
              const isChatNoti = n.type === "CLASS_CHAT";
              return (
                <li key={n.id}>
                  <button
                    className={cn(
                      "flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-cream",
                      !n.isRead && "bg-orange-50/55",
                    )}
                    onClick={() =>
                      start(async () => {
                        await markNotificationRead(n.id);
                        setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
                        setUnread((c) => Math.max(0, n.isRead ? c : c - 1));
                        setOpen(false);
                        window.dispatchEvent(new Event("litvibe:notifications-sync"));
                        if (n.link) {
                          startNavigationLoading(n.link);
                          router.push(n.link);
                        } else {
                          router.refresh();
                        }
                      })
                    }
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full",
                        isChatNoti
                          ? !n.isRead
                            ? "bg-navy text-orange"
                            : "bg-navy-50 text-navy-500"
                          : !n.isRead
                            ? "bg-orange-100 text-orange-700"
                            : "bg-cream-200 text-muted",
                      )}
                    >
                      {isChatNoti ? <MessageCircleMore className="size-4" /> : <Bell className="size-4" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-[13.5px] font-semibold text-navy">{n.title}</span>
                        {!n.isRead && <span className="size-2 shrink-0 rounded-full bg-orange" />}
                      </span>
                      <span
                        className={cn(
                          "mt-0.5 line-clamp-2 block text-[12.5px] leading-snug text-muted",
                          n.message.includes("Tin nhắn đã được thu hồi") && "italic text-muted/85",
                        )}
                      >
                        {n.message}
                      </span>
                      <span className="mt-1 block text-[11px] text-muted/80">{timeAgo(n.createdAt)}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <Link
            href="/notifications"
            onClick={() => setOpen(false)}
            className="block border-t border-line px-4 py-2.5 text-center text-[13px] font-medium text-navy hover:bg-cream"
          >
            Xem tất cả thông báo
          </Link>
        </div>
      )}
    </div>
  );
}

export function UserMenu({ user }: { user: { displayName: string; username: string; role: RoleKey; avatarUrl: string | null; avatarColor: string; className: string | null } }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useClickOutside(ref, () => setOpen(false));
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen(!open)} className="flex items-center gap-2.5 rounded-full p-1 pr-1 hover:bg-navy-50 sm:pr-3" aria-label="Tài khoản">
        <Avatar name={user.displayName} src={user.avatarUrl} color={user.avatarColor} size={36} />
        <span className="hidden text-left sm:block">
          <span className="block max-w-[140px] truncate text-[13px] font-semibold leading-tight text-navy">{user.displayName}</span>
          <span className="block text-[11px] leading-tight text-muted">
            {ROLE_LABELS[user.role]}
            {user.className ? ` · ${user.className}` : ""}
          </span>
        </span>
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-56 overflow-hidden rounded-xl border border-line bg-white py-1.5 shadow-[var(--shadow-lift)] animate-fade-up">
          {[
            { href: `/authors/${user.username}`, label: "Hồ sơ tác giả", icon: UserRound },
            { href: "/studio", label: "Tác phẩm của tôi", icon: PenTool },
            { href: "/profile", label: "Cài đặt tài khoản", icon: Settings },
          ].map((i) => (
            <Link key={i.href} href={i.href} onClick={() => setOpen(false)} className="flex items-center gap-2.5 px-4 py-2 text-sm text-ink hover:bg-cream">
              <i.icon className="size-4 text-muted" /> {i.label}
            </Link>
          ))}
          <form action={logoutAction} className="mt-1 border-t border-line pt-1">
            <button className="flex w-full items-center gap-2.5 px-4 py-2 text-sm text-rose hover:bg-rose/5">
              <LogOut className="size-4" /> Đăng xuất
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
