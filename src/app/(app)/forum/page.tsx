import Link from "next/link";
import type { Metadata } from "next";
import { Eye, Flame, Heart, MessageCircle, Paperclip, PenTool, Search, Sparkles } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Avatar, EmptyState, LinkTabs, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { GENRE_INFO, genreLabel, SUBMISSION_GENRES, type SubmissionGenre } from "@/lib/constants";
import { normalizeText, timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Diễn đàn đọc & Phản hồi tích cực" };

export default async function ForumPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; genre?: string; sort?: string }>;
}) {
  await requireUser();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const genre = SUBMISSION_GENRES.includes(sp.genre as SubmissionGenre) ? sp.genre! : "ALL";
  const sort = sp.sort === "popular" || sp.sort === "most_read" ? sp.sort : "newest";

  const where: Record<string, unknown> = { status: "VISIBLE" };
  if (genre !== "ALL") where.genre = genre;
  if (q) where.searchText = { contains: normalizeText(q) };

  const orderBy =
    sort === "popular"
      ? [{ isFeatured: "desc" as const }, { likeCount: "desc" as const }, { commentCount: "desc" as const }]
      : sort === "most_read"
        ? [{ viewCount: "desc" as const }, { publishedAt: "desc" as const }]
        : [{ publishedAt: "desc" as const }];

  const works = await prisma.publishedWork.findMany({
    where,
    orderBy,
    take: 60,
    select: {
      id: true,
      title: true,
      excerpt: true,
      genre: true,
      isFeatured: true,
      likeCount: true,
      commentCount: true,
      viewCount: true,
      publishedAt: true,
      author: {
        select: {
          username: true,
          fullName: true,
          profile: { select: { displayName: true, avatarUrl: true, avatarColor: true } },
          class: { select: { name: true } },
        },
      },
      submission: {
        select: { _count: { select: { attachments: true } } },
      },
    },
  });

  const mkHref = (nextGenre: string) => {
    const p = new URLSearchParams();
    if (nextGenre !== "ALL") p.set("genre", nextGenre);
    if (q) p.set("q", q);
    if (sort !== "newest") p.set("sort", sort);
    return `/forum${p.toString() ? `?${p}` : ""}`;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="04 · Diễn đàn đọc & Phản hồi tích cực"
        title="Không gian trưng bày tác phẩm"
        description="Nơi tỏa sáng những bài viết, vần thơ, podcast và tranh minh họa đã được giáo viên phê duyệt. Đọc chậm và gửi nhau những phản hồi ấm áp."
        actions={
          <Link href="/studio/new" className={buttonClasses({ variant: "primary" })}>
            <PenTool /> Gửi tác phẩm mới
          </Link>
        }
      />

      {/* Genre Tabs */}
      <LinkTabs
        active={genre}
        tabs={[
          { key: "ALL", label: "Tất cả thể loại", href: mkHref("ALL") },
          ...SUBMISSION_GENRES.map((g) => ({ key: g, label: GENRE_INFO[g].label, href: mkHref(g) })),
        ]}
      />

      {/* Search & Sort Bar */}
      <form method="get" className="card grid gap-3 p-4 md:grid-cols-[1.5fr_220px_auto]">
        {genre !== "ALL" && <input type="hidden" name="genre" value={genre} />}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input name="q" defaultValue={q} placeholder="Tìm theo tên tác phẩm, tác giả hoặc chủ đề..." className="pl-9" />
        </div>
        <Select name="sort" defaultValue={sort} aria-label="Sắp xếp">
          <option value="newest">Mới nhất</option>
          <option value="popular">Nổi bật & nhiều yêu thích</option>
          <option value="most_read">Nhiều lượt đọc nhất</option>
        </Select>
        <div className="flex gap-2">
          <Button type="submit" className="flex-1 md:flex-none">Áp dụng</Button>
          {(q || genre !== "ALL" || sort !== "newest") && (
            <Link href="/forum" className={buttonClasses({ variant: "ghost", className: "shrink-0" })}>Xóa lọc</Link>
          )}
        </div>
      </form>

      {/* Showcase Grid */}
      {works.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="Chưa có tác phẩm nào khớp điều kiện"
          description="Thử chọn thể loại khác hoặc là người đầu tiên gửi sáng tác thuộc thể loại này trong Xưởng sáng tác!"
          action={
            <Link href="/studio/new" className={buttonClasses()}>
              <PenTool /> Sáng tác ngay
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {works.map((w) => {
            const authorName = w.author.profile?.displayName ?? w.author.fullName;
            return (
              <article key={w.id} className="card card-hover flex flex-col overflow-hidden">
                <Link href={`/forum/${w.id}`} className="flex flex-1 flex-col p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Badge tone="orange">{genreLabel(w.genre)}</Badge>
                      {w.isFeatured && (
                        <Badge tone="navy">
                          <Flame /> Nổi bật
                        </Badge>
                      )}
                    </div>
                    {w.submission._count.attachments > 0 && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted">
                        <Paperclip className="size-3" /> {w.submission._count.attachments}
                      </span>
                    )}
                  </div>

                  <h2 className="mt-3 text-xl font-semibold leading-snug text-navy hover:text-orange-700">{w.title}</h2>
                  <p className="mt-2.5 line-clamp-4 flex-1 font-display text-[15px] italic leading-relaxed text-muted">
                    “{w.excerpt}”
                  </p>
                </Link>

                <div className="flex items-center justify-between gap-3 border-t border-line bg-paper px-5 py-3.5">
                  <Link href={`/authors/${w.author.username}`} className="flex min-w-0 items-center gap-2.5 hover:opacity-80">
                    <Avatar name={authorName} src={w.author.profile?.avatarUrl} color={w.author.profile?.avatarColor} size={30} />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-navy">{authorName}</p>
                      <p className="text-[11px] text-muted">
                        {w.author.class ? `${w.author.class.name} · ` : ""}
                        {timeAgo(w.publishedAt)}
                      </p>
                    </div>
                  </Link>
                  <div className="flex shrink-0 items-center gap-3 text-xs text-muted">
                    <span className="inline-flex items-center gap-1"><Heart className="size-3.5 text-rose" /> {w.likeCount}</span>
                    <span className="inline-flex items-center gap-1"><MessageCircle className="size-3.5" /> {w.commentCount}</span>
                    <span className="inline-flex items-center gap-1"><Eye className="size-3.5" /> {w.viewCount}</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
