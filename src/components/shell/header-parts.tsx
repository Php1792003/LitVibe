"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, LogOut, PenTool, Search, Settings, UserRound } from "lucide-react";
import { Avatar } from "@/components/ui/card";
import { cn, timeAgo } from "@/lib/utils";
import { ROLE_LABELS, type RoleKey } from "@/lib/constants";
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
      className="relative w-full max-w-md"
      onSubmit={(e) => {
        e.preventDefault();
        const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
        router.push(q ? `/discover?q=${encodeURIComponent(q)}` : "/discover");
      }}
    >
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
      <input
        name="q"
        placeholder="Tìm tác phẩm, tác giả, chủ đề, từ khóa…"
        className="h-10 w-full rounded-full border border-line bg-cream/70 pl-9 pr-4 text-sm placeholder:text-muted/80 focus:border-navy-200 focus:bg-white focus:outline-none focus:ring-4 focus:ring-navy-50"
        aria-label="Tìm kiếm"
      />
    </form>
  );
}

type Noti = { id: string; title: string; message: string; link: string | null; isRead: boolean; createdAt: string };

export function NotificationBell({ items, unread }: { items: Noti[]; unread: number }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();
  useClickOutside(ref, () => setOpen(false));

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen(!open)} className="relative rounded-full p-2.5 text-navy hover:bg-navy-50" aria-label={`Thông báo (${unread} chưa đọc)`}>
        <Bell className="size-5" />
        {unread > 0 && (
          <span className="absolute right-1 top-1 flex min-w-[18px] items-center justify-center rounded-full bg-orange px-1 text-[10px] font-bold text-navy ring-2 ring-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-[min(92vw,380px)] overflow-hidden rounded-xl border border-line bg-white shadow-[var(--shadow-lift)] animate-fade-up">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="font-display text-lg font-semibold text-navy">Thông báo</p>
            {unread > 0 && (
              <button
                disabled={pending}
                onClick={() => start(async () => { await markAllNotificationsRead(); router.refresh(); })}
                className="inline-flex items-center gap-1 text-xs font-medium text-navy-500 hover:text-navy"
              >
                <CheckCheck className="size-3.5" /> Đánh dấu đã đọc
              </button>
            )}
          </div>
          <ul className="scrollbar-thin max-h-[360px] overflow-y-auto">
            {items.length === 0 && <li className="px-4 py-10 text-center text-sm text-muted">Bạn chưa có thông báo nào.</li>}
            {items.map((n) => (
              <li key={n.id}>
                <button
                  className={cn("flex w-full gap-3 px-4 py-3 text-left hover:bg-cream", !n.isRead && "bg-orange-50/50")}
                  onClick={() =>
                    start(async () => {
                      await markNotificationRead(n.id);
                      setOpen(false);
                      if (n.link) router.push(n.link);
                      else router.refresh();
                    })
                  }
                >
                  <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.isRead ? "bg-transparent" : "bg-orange")} />
                  <span className="min-w-0">
                    <span className="block text-[13.5px] font-semibold text-navy">{n.title}</span>
                    <span className="line-clamp-2 block text-[13px] text-muted">{n.message}</span>
                    <span className="mt-0.5 block text-[11px] text-muted/80">{timeAgo(n.createdAt)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Link href="/notifications" onClick={() => setOpen(false)} className="block border-t border-line px-4 py-2.5 text-center text-[13px] font-medium text-navy hover:bg-cream">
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
