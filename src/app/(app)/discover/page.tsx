import Link from "next/link";
import type { Metadata } from "next";
import { BookOpen, Calendar, NotebookPen, PenTool, Search, Sparkles, Trophy, UserRound } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Avatar, Card, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { getSetting } from "@/lib/services";
import { RANDOM_PROMPTS } from "@/lib/idea-engine";
import { genreLabel, MATERIAL_TYPE_LABELS, type MaterialType } from "@/lib/constants";
import { formatDate, normalizeText } from "@/lib/utils";
import { IdeaWorkbench } from "./idea-workbench";

export const metadata: Metadata = { title: "Trạm khám phá & Gợi ý ý tưởng" };

export default async function DiscoverPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireUser();
  const { q = "" } = await searchParams;
  const query = q.trim();
  const norm = normalizeText(query);

  const [aiEnabled, challenges, myIdeas, searchResults] = await Promise.all([
    getSetting("aiEnabled").then((v) => v === "true"),
    prisma.writingChallenge.findMany({
      orderBy: [{ isFeatured: "desc" }, { endsAt: "desc" }],
      select: {
        id: true,
        title: true,
        prompt: true,
        description: true,
        genre: true,
        isFeatured: true,
        startsAt: true,
        endsAt: true,
        _count: { select: { submissions: true } },
      },
    }),
    prisma.idea.findMany({
      where: { userId: user.id },
      orderBy: [{ pinned: "desc" }, { updatedAt: "desc" }],
      take: 4,
      select: { id: true, title: true, content: true, tags: true },
    }),
    norm
      ? Promise.all([
          prisma.learningMaterial.findMany({
            where: { status: "PUBLISHED", searchText: { contains: norm } },
            take: 6,
            select: { id: true, slug: true, type: true, title: true, summary: true },
          }),
          prisma.publishedWork.findMany({
            where: { status: "VISIBLE", searchText: { contains: norm } },
            take: 6,
            select: {
              id: true,
              title: true,
              genre: true,
              author: { select: { fullName: true, profile: { select: { displayName: true } } } },
            },
          }),
          prisma.authorProfile.findMany({
            where: {
              isPublic: true,
              OR: [
                { displayName: { contains: query } },
                { literaryInterests: { contains: query } },
                { favoriteAuthors: { contains: query } },
              ],
            },
            take: 4,
            select: {
              id: true,
              displayName: true,
              avatarUrl: true,
              avatarColor: true,
              literaryInterests: true,
              bio: true,
              user: { select: { username: true, class: { select: { name: true } } } },
            },
          }),
        ])
      : null,
  ]);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="02 · Trạm khám phá & Gợi ý ý tưởng"
        title="Đánh thức nguồn cảm hứng văn học"
        description="Tìm kiếm tác phẩm, tác giả, chủ đề; khơi mở ý tưởng viết văn với câu hỏi tư duy, từ khóa liên tưởng và lưu lại trong sổ tay cá nhân."
        actions={
          <Link href="/discover/notebook" className={buttonClasses({ variant: "outline" })}>
            <NotebookPen /> Sổ tay ý tưởng ({myIdeas.length}+)
          </Link>
        }
      />

      {/* Unified Literary Search */}
      <Card className="p-5">
        <form method="get" className="flex flex-col gap-2.5 sm:flex-row sm:gap-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <Input
              name="q"
              defaultValue={query}
              placeholder="Tìm tác phẩm (Thu điếu, Hịch tướng sĩ...), tác giả (Nguyễn Khuyến...), chủ đề hoặc từ khóa..."
              className="h-11 pl-10"
            />
          </div>
          <div className="flex gap-2">
            <Button type="submit" size="lg" className="flex-1 sm:flex-none">
              Tìm kiếm
            </Button>
            {query && (
              <Link href="/discover" className={buttonClasses({ variant: "ghost", size: "lg", className: "shrink-0" })}>
                Xóa
              </Link>
            )}
          </div>
        </form>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
          <span>Gợi ý tìm nhanh:</span>
          {["Thu điếu", "Nguyễn Khuyến", "Trần Quốc Tuấn", "Hài kịch", "Mùa thu", "Văn hóa đọc"].map((term) => (
            <Link key={term} href={`/discover?q=${encodeURIComponent(term)}`} className="rounded-full bg-cream px-2.5 py-1 font-medium text-navy hover:bg-orange-50 hover:text-orange-700">
              {term}
            </Link>
          ))}
        </div>

        {/* Search Results */}
        {searchResults && (
          <div className="mt-6 space-y-5 border-t border-line pt-5">
            <p className="text-sm font-semibold text-navy">
              Kết quả khám phá cho “{query}” (
              {searchResults[0].length + searchResults[1].length + searchResults[2].length} mục)
            </p>
            {searchResults[0].length + searchResults[1].length + searchResults[2].length === 0 ? (
              <p className="text-sm text-muted">Chưa có kết quả khớp. Bạn có thể nhập chủ đề này vào khung gợi mở ý tưởng ở dưới để tự sáng tác!</p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {searchResults[0].map((m) => (
                  <Link key={m.id} href={`/library/${m.slug}`} className="flex items-start gap-3 rounded-xl border border-line bg-paper p-3.5 hover:border-navy-200">
                    <BookOpen className="mt-0.5 size-4 shrink-0 text-navy" />
                    <div className="min-w-0">
                      <Badge tone="blue">{MATERIAL_TYPE_LABELS[m.type as MaterialType] ?? m.type}</Badge>
                      <p className="mt-1 font-semibold text-navy">{m.title}</p>
                      <p className="line-clamp-1 text-xs text-muted">{m.summary}</p>
                    </div>
                  </Link>
                ))}
                {searchResults[1].map((w) => (
                  <Link key={w.id} href={`/forum/${w.id}`} className="flex items-start gap-3 rounded-xl border border-line bg-paper p-3.5 hover:border-orange">
                    <Sparkles className="mt-0.5 size-4 shrink-0 text-orange-600" />
                    <div className="min-w-0">
                      <Badge tone="orange">Diễn đàn · {genreLabel(w.genre)}</Badge>
                      <p className="mt-1 font-semibold text-navy">{w.title}</p>
                      <p className="line-clamp-1 text-xs text-muted">
                        Tác giả: {w.author.profile?.displayName ?? w.author.fullName}
                      </p>
                    </div>
                  </Link>
                ))}
                {searchResults[2].map((p) => (
                  <Link key={p.id} href={`/authors/${p.user.username}`} className="flex items-center gap-3 rounded-xl border border-line bg-paper p-3.5 hover:border-navy-200">
                    <Avatar name={p.displayName} src={p.avatarUrl} color={p.avatarColor} size={36} />
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-sm font-semibold text-navy">
                        <UserRound className="size-3.5 text-orange-600" /> {p.displayName}
                      </p>
                      <p className="truncate text-xs text-muted">{p.user.class?.name ? `Lớp ${p.user.class.name} · ` : ""}{p.literaryInterests || p.bio}</p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Idea Workbench + Random Prompt */}
      <IdeaWorkbench initialPrompt={RANDOM_PROMPTS[0]} aiEnabled={aiEnabled} />

      {/* Weekly Writing Challenges */}
      <section id="thu-thach" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="eyebrow">Cảm hứng mỗi tuần</p>
            <h2 className="mt-1 text-2xl font-semibold text-navy">Thử thách sáng tác theo tuần</h2>
          </div>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          {challenges.map((c) => {
            const active = c.endsAt.getTime() >= Date.now();
            return (
              <Card key={c.id} className="flex flex-col p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge tone={c.isFeatured ? "orange" : "blue"}>
                      <Trophy /> {c.isFeatured ? "Nổi bật tuần này" : active ? "Đang diễn ra" : "Đã kết thúc"}
                    </Badge>
                    {c.genre && <Badge tone="outline">{genreLabel(c.genre)}</Badge>}
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs text-muted">
                    <Calendar className="size-3.5" /> {formatDate(c.startsAt)} – {formatDate(c.endsAt)}
                  </span>
                </div>
                <h3 className="mt-3 text-xl font-semibold text-navy">{c.title}</h3>
                <p className="mt-2 font-display text-[15px] italic text-navy-700">“{c.prompt}”</p>
                <p className="mt-2 flex-1 text-sm text-muted">{c.description}</p>
                <div className="mt-5 flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-xs font-medium text-muted">{c._count.submissions} tác phẩm đã hưởng ứng</span>
                  <Link href={`/studio/new?challengeId=${c.id}${c.genre ? `&genre=${c.genre}` : ""}`} className={buttonClasses({ variant: "primary", size: "sm", className: "w-full sm:w-auto" })}>
                    <PenTool /> Tham gia thử thách
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Personal Idea Notebook Preview */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="eyebrow">Ghi chép riêng tư</p>
            <h2 className="mt-1 text-2xl font-semibold text-navy">Sổ tay ý tưởng gần đây</h2>
          </div>
          <Link href="/discover/notebook" className="text-sm font-semibold text-navy hover:text-orange-700">
            Mở toàn bộ sổ tay →
          </Link>
        </div>
        {myIdeas.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="text-sm text-muted">Sổ tay ý tưởng của bạn chưa có ghi chép nào. Hãy dùng khung gợi mở bên trên hoặc tạo ghi chú mới!</p>
            <Link href="/discover/notebook" className={buttonClasses({ variant: "outline", size: "sm", className: "mt-4" })}>
              <NotebookPen /> Tạo ý tưởng đầu tiên
            </Link>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {myIdeas.map((idea) => (
              <Link key={idea.id} href="/discover/notebook" className="card card-hover flex flex-col p-4">
                <p className="line-clamp-1 font-display text-base font-semibold text-navy">{idea.title}</p>
                <p className="mt-1.5 line-clamp-3 flex-1 whitespace-pre-line text-xs leading-relaxed text-muted">{idea.content}</p>
                {idea.tags && <p className="mt-3 truncate text-[11px] font-medium text-orange-700">{idea.tags}</p>}
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
