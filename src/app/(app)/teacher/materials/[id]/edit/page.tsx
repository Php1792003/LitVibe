import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, Trash2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Card, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { ConfirmSubmit } from "@/components/ui/client";
import { deleteExerciseAction } from "@/actions/teacher";
import { AddExerciseForm, MaterialForm } from "../../material-form";

export const metadata: Metadata = { title: "Chỉnh sửa học liệu" };

export default async function EditMaterialPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser(["TEACHER", "ADMIN"]);
  const { id } = await params;

  const [material, categories] = await Promise.all([
    prisma.learningMaterial.findUnique({ where: { id }, include: { exercises: { include: { _count: { select: { attempts: true } } } } } }),
    prisma.learningCategory.findMany({ orderBy: { order: "asc" }, select: { id: true, name: true } }),
  ]);
  if (!material) notFound();

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Quản lý học liệu"
        title="Chỉnh sửa học liệu & bài tập"
        actions={
          <Link href="/teacher/materials" className={buttonClasses({ variant: "outline" })}>
            <ArrowLeft /> Danh sách học liệu
          </Link>
        }
      />
      <MaterialForm
        categories={categories}
        initial={{
          id: material.id,
          title: material.title,
          summary: material.summary,
          content: material.content,
          type: material.type,
          categoryId: material.categoryId,
          genre: material.genre ?? "",
          workAuthor: material.workAuthor ?? "",
          videoUrl: material.videoUrl ?? "",
          durationMinutes: material.durationMinutes ? String(material.durationMinutes) : "",
          status: material.status,
          fileKey: material.fileKey ?? "",
          fileName: material.fileName ?? "",
          fileSize: material.fileSize ?? 0,
        }}
      />

      {/* Existing Exercises */}
      <div className="space-y-4">
        <h2 className="text-2xl font-semibold text-navy">Bài luyện tập đính kèm ({material.exercises.length})</h2>
        {material.exercises.length > 0 && (
          <div className="grid gap-3 md:grid-cols-2">
            {material.exercises.map((ex) => (
              <Card key={ex.id} className="flex items-start justify-between gap-3 p-4">
                <div>
                  <Badge tone={ex.kind === "QUIZ" ? "orange" : "purple"}>{ex.kind === "QUIZ" ? "Trắc nghiệm" : "Tự luận"}</Badge>
                  <p className="mt-1.5 font-semibold text-navy">{ex.title}</p>
                  <p className="text-xs text-muted">{ex._count.attempts} lượt học sinh làm bài</p>
                </div>
                <form action={deleteExerciseAction}>
                  <input type="hidden" name="id" value={ex.id} />
                  <input type="hidden" name="materialId" value={material.id} />
                  <ConfirmSubmit variant="ghost" size="icon" className="size-8 text-rose" message="Xóa bài tập này?">
                    <Trash2 className="size-4" />
                  </ConfirmSubmit>
                </form>
              </Card>
            ))}
          </div>
        )}
        <AddExerciseForm materialId={material.id} />
      </div>
    </div>
  );
}
