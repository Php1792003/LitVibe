import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { ArrowLeft, Clock, Download, Eye, FileText, PenTool, User } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser, isStaff } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { MATERIAL_TYPE_LABELS, type MaterialType } from "@/lib/constants";
import { formatBytes, toEmbedUrl } from "@/lib/utils";
import { renderMarkdown } from "@/lib/markdown";
import { MaterialActions } from "./material-actions";
import { ExerciseRunner } from "./exercise-runner";

export default async function MaterialDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const user = await requireUser();
  const { slug } = await params;

  const material = await prisma.learningMaterial.findUnique({
    where: { slug },
    include: {
      category: true,
      exercises: {
        orderBy: { createdAt: "asc" },
        include: {
          attempts: { where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 5 },
        },
      },
    },
  });

  if (!material || (material.status !== "PUBLISHED" && !isStaff(user.role))) notFound();

  // Increment view count non-blocking after response streams; fetch bookmarks, progress & related in ONE batch
  after(async () => {
    await prisma.learningMaterial
      .update({ where: { id: material.id }, data: { viewCount: { increment: 1 } } })
      .catch(() => {});
  });

  const [progress, bookmarks, related] = await Promise.all([
    prisma.studentProgress.upsert({
      where: { userId_materialId: { userId: user.id, materialId: material.id } },
      update: { lastViewedAt: new Date() },
      create: { userId: user.id, materialId: material.id, status: "IN_PROGRESS", percent: 30 },
      select: { status: true, percent: true },
    }),
    prisma.materialBookmark.findMany({
      where: { userId: user.id, materialId: material.id },
      select: { kind: true },
    }),
    prisma.learningMaterial.findMany({
      where: { status: "PUBLISHED", categoryId: material.categoryId, id: { not: material.id } },
      take: 3,
      select: { id: true, slug: true, type: true, title: true, summary: true },
    }),
  ]);

  const embedUrl = toEmbedUrl(material.videoUrl);
  const html = renderMarkdown(material.content);

  return (
    <div className="mx-auto max-w-5xl space-y-6 animate-fade-up">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <Link href="/library" className={buttonClasses({ variant: "ghost", size: "sm", className: "self-start" })}>
          <ArrowLeft /> Quay lại Kho học liệu
        </Link>
        <MaterialActions
          materialId={material.id}
          initialFavorite={bookmarks.some((b) => b.kind === "FAVORITE")}
          initialSaved={bookmarks.some((b) => b.kind === "SAVED")}
          initialCompleted={progress?.status === "COMPLETED"}
        />
      </div>

      {/* Main Editorial Article */}
      <article className="card overflow-hidden">
        <div className="border-b border-line bg-paper p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="navy">{MATERIAL_TYPE_LABELS[material.type as MaterialType] ?? material.type}</Badge>
            <Badge tone="orange">{material.category.name}</Badge>
            {material.genre && <Badge tone="outline">{material.genre}</Badge>}
          </div>
          <h1 className="mt-4 text-3xl font-semibold leading-tight text-navy sm:text-4xl">{material.title}</h1>
          <p className="mt-3 text-base leading-relaxed text-muted">{material.summary}</p>
          <div className="mt-5 flex flex-wrap items-center gap-5 text-xs text-muted">
            {material.workAuthor && (
              <span className="inline-flex items-center gap-1.5 font-medium text-navy">
                <User className="size-3.5" /> {material.workAuthor}
              </span>
            )}
            {material.durationMinutes && (
              <span className="inline-flex items-center gap-1.5">
                <Clock className="size-3.5" /> Thời lượng đọc/xem: {material.durationMinutes} phút
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <Eye className="size-3.5" /> {material.viewCount + 1} lượt xem
            </span>
          </div>

          {material.fileKey && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white p-4">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-lg bg-orange-50 text-orange-700">
                  <FileText className="size-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-navy">{material.fileName ?? "Tài liệu đính kèm"}</p>
                  {material.fileSize && <p className="text-xs text-muted">Dung lượng: {formatBytes(material.fileSize)}</p>}
                </div>
              </div>
              <a
                href={`/api/files/${material.fileKey}?download=1`}
                className={buttonClasses({ variant: "primary", size: "sm", className: "w-full sm:w-auto" })}
              >
                <Download /> Tải tài liệu
              </a>
            </div>
          )}
        </div>

        {/* Embedded Video Player */}
        {embedUrl && (
          <div className="bg-navy-900 p-4 sm:p-6">
            <div className="mx-auto aspect-video max-w-4xl overflow-hidden rounded-xl shadow-lg">
              <iframe
                src={embedUrl}
                title={material.title}
                className="size-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        )}

        {/* Content Body */}
        <div className="p-6 sm:p-10">
          <div className="prose-lit max-w-none" dangerouslySetInnerHTML={{ __html: html }} />
          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-cream/70 p-5">
            <div>
              <p className="text-sm font-semibold text-navy">Bạn có cảm hứng sau khi đọc học liệu này?</p>
              <p className="text-xs text-muted">Mở Xưởng sáng tác để viết bài cảm nhận hoặc ghi nhanh vào Sổ tay ý tưởng.</p>
            </div>
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
              <Link href={`/studio/new?topic=${encodeURIComponent(material.title)}`} className={buttonClasses({ variant: "primary", size: "sm", className: "w-full sm:w-auto" })}>
                <PenTool /> Viết bài cảm nhận
              </Link>
              <Link href={`/discover?q=${encodeURIComponent(material.workAuthor || material.genre || "")}`} className={buttonClasses({ variant: "outline", size: "sm", className: "w-full sm:w-auto" })}>
                Khám phá ý tưởng liên quan
              </Link>
            </div>
          </div>
        </div>
      </article>

      {/* Interactive Exercises */}
      {material.exercises.length > 0 && (
        <section className="space-y-4">
          <p className="eyebrow">Thực hành & Tự đánh giá</p>
          {material.exercises.map((ex) => (
            <ExerciseRunner
              key={ex.id}
              exercise={ex}
              attempts={ex.attempts.map((a) => ({
                id: a.id,
                score: a.score,
                essayAnswer: a.essayAnswer,
                answers: a.answers,
                createdAt: a.createdAt.toISOString(),
              }))}
            />
          ))}
        </section>
      )}

      {/* Related Materials */}
      {related.length > 0 && (
        <section>
          <p className="eyebrow mb-3">Cùng chủ đề · {material.category.name}</p>
          <div className="grid gap-4 md:grid-cols-3">
            {related.map((r) => (
              <Link key={r.id} href={`/library/${r.slug}`} className="card card-hover p-4">
                <Badge tone="blue">{MATERIAL_TYPE_LABELS[r.type as MaterialType] ?? r.type}</Badge>
                <h3 className="mt-2 text-base font-semibold text-navy">{r.title}</h3>
                <p className="mt-1 line-clamp-2 text-xs text-muted">{r.summary}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
