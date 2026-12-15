import Link from "next/link";
import type { Metadata } from "next";
import {
  Bookmark,
  BookMarked,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  Filter,
  Heart,
  PlayCircle,
  Search,
} from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Card, EmptyState, LinkTabs, PageHeader, ProgressBar } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { LITERARY_GENRES, MATERIAL_TYPES, MATERIAL_TYPE_LABELS, type MaterialType } from "@/lib/constants";
import { normalizeText } from "@/lib/utils";

export const metadata: Metadata = { title: "Kho học liệu số" };

const typeIcons: Record<MaterialType, typeof BookOpen> = {
  LESSON: BookOpen,
  VIDEO: PlayCircle,
  LITERARY_WORK: BookMarked,
  REFERENCE: FileText,
  EXERCISE: ClipboardCheck,
};

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; type?: string; category?: string; genre?: string }>;
}) {
  const user = await requireUser();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const type = MATERIAL_TYPES.includes(sp.type as MaterialType) ? sp.type! : "ALL";
  const category = sp.category ?? "";
  const genre = sp.genre ?? "";

  const where: Record<string, unknown> = { status: "PUBLISHED" };
  if (type !== "ALL") where.type = type;
  if (category) where.categoryId = category;
  if (genre) where.genre = genre;
  if (q) where.searchText = { contains: normalizeText(q) };

  const [categories, materials, progressList, bookmarks, totalPublished] = await Promise.all([
    prisma.learningCategory.findMany({
      orderBy: { order: "asc" },
      select: { id: true, name: true },
    }),
    prisma.learningMaterial.findMany({
      where,
      orderBy: [{ category: { order: "asc" } }, { createdAt: "desc" }],
      select: {
        id: true,
        slug: true,
        title: true,
        summary: true,
        type: true,
        workAuthor: true,
        durationMinutes: true,
        fileKey: true,
        category: { select: { name: true } },
        _count: { select: { exercises: true } },
      },
    }),
    prisma.studentProgress.findMany({
      where: { userId: user.id },
      select: { materialId: true, status: true },
    }),
    prisma.materialBookmark.findMany({
      where: { userId: user.id },
      select: { materialId: true, kind: true },
    }),
    prisma.learningMaterial.count({ where: { status: "PUBLISHED" } }),
  ]);

  const progressMap = new Map(progressList.map((p) => [p.materialId, p]));
  const completedCount = progressList.filter((p) => p.status === "COMPLETED").length;
  const favSet = new Set(bookmarks.filter((b) => b.kind === "FAVORITE").map((b) => b.materialId));
  const savedSet = new Set(bookmarks.filter((b) => b.kind === "SAVED").map((b) => b.materialId));
  const pct = totalPublished > 0 ? Math.round((completedCount / totalPublished) * 100) : 0;

  const mkHref = (nextType: string) => {
    const p = new URLSearchParams();
    if (nextType !== "ALL") p.set("type", nextType);
    if (q) p.set("q", q);
    if (category) p.set("category", category);
    if (genre) p.set("genre", genre);
    return `/library${p.toString() ? `?${p}` : ""}`;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="01 · Kho học liệu số Ngữ văn 8"
        title="Thư viện học liệu trực quan"
        description="Khám phá bài học, video bài giảng, tác phẩm văn học, tài liệu tải về và bài luyện tập theo chương trình Ngữ văn lớp 8."
        actions={
          <Link href="/library/saved" className={buttonClasses({ variant: "outline" })}>
            <Bookmark /> Kệ học liệu cá nhân ({bookmarks.length})
          </Link>
        }
      />

      {/* Progress Strip */}
      <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex-1">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold text-navy">Tiến độ chinh phục Kho học liệu lớp 8</span>
            <span className="font-semibold text-orange-700">
              {completedCount}/{totalPublished} học liệu ({pct}%)
            </span>
          </div>
          <ProgressBar value={pct} className="mt-2.5" />
        </div>
      </Card>

      {/* Type Tabs */}
      <LinkTabs
        active={type}
        tabs={[
          { key: "ALL", label: "Tất cả", href: mkHref("ALL") },
          ...MATERIAL_TYPES.map((t) => ({ key: t, label: MATERIAL_TYPE_LABELS[t], href: mkHref(t) })),
        ]}
      />

      {/* Search & Filter Bar */}
      <form className="card grid gap-3 p-4 md:grid-cols-[1.4fr_1fr_1fr_auto]" method="get">
        {type !== "ALL" && <input type="hidden" name="type" value={type} />}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input name="q" defaultValue={q} placeholder="Tìm theo tên bài, tác giả, từ khóa..." className="pl-9" />
        </div>
        <Select name="category" defaultValue={category} aria-label="Lọc theo bài học / chủ đề">
          <option value="">Tất cả bài học & chủ đề</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </Select>
        <Select name="genre" defaultValue={genre} aria-label="Lọc theo thể loại">
          <option value="">Tất cả thể loại</option>
          {LITERARY_GENRES.map((g) => (
            <option key={g} value={g}>{g}</option>
          ))}
        </Select>
        <div className="flex gap-2">
          <Button type="submit" variant="primary" className="flex-1 md:flex-none">
            <Filter /> Lọc
          </Button>
          {(q || category || genre || type !== "ALL") && (
            <Link href="/library" className={buttonClasses({ variant: "ghost", className: "shrink-0" })}>
              Xóa lọc
            </Link>
          )}
        </div>
      </form>

      {/* Materials Grid */}
      {materials.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="Không tìm thấy học liệu phù hợp"
          description="Hãy thử đổi từ khóa hoặc xóa bớt bộ lọc để xem toàn bộ kho học liệu lớp 8."
          action={
            <Link href="/library" className={buttonClasses({ variant: "outline" })}>
              Xem tất cả học liệu
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {materials.map((m) => {
            const Icon = typeIcons[m.type as MaterialType] ?? BookOpen;
            const prog = progressMap.get(m.id);
            const isDone = prog?.status === "COMPLETED";
            return (
              <Link key={m.id} href={`/library/${m.slug}`} className="card card-hover group flex flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <Badge tone={m.type === "VIDEO" ? "orange" : m.type === "EXERCISE" ? "purple" : "blue"}>
                    <Icon /> {MATERIAL_TYPE_LABELS[m.type as MaterialType] ?? m.type}
                  </Badge>
                  <div className="flex items-center gap-1.5 text-muted">
                    {favSet.has(m.id) && <Heart className="size-4 fill-rose text-rose" aria-label="Yêu thích" />}
                    {savedSet.has(m.id) && <Bookmark className="size-4 fill-orange text-orange-600" aria-label="Đã lưu" />}
                    {isDone && <CheckCircle2 className="size-4 text-teal" aria-label="Đã hoàn thành" />}
                  </div>
                </div>
                <p className="mt-3 text-xs font-medium text-orange-700">{m.category.name}</p>
                <h2 className="mt-1 text-xl font-semibold leading-snug text-navy group-hover:text-orange-700">{m.title}</h2>
                <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-muted">{m.summary}</p>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-muted">
                  <div className="flex items-center gap-3">
                    {m.workAuthor && <span className="font-medium text-navy-700">{m.workAuthor}</span>}
                    {m.durationMinutes && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-3.5" /> {m.durationMinutes} phút
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {m.fileKey && <Badge tone="neutral">Có tệp tải</Badge>}
                    {m._count.exercises > 0 && <Badge tone="green">{m._count.exercises} bài tập</Badge>}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
