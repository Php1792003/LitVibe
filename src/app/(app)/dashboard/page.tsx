import Link from "next/link";
import type { Metadata } from "next";
import {
  ArrowRight,
  BookOpen,
  Compass,
  Eye,
  Flame,
  Heart,
  Library,
  MessageCircle,
  MessagesSquare,
  PenTool,
  Sparkles,
  Trophy,
  AlertCircle,
} from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Avatar, Card, CardHeader, ProgressBar } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { formatDate, greeting, timeAgo } from "@/lib/utils";
import { genreLabel, MATERIAL_TYPE_LABELS, type MaterialType } from "@/lib/constants";

export const metadata: Metadata = { title: "Trang chủ" };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ welcome?: string; denied?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;

  const [
    totalMaterials,
    completedMaterials,
    mySubmissionsCount,
    myPublishedCount,
    myIdeasCount,
    recentMaterials,
    featuredChallenge,
    newestWorks,
    popularWorks,
    recentActivities,
  ] = await Promise.all([
    prisma.learningMaterial.count({ where: { status: "PUBLISHED" } }),
    prisma.studentProgress.count({ where: { userId: user.id, status: "COMPLETED" } }),
    prisma.writingSubmission.count({ where: { authorId: user.id } }),
    prisma.publishedWork.count({ where: { authorId: user.id, status: "VISIBLE" } }),
    prisma.idea.count({ where: { userId: user.id } }),
    prisma.learningMaterial.findMany({
      where: { status: "PUBLISHED" },
      orderBy: { updatedAt: "desc" },
      take: 4,
      select: {
        id: true,
        slug: true,
        title: true,
        summary: true,
        type: true,
        category: { select: { name: true } },
      },
    }),
    prisma.writingChallenge.findFirst({
      orderBy: [{ isFeatured: "desc" }, { endsAt: "desc" }],
      select: {
        id: true,
        title: true,
        prompt: true,
        description: true,
        endsAt: true,
        _count: { select: { submissions: true } },
      },
    }),
    prisma.publishedWork.findMany({
      where: { status: "VISIBLE" },
      orderBy: { publishedAt: "desc" },
      take: 4,
      select: {
        id: true,
        title: true,
        genre: true,
        excerpt: true,
        publishedAt: true,
        likeCount: true,
        commentCount: true,
        author: {
          select: {
            fullName: true,
            profile: { select: { displayName: true, avatarUrl: true, avatarColor: true } },
          },
        },
      },
    }),
    prisma.publishedWork.findMany({
      where: { status: "VISIBLE" },
      orderBy: [{ isFeatured: "desc" }, { likeCount: "desc" }, { viewCount: "desc" }],
      take: 3,
      select: {
        id: true,
        title: true,
        genre: true,
        likeCount: true,
        viewCount: true,
        author: {
          select: {
            fullName: true,
            profile: { select: { displayName: true } },
          },
        },
      },
    }),
    prisma.activity.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        message: true,
        link: true,
        createdAt: true,
        user: {
          select: {
            username: true,
            fullName: true,
            profile: { select: { displayName: true, avatarUrl: true, avatarColor: true } },
          },
        },
      },
    }),
  ]);

  const progressPct = totalMaterials > 0 ? Math.round((completedMaterials / totalMaterials) * 100) : 0;

  const shortcuts = [
    { num: "01", href: "/library", title: "Kho học liệu số", sub: `${totalMaterials} học liệu Ngữ văn 8`, icon: Library, accent: "bg-navy-50 text-navy" },
    { num: "02", href: "/discover", title: "Trạm khám phá", sub: `${myIdeasCount} ý tưởng trong sổ tay`, icon: Compass, accent: "bg-orange-50 text-orange-700" },
    { num: "03", href: "/studio", title: "Xưởng sáng tác", sub: `${mySubmissionsCount} bài · ${myPublishedCount} đã duyệt`, icon: PenTool, accent: "bg-teal/10 text-teal" },
    { num: "04", href: "/forum", title: "Diễn đàn đọc", sub: "Đọc & phản hồi tích cực", icon: MessagesSquare, accent: "bg-plum/10 text-plum" },
  ];

  return (
    <div className="space-y-8 animate-fade-up">
      {sp.denied && (
        <div className="flex items-center gap-3 rounded-xl border border-rose/25 bg-rose/10 px-4 py-3 text-sm text-rose">
          <AlertCircle className="size-4 shrink-0" />
          Bạn không có quyền truy cập vào khu vực vừa chọn.
        </div>
      )}
      {sp.welcome && (
        <div className="flex items-center gap-3 rounded-xl border border-teal/25 bg-teal/10 px-4 py-3 text-sm text-teal">
          <Sparkles className="size-4 shrink-0" />
          Chào mừng bạn gia nhập LitVibe! Hãy khám phá Kho học liệu hoặc mở Xưởng sáng tác để viết những dòng đầu tiên.
        </div>
      )}

      {/* Editorial Hero Banner + Personal Greeting */}
      <section className="relative overflow-hidden rounded-2xl bg-navy p-6 text-white shadow-[var(--shadow-lift)] sm:p-8 lg:p-10">
        <div className="paper-texture absolute inset-0 opacity-[0.07] [filter:invert(1)]" />
        <div className="absolute -right-16 -top-16 size-64 rounded-full bg-orange/15 blur-3xl" />
        <div className="relative grid gap-6 lg:grid-cols-[1.4fr_0.9fr] lg:items-center">
          <div>
            <p className="eyebrow !text-orange">LitVibe · Chạm vào văn học, đánh thức sáng tạo</p>
            <h1 className="mt-2 text-3xl font-semibold leading-tight sm:text-4xl">
              {greeting()}, <span className="italic text-orange">{user.displayName}</span>!
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/80 sm:text-[15px]">
              {user.className ? `Lớp ${user.className} · ` : ""}
              Hôm nay bạn muốn đọc một tác phẩm cổ điển, tìm cảm hứng mới ở Trạm khám phá hay tiếp tục trang viết dang dở trong Xưởng sáng tác?
            </p>
            <div className="mt-6 grid grid-cols-1 gap-2.5 sm:flex sm:flex-wrap">
              <Link href="/studio/new" className={buttonClasses({ variant: "accent", className: "w-full sm:w-auto" })}>
                <PenTool /> Bắt đầu sáng tác
              </Link>
              <Link href="/discover" className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-white/20 bg-white/10 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/20 sm:w-auto">
                <Sparkles className="size-4 shrink-0 text-orange" /> Gợi mở ý tưởng
              </Link>
            </div>
          </div>

          {/* Personal Learning Progress Widget */}
          <div className="rounded-xl border border-white/15 bg-white/8 p-5 backdrop-blur-sm">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-white/70">Tiến độ học tập cá nhân</p>
              <span className="font-display text-2xl font-semibold text-orange">{progressPct}%</span>
            </div>
            <ProgressBar value={progressPct} className="mt-3 bg-white/15" />
            <div className="mt-4 grid grid-cols-3 gap-3 border-t border-white/10 pt-3.5 text-center">
              <div>
                <p className="font-display text-xl font-semibold">{completedMaterials}/{totalMaterials}</p>
                <p className="text-[11px] text-white/65">Học liệu xong</p>
              </div>
              <div>
                <p className="font-display text-xl font-semibold">{myPublishedCount}</p>
                <p className="text-[11px] text-white/65">Tác phẩm duyệt</p>
              </div>
              <div>
                <p className="font-display text-xl font-semibold">{myIdeasCount}</p>
                <p className="text-[11px] text-white/65">Ý tưởng đã lưu</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4 Module Shortcuts */}
      <section aria-label="Lối tắt 4 phân hệ">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {shortcuts.map((s) => (
            <Link key={s.href} href={s.href} className="card card-hover group flex items-center gap-4 p-4">
              <span className={`flex size-12 shrink-0 items-center justify-center rounded-xl ${s.accent}`}>
                <s.icon className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-orange-700">{s.num}</p>
                <p className="truncate font-display text-lg font-semibold text-navy group-hover:text-orange-700">{s.title}</p>
                <p className="truncate text-xs text-muted">{s.sub}</p>
              </div>
              <ArrowRight className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-1 group-hover:text-navy" />
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Writing Challenge + Community Highlights */}
      <div className="grid gap-6 lg:grid-cols-[1.45fr_1fr]">
        {/* Featured Weekly Challenge */}
        {featuredChallenge && (
          <Card className="relative overflow-hidden border-orange/35 bg-gradient-to-br from-paper via-white to-orange-50/60 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge tone="orange">
                <Trophy /> Thử thách sáng tác nổi bật
              </Badge>
              <span className="text-xs text-muted">
                Hạn: <b className="text-navy">{formatDate(featuredChallenge.endsAt)}</b> · {featuredChallenge._count.submissions} bài tham gia
              </span>
            </div>
            <h2 className="mt-4 text-2xl font-semibold text-navy">{featuredChallenge.title}</h2>
            <p className="mt-2 font-display text-[16px] italic leading-relaxed text-navy-700">“{featuredChallenge.prompt}”</p>
            <p className="mt-2 text-sm text-muted">{featuredChallenge.description}</p>
            <div className="mt-5 grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5">
              <Link href={`/studio/new?challengeId=${featuredChallenge.id}`} className={buttonClasses({ variant: "primary", size: "sm", className: "w-full sm:w-auto" })}>
                <PenTool /> Tham gia viết ngay
              </Link>
              <Link href="/discover#thu-thach" className={buttonClasses({ variant: "outline", size: "sm", className: "w-full sm:w-auto" })}>
                Xem tất cả thử thách
              </Link>
            </div>
          </Card>
        )}

        {/* Featured Community Works */}
        <Card>
          <CardHeader
            title={
              <span className="inline-flex items-center gap-2">
                <Flame className="size-4 text-orange-600" /> Tác phẩm nổi bật
              </span>
            }
            action={
              <Link href="/forum?sort=popular" className="text-xs font-semibold text-navy hover:text-orange-700">
                Xem thêm →
              </Link>
            }
          />
          <ul className="divide-y divide-line">
            {popularWorks.map((w, idx) => (
              <li key={w.id}>
                <Link href={`/forum/${w.id}`} className="flex items-start gap-3 px-5 py-3.5 transition hover:bg-cream/60">
                  <span className="font-display text-xl italic text-orange-600">0{idx + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-navy">{w.title}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      {w.author.profile?.displayName ?? w.author.fullName} · {genreLabel(w.genre)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5 text-xs text-muted">
                    <span className="inline-flex items-center gap-1"><Heart className="size-3.5 text-rose" /> {w.likeCount}</span>
                    <span className="inline-flex items-center gap-1"><Eye className="size-3.5" /> {w.viewCount}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* Recently Updated Materials & Newly Approved Works */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Học liệu mới cập nhật"
            description="Chương trình Ngữ văn lớp 8"
            action={
              <Link href="/library" className="text-xs font-semibold text-navy hover:text-orange-700">
                Kho học liệu →
              </Link>
            }
          />
          <div className="divide-y divide-line">
            {recentMaterials.map((m) => (
              <Link key={m.id} href={`/library/${m.slug}`} className="block px-5 py-4 transition hover:bg-cream/60">
                <div className="flex items-center gap-2">
                  <Badge tone="blue">{MATERIAL_TYPE_LABELS[m.type as MaterialType] ?? m.type}</Badge>
                  <span className="truncate text-xs text-muted">{m.category.name}</span>
                </div>
                <h3 className="mt-1.5 text-[16px] font-semibold text-navy">{m.title}</h3>
                <p className="mt-1 line-clamp-2 text-[13px] text-muted">{m.summary}</p>
              </Link>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Tác phẩm mới được duyệt"
            description="Từ Xưởng sáng tác của học sinh lớp 8"
            action={
              <Link href="/forum" className="text-xs font-semibold text-navy hover:text-orange-700">
                Diễn đàn đọc →
              </Link>
            }
          />
          <div className="divide-y divide-line">
            {newestWorks.map((w) => (
              <Link key={w.id} href={`/forum/${w.id}`} className="flex items-start gap-3.5 px-5 py-4 transition hover:bg-cream/60">
                <Avatar
                  name={w.author.profile?.displayName ?? w.author.fullName}
                  src={w.author.profile?.avatarUrl}
                  color={w.author.profile?.avatarColor}
                  size={38}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="orange">{genreLabel(w.genre)}</Badge>
                    <span className="text-xs text-muted">{timeAgo(w.publishedAt)}</span>
                  </div>
                  <h3 className="mt-1 text-[16px] font-semibold text-navy">{w.title}</h3>
                  <p className="mt-0.5 line-clamp-1 text-[13px] text-muted">{w.excerpt}</p>
                  <div className="mt-1.5 flex items-center gap-3 text-xs text-muted">
                    <span className="font-medium text-navy-700">{w.author.profile?.displayName ?? w.author.fullName}</span>
                    <span className="inline-flex items-center gap-1"><Heart className="size-3" /> {w.likeCount}</span>
                    <span className="inline-flex items-center gap-1"><MessageCircle className="size-3" /> {w.commentCount}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </Card>
      </div>

      {/* Recent Activities */}
      <Card>
        <CardHeader title="Hoạt động gần đây trong cộng đồng" description="Nhịp đập sáng tạo của lớp học LitVibe" />
        <ul className="divide-y divide-line">
          {recentActivities.length === 0 ? (
            <li className="px-5 py-8 text-center text-sm text-muted">Chưa có hoạt động gần đây.</li>
          ) : (
            recentActivities.map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                <Avatar
                  name={a.user.profile?.displayName ?? a.user.fullName}
                  src={a.user.profile?.avatarUrl}
                  color={a.user.profile?.avatarColor}
                  size={30}
                />
                <p className="min-w-0 flex-1 text-ink">
                  <Link href={`/authors/${a.user.username}`} className="font-semibold text-navy hover:underline">
                    {a.user.profile?.displayName ?? a.user.fullName}
                  </Link>{" "}
                  {a.link ? (
                    <Link href={a.link} className="text-muted hover:text-navy">
                      {a.message}
                    </Link>
                  ) : (
                    <span className="text-muted">{a.message}</span>
                  )}
                </p>
                <span className="shrink-0 text-xs text-muted">{timeAgo(a.createdAt)}</span>
              </li>
            ))
          )}
        </ul>
      </Card>
    </div>
  );
}
