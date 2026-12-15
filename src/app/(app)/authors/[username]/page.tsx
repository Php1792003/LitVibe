import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Award,
  BookOpenCheck,
  Eye,
  Feather,
  GraduationCap,
  Heart,
  Lightbulb,
  Lock,
  MessageCircle,
  MessageCircleHeart,
  PenLine,
  Send,
  Settings,
  Sparkles,
  Trophy,
} from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser, isStaff } from "@/lib/auth";
import { Avatar, Card, EmptyState } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { genreLabel, ROLE_LABELS, type RoleKey } from "@/lib/constants";
import { formatDate, parseTags } from "@/lib/utils";

const achievementIcons: Record<string, typeof Award> = {
  PenLine,
  Send,
  BookOpenCheck,
  Feather,
  Heart,
  MessageCircleHeart,
  Lightbulb,
  GraduationCap,
  Trophy,
};

export default async function AuthorPortfolioPage({ params }: { params: Promise<{ username: string }> }) {
  const viewer = await requireUser();
  const { username } = await params;

  const author = await prisma.user.findUnique({
    where: { username },
    include: {
      role: true,
      class: true,
      profile: true,
      achievements: { include: { achievement: true }, orderBy: { awardedAt: "desc" } },
      publishedWorks: {
        where: { status: "VISIBLE" },
        orderBy: { publishedAt: "desc" },
      },
      likes: {
        orderBy: { createdAt: "desc" },
        take: 6,
        include: {
          work: {
            include: { author: { include: { profile: true } } },
          },
        },
      },
      _count: { select: { submissions: true, publishedWorks: true } },
    },
  });

  if (!author) notFound();
  const isOwner = viewer.id === author.id;
  const isPublic = author.profile?.isPublic ?? true;

  if (!isPublic && !isOwner && !isStaff(viewer.role)) {
    return (
      <div className="mx-auto max-w-xl py-12">
        <EmptyState
          icon={Lock}
          title="Hồ sơ tác giả này đang ở chế độ riêng tư"
          description="Tác giả đã chọn ẩn hồ sơ cá nhân theo cài đặt bảo vệ quyền riêng tư học sinh."
          action={
            <Link href="/forum" className={buttonClasses({ variant: "outline" })}>
              Quay lại Diễn đàn đọc
            </Link>
          }
        />
      </div>
    );
  }

  const displayName = author.profile?.displayName ?? author.fullName;
  const interests = parseTags(author.profile?.literaryInterests);
  const favAuthors = parseTags(author.profile?.favoriteAuthors);
  const totalLikes = author.publishedWorks.reduce((s, w) => s + w.likeCount, 0);
  const totalViews = author.publishedWorks.reduce((s, w) => s + w.viewCount, 0);
  const likedWorks = author.likes.map((l) => l.work).filter((w) => w.status === "VISIBLE");

  return (
    <div className="mx-auto max-w-5xl space-y-8 animate-fade-up">
      {/* Editorial Author Masthead */}
      <section className="relative overflow-hidden rounded-2xl bg-navy text-white shadow-[var(--shadow-lift)]">
        <div className="paper-texture absolute inset-0 opacity-[0.07] [filter:invert(1)]" />
        <div className="absolute -right-20 -top-20 size-72 rounded-full bg-orange/15 blur-3xl" />
        <div className="relative p-7 sm:p-10">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
            <Avatar
              name={displayName}
              src={author.profile?.avatarUrl}
              color={author.profile?.avatarColor}
              size={92}
              className="ring-4 ring-white/20"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="bg-orange text-navy">Author Portfolio</Badge>
                <Badge className="bg-white/15 text-white">
                  {ROLE_LABELS[author.role.key as RoleKey]}
                  {author.class ? ` · Lớp ${author.class.name}` : ""}
                </Badge>
                {!isPublic && <Badge className="bg-white/15 text-orange">Đang ẩn công khai</Badge>}
              </div>
              <h1 className="mt-3 text-3xl font-semibold sm:text-4xl">{displayName}</h1>
              <p className="text-sm text-white/65">@{author.username}</p>
              {author.profile?.motto && (
                <p className="mt-3 font-display text-lg italic text-orange">“{author.profile.motto}”</p>
              )}
              {author.profile?.bio && (
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/85">{author.profile.bio}</p>
              )}
            </div>
            {isOwner && (
              <Link href="/profile" className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-3.5 text-xs font-semibold text-white hover:bg-white/20">
                <Settings className="size-4" /> Chỉnh sửa hồ sơ
              </Link>
            )}
          </div>

          {/* Stats Strip */}
          <dl className="mt-8 grid grid-cols-2 gap-4 border-t border-white/15 pt-6 sm:grid-cols-4">
            <div>
              <dt className="text-xs uppercase tracking-wider text-white/60">Tác phẩm sáng tác</dt>
              <dd className="mt-1 font-display text-3xl font-semibold">{author._count.submissions}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-white/60">Đã công bố</dt>
              <dd className="mt-1 font-display text-3xl font-semibold text-orange">{author.publishedWorks.length}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-white/60">Lượt yêu thích</dt>
              <dd className="mt-1 font-display text-3xl font-semibold">{totalLikes}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-white/60">Lượt đọc</dt>
              <dd className="mt-1 font-display text-3xl font-semibold">{totalViews}</dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Interests + Achievements */}
      <div className="grid gap-6 lg:grid-cols-[0.95fr_1.45fr]">
        <Card className="p-6 space-y-5">
          <div>
            <p className="eyebrow">Gu đọc & viết</p>
            <h2 className="mt-1 text-xl font-semibold text-navy">Sở thích văn học</h2>
            {interests.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {interests.map((tag) => (
                  <span key={tag} className="rounded-full border border-orange-100 bg-orange-50 px-3 py-1 text-xs font-medium text-orange-700">
                    {tag}
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-sm text-muted">Chưa cập nhật sở thích văn học.</p>
            )}
          </div>
          <div className="border-t border-line pt-4">
            <h3 className="text-sm font-semibold text-navy">Tác giả yêu thích</h3>
            {favAuthors.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-2">
                {favAuthors.map((a) => (
                  <span key={a} className="rounded-full bg-navy-50 px-3 py-1 text-xs font-medium text-navy">
                    {a}
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-1.5 text-sm text-muted">Chưa cập nhật.</p>
            )}
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="eyebrow">Hành trình sáng tạo</p>
              <h2 className="mt-1 text-xl font-semibold text-navy">Thành tích & Huy hiệu ({author.achievements.length})</h2>
            </div>
            <Sparkles className="size-5 text-orange-600" />
          </div>
          {author.achievements.length === 0 ? (
            <p className="mt-4 text-sm text-muted">Chưa mở khóa huy hiệu nào. Hãy bắt đầu đọc học liệu, lưu ý tưởng hoặc gửi tác phẩm đầu tiên!</p>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {author.achievements.map(({ achievement, awardedAt }) => {
                const Icon = achievementIcons[achievement.icon] ?? Award;
                return (
                  <div key={achievement.id} className="flex items-start gap-3 rounded-xl border border-line bg-paper p-3.5">
                    <span
                      className="flex size-10 shrink-0 items-center justify-center rounded-xl text-white"
                      style={{ backgroundColor: achievement.color }}
                    >
                      <Icon className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-navy">{achievement.name}</p>
                      <p className="mt-0.5 text-xs text-muted">{achievement.description}</p>
                      <p className="mt-1 text-[11px] text-muted/80">Đạt ngày {formatDate(awardedAt)}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Published Works Showcase */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="eyebrow">Tủ sách cá nhân</p>
            <h2 className="mt-1 text-2xl font-semibold text-navy">Tác phẩm đã công bố ({author.publishedWorks.length})</h2>
          </div>
          {isOwner && (
            <Link href="/studio/new" className={buttonClasses({ variant: "outline", size: "sm", className: "w-full sm:w-auto" })}>
              + Sáng tác mới
            </Link>
          )}
        </div>
        {author.publishedWorks.length === 0 ? (
          <EmptyState
            icon={Feather}
            title="Chưa có tác phẩm công bố"
            description={isOwner ? "Khi giáo viên duyệt bài trong Xưởng sáng tác, tác phẩm sẽ xuất hiện trang trọng tại đây." : "Tác giả chưa có tác phẩm nào được công bố trên Diễn đàn đọc."}
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {author.publishedWorks.map((w) => (
              <Link key={w.id} href={`/forum/${w.id}`} className="card card-hover flex flex-col p-6">
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="orange">{genreLabel(w.genre)}</Badge>
                  <span className="text-xs text-muted">{formatDate(w.publishedAt)}</span>
                </div>
                <h3 className="mt-3 text-xl font-semibold text-navy">{w.title}</h3>
                <p className="mt-2 line-clamp-3 flex-1 font-display text-[15px] italic leading-relaxed text-muted">“{w.excerpt}”</p>
                <div className="mt-4 flex items-center gap-4 border-t border-line pt-3 text-xs text-muted">
                  <span className="inline-flex items-center gap-1"><Heart className="size-3.5 text-rose" /> {w.likeCount}</span>
                  <span className="inline-flex items-center gap-1"><MessageCircle className="size-3.5" /> {w.commentCount}</span>
                  <span className="inline-flex items-center gap-1"><Eye className="size-3.5" /> {w.viewCount}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Liked Works */}
      {likedWorks.length > 0 && (
        <section className="space-y-4">
          <div>
            <p className="eyebrow">Cảm hứng đọc</p>
            <h2 className="mt-1 text-2xl font-semibold text-navy">Tác phẩm yêu thích ({likedWorks.length})</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {likedWorks.map((w) => (
              <Link key={w.id} href={`/forum/${w.id}`} className="card card-hover p-4">
                <Badge tone="blue">{genreLabel(w.genre)}</Badge>
                <h3 className="mt-2 text-base font-semibold text-navy">{w.title}</h3>
                <p className="mt-1 text-xs text-muted">
                  của {w.author.profile?.displayName ?? w.author.fullName}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
