"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BookMarked,
  BookOpen,
  ClipboardCheck,
  Compass,
  FileCog,
  FileSpreadsheet,
  Flag,
  GraduationCap,
  LayoutDashboard,
  Library,
  Menu,
  MessageCircleMore,
  MessagesSquare,
  NotebookPen,
  PenTool,
  ScrollText,
  Settings,
  Shapes,
  ShieldCheck,
  Trophy,
  UserRound,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { cn } from "@/lib/utils";
import type { RoleKey } from "@/lib/constants";

type NavItem = { href: string; label: string; icon: LucideIcon; badge?: number; exact?: boolean; num?: string };
type NavGroup = { title: string; items: NavItem[] };

function buildNav(
  role: RoleKey,
  counts: { unreadChat: number; pendingReviews: number; moderation: number; pendingPreps: number },
  username: string,
): NavGroup[] {
  const groups: NavGroup[] = [
    {
      title: "Không gian của tôi",
      items: [
        { href: "/dashboard", label: "Trang chủ", icon: LayoutDashboard, exact: true },
        { href: "/library", label: "Kho học liệu số", icon: Library, num: "01" },
        { href: "/discover", label: "Trạm khám phá", icon: Compass, num: "02" },
        { href: "/studio", label: "Xưởng sáng tác", icon: PenTool, num: "03" },
        { href: "/forum", label: "Diễn đàn đọc", icon: MessagesSquare, num: "04" },
        { href: "/prep", label: "Soạn bài đề cương", icon: FileSpreadsheet, num: "AI" },
        {
          href: "/chat",
          label: "Thảo luận lớp học",
          icon: MessageCircleMore,
          num: counts.unreadChat > 0 ? undefined : "Lớp",
          badge: counts.unreadChat,
        },
      ],
    },
    {
      title: "Cá nhân",
      items: [
        { href: `/authors/${username}`, label: "Hồ sơ tác giả", icon: UserRound },
        { href: "/discover/notebook", label: "Sổ tay ý tưởng", icon: NotebookPen },
        { href: "/library/saved", label: "Học liệu đã lưu", icon: BookMarked },
      ],
    },
  ];
  if (role === "TEACHER" || role === "ADMIN") {
    groups.push({
      title: "Giáo viên",
      items: [
        { href: "/teacher", label: "Bảng điều khiển", icon: GraduationCap, exact: true },
        { href: "/teacher/submissions", label: "Duyệt bài", icon: ClipboardCheck, badge: counts.pendingReviews },
        { href: "/teacher/prep", label: "Đề cương & Bài soạn", icon: FileSpreadsheet, badge: counts.pendingPreps },
        { href: "/teacher/moderation", label: "Kiểm duyệt", icon: Flag, badge: counts.moderation },
        { href: "/teacher/materials", label: "Quản lý học liệu", icon: BookOpen },
        { href: "/teacher/challenges", label: "Thử thách sáng tác", icon: Trophy },
        { href: "/teacher/students", label: "Học sinh & tiến độ", icon: Users },
      ],
    });
  }
  if (role === "ADMIN") {
    groups.push({
      title: "Quản trị",
      items: [
        { href: "/admin", label: "Tổng quan hệ thống", icon: ShieldCheck, exact: true },
        { href: "/admin/users", label: "Tài khoản", icon: Users },
        { href: "/admin/classes", label: "Lớp học", icon: Shapes },
        { href: "/admin/categories", label: "Danh mục học liệu", icon: FileCog },
        { href: "/admin/logs", label: "Nhật ký kiểm duyệt", icon: ScrollText },
        { href: "/admin/settings", label: "Cấu hình", icon: Settings },
      ],
    });
  }
  return groups;
}

export function Sidebar({
  role,
  username,
  counts,
}: {
  role: RoleKey;
  username: string;
  counts: { unreadChat: number; pendingReviews: number; moderation: number; pendingPreps: number };
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [liveUnreadChat, setLiveUnreadChat] = useState(counts.unreadChat);

  useEffect(() => {
    setLiveUnreadChat(counts.unreadChat);
  }, [counts.unreadChat]);

  useEffect(() => {
    const onUnreadChat = (e: Event) => {
      const detail = (e as CustomEvent<{ count?: number }>).detail;
      if (typeof detail?.count === "number") setLiveUnreadChat(detail.count);
    };
    window.addEventListener("litvibe:unread-chat", onUnreadChat);
    return () => window.removeEventListener("litvibe:unread-chat", onUnreadChat);
  }, []);

  const groups = buildNav(role, { ...counts, unreadChat: liveUnreadChat }, username);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const handler = () => setOpen((o) => !o);
    window.addEventListener("litvibe:toggle-nav", handler);
    return () => window.removeEventListener("litvibe:toggle-nav", handler);
  }, []);

  const isActive = (item: NavItem) => {
    if (item.exact) return pathname === item.href;
    if (item.href === "/discover") return pathname === "/discover" || (pathname.startsWith("/discover/") && !pathname.startsWith("/discover/notebook"));
    if (item.href === "/library") return pathname === "/library" || (pathname.startsWith("/library/") && !pathname.startsWith("/library/saved"));
    return pathname === item.href || pathname.startsWith(item.href + "/");
  };

  const content = (
    <div className="flex h-full flex-col">
      <div className="flex h-[72px] items-center justify-between border-b border-white/10 px-5">
        <Logo light showTagline />
        <button className="rounded-md p-1.5 text-white/70 hover:bg-white/10 lg:hidden" onClick={() => setOpen(false)} aria-label="Đóng menu">
          <X className="size-5" />
        </button>
      </div>
      <nav className="scrollbar-thin flex-1 space-y-6 overflow-y-auto px-3 pb-6 pt-3" aria-label="Điều hướng chính">
        {groups.map((g) => (
          <div key={g.title}>
            <p className="mb-2 px-3 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-white/40">{g.title}</p>
            <ul className="space-y-0.5">
              {g.items.map((item) => {
                const active = isActive(item);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-[14px] transition-colors",
                        active ? "bg-white/10 font-semibold text-white" : "text-white/70 hover:bg-white/5 hover:text-white",
                      )}
                    >
                      {active && <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r bg-orange" />}
                      <item.icon className={cn("size-[18px] shrink-0", active ? "text-orange" : "text-white/50 group-hover:text-white/80")} />
                      <span className="flex-1 truncate">{item.label}</span>
                      {item.num && <span className="font-display text-[11px] italic text-white/30">{item.num}</span>}
                      {!!item.badge && <span className="rounded-full bg-orange px-1.5 py-px text-[11px] font-bold text-navy">{item.badge}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="m-3 rounded-xl border border-white/10 bg-white/5 p-4">
        <p className="font-display text-[15px] italic leading-snug text-white/90">“Đọc để hiểu. Viết để lớn.”</p>
        <Link href="/guidelines" className="mt-2 inline-block text-xs font-medium text-orange hover:underline">
          Quy tắc cộng đồng →
        </Link>
      </div>
    </div>
  );

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[264px] bg-navy lg:block">{content}</aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-navy-900/60 animate-fade-in" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[280px] max-w-[85vw] bg-navy shadow-2xl animate-fade-up">{content}</aside>
        </div>
      )}
    </>
  );
}

export function MobileNavButton() {
  return (
    <button
      className="rounded-lg p-2 text-navy hover:bg-navy-50 lg:hidden"
      onClick={() => window.dispatchEvent(new Event("litvibe:toggle-nav"))}
      aria-label="Mở menu"
    >
      <Menu className="size-5" />
    </button>
  );
}
