import Link from "next/link";
import type { Metadata } from "next";
import { Edit, ExternalLink, Plus, Trash2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Card, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { ConfirmSubmit } from "@/components/ui/client";
import { MATERIAL_TYPE_LABELS, type MaterialType } from "@/lib/constants";
import { formatDate } from "@/lib/utils";
import { deleteMaterialAction } from "@/actions/teacher";

export const metadata: Metadata = { title: "Quản lý học liệu" };

export default async function TeacherMaterialsPage() {
  await requireUser(["TEACHER", "ADMIN"]);
  const materials = await prisma.learningMaterial.findMany({
    orderBy: [{ category: { order: "asc" } }, { updatedAt: "desc" }],
    include: { category: true, _count: { select: { exercises: true, progress: true } } },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Giáo viên · Kho học liệu số"
        title="Quản lý bài học & học liệu"
        description="Thêm mới, cập nhật nội dung, đính kèm tài liệu, video bài giảng và bài luyện tập cho học sinh lớp 8."
        actions={
          <Link href="/teacher/materials/new" className={buttonClasses()}>
            <Plus /> Thêm học liệu mới
          </Link>
        }
      />

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-paper text-xs uppercase text-muted">
              <tr>
                <th className="px-5 py-3">Tiêu đề học liệu</th>
                <th className="px-4 py-3">Loại & Chủ đề</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3">Bài tập / Lượt học</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {materials.map((m) => (
                <tr key={m.id}>
                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-navy">{m.title}</p>
                    <p className="text-xs text-muted">Cập nhật {formatDate(m.updatedAt)} · {m.viewCount} lượt xem</p>
                  </td>
                  <td className="px-4 py-3.5">
                    <Badge tone="blue">{MATERIAL_TYPE_LABELS[m.type as MaterialType] ?? m.type}</Badge>
                    <p className="mt-1 text-xs text-muted">{m.category.name}</p>
                  </td>
                  <td className="px-4 py-3.5">
                    <Badge tone={m.status === "PUBLISHED" ? "green" : "neutral"}>
                      {m.status === "PUBLISHED" ? "Công khai" : "Bản nháp"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-muted">
                    {m._count.exercises} bài tập · {m._count.progress} HS đã mở
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Link href={`/library/${m.slug}`} className={buttonClasses({ variant: "ghost", size: "sm" })} title="Xem trang học liệu">
                        <ExternalLink />
                      </Link>
                      <Link href={`/teacher/materials/${m.id}/edit`} className={buttonClasses({ variant: "outline", size: "sm" })}>
                        <Edit /> Sửa
                      </Link>
                      <form action={deleteMaterialAction}>
                        <input type="hidden" name="id" value={m.id} />
                        <ConfirmSubmit variant="ghost" size="sm" className="text-rose hover:bg-rose/10" message={`Xóa vĩnh viễn học liệu "${m.title}"?`}>
                          <Trash2 />
                        </ConfirmSubmit>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
