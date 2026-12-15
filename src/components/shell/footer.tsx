"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowUpRight,
  Bell,
  BookOpen,
  Compass,
  FileSpreadsheet,
  GraduationCap,
  Library,
  MessageCircleMore,
  MessagesSquare,
  NotebookPen,
  PenTool,
  ScrollText,
  ShieldCheck,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "@/components/logo";

/** Routes rendered as full-height app workspaces (no page footer) */
export function isWorkspaceRoute(pathname: string | null) {
  return Boolean(pathname && (pathname === "/chat" || pathname.startsWith("/chat/")));
}

type FooterLink = { href: string; label: string; icon: LucideIcon; tag?: string };

const LEARNING_LINKS: FooterLink[] = [
  { href: "/library", label: "Kho học liệu số", icon: Library, tag: "01" },
  { href: "/discover", label: "Trạm khám phá", icon: Compass, tag: "02" },
  { href: "/studio", label: "Xưởng sáng tác", icon: PenTool, tag: "03" },
  { href: "/forum", label: "Diễn đàn đọc", icon: MessagesSquare, tag: "04" },
];

const CLASSROOM_LINKS: FooterLink[] = [
  { href: "/prep", label: "Soạn bài theo đề cương", icon: FileSpreadsheet, tag: "AI" },
  { href: "/chat", label: "Thảo luận lớp học", icon: MessageCircleMore },
  { href: "/discover/notebook", label: "Sổ tay ý tưởng", icon: NotebookPen },
  { href: "/library/saved", label: "Học liệu đã lưu", icon: BookOpen },
];

const SUPPORT_LINKS: FooterLink[] = [
  { href: "/guidelines", label: "Quy tắc cộng đồng", icon: ScrollText },
  { href: "/profile", label: "Tài khoản & quyền riêng tư", icon: UserRound },
  { href: "/notifications", label: "Trung tâm thông báo", icon: Bell },
];

function FooterColumn({ title, links }: { title: string; links: FooterLink[] }) {
  return (
    <div className="min-w-0">
      <p className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-navy/45">{title}</p>
      <ul className="mt-4 space-y-1">
        {links.map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              className="group -mx-2 flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13.5px] text-ink/80 transition hover:bg-cream/70 hover:text-navy"
            >
              <l.icon className="size-4 shrink-0 text-navy/35 transition group-hover:text-orange-600" />
              <span className="min-w-0 flex-1 truncate">{l.label}</span>
              {l.tag && (
                <span className="font-display text-[11px] italic text-navy/30 transition group-hover:text-orange-600">
                  {l.tag}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Footer({ schoolName, year }: { schoolName: string; year: number }) {
  const pathname = usePathname();
  if (isWorkspaceRoute(pathname)) return null;

  return (
    <footer className="relative mt-14 border-t border-line bg-white">
      {/* Signature brand accent line */}
      <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-orange/70 to-transparent" />

      <div className="mx-auto max-w-[1400px] px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
        <div className="grid gap-10 lg:grid-cols-[1.25fr_2fr] lg:gap-14">
          {/* Brand & mission */}
          <div className="max-w-md">
            <Logo showTagline />
            <p className="mt-5 font-display text-[19px] italic leading-snug text-navy">
              “Chạm vào văn học, đánh thức sáng tạo.”
            </p>
            <p className="mt-2.5 text-[13.5px] leading-relaxed text-muted">
              Không gian văn học số dành cho học sinh lớp 8 — nơi học tập, khám phá, sáng tác và sẻ chia
              cùng thầy cô và bạn bè.
            </p>

            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <span className="inline-flex items-center gap-2 rounded-full border border-line bg-paper px-3 py-1.5 text-xs font-medium text-navy">
                <GraduationCap className="size-3.5 text-orange-600" />
                {schoolName}
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-teal/25 bg-teal/[0.07] px-3 py-1.5 text-xs font-medium text-teal">
                <ShieldCheck className="size-3.5" />
                Nội dung được giáo viên kiểm duyệt
              </span>
            </div>
          </div>

          {/* Navigation columns */}
          <div className="grid grid-cols-1 gap-8 min-[480px]:grid-cols-2 md:grid-cols-3">
            <FooterColumn title="Học tập & Sáng tác" links={LEARNING_LINKS} />
            <FooterColumn title="Lớp học của tôi" links={CLASSROOM_LINKS} />
            <div className="min-w-0">
              <FooterColumn title="Hỗ trợ" links={SUPPORT_LINKS} />
              <Link
                href="/studio/new"
                className="group mt-5 flex items-center justify-between gap-3 rounded-xl bg-navy px-4 py-3 text-white shadow-[0_8px_20px_rgba(23,45,76,0.18)] transition hover:bg-navy-700"
              >
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold">Bắt đầu sáng tác</span>
                  <span className="block truncate text-[11px] text-white/65">Mở trang viết mới ngay</span>
                </span>
                <ArrowUpRight className="size-4 shrink-0 text-orange transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Legal bar */}
      <div className="border-t border-line bg-paper/80">
        <div className="mx-auto flex max-w-[1400px] flex-col gap-2 px-4 py-4 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>
            © {year} <span className="font-semibold text-navy">LitVibe</span> · Nền tảng văn học số cho học sinh THCS
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="font-display italic text-navy/60">Đọc để hiểu · Viết để lớn</span>
            <span className="hidden h-3 w-px bg-line sm:block" />
            <Link href="/guidelines" className="hover:text-navy">
              Quy tắc cộng đồng
            </Link>
            <Link href="/profile" className="hover:text-navy">
              Quyền riêng tư
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
