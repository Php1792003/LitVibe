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
    select: {
      id: true,
      slug: true,
      title: true,
      type: true,
      status: true,
      viewCount: true,
      updatedAt: true,
      category: { select: { name: true } },
      _count: { select: { exercises: true, progress: true } },
    },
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

      {/* Mobile Card View (< md) */}
      <div className="space-y-3 md:hidden">
        {materials.map((m) => (
          <Card key={m.id} className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge tone="blue">{MATERIAL_TYPE_LABELS[m.type as MaterialType] ?? m.type}</Badge>
              <Badge tone={m.status === "PUBLISHED" ? "green" : "neutral"}>
                {m.status === "PUBLISHED" ? "Công khai" : "Bản nháp"}
              </Badge>
            </div>
            <h2 className="mt-2.5 text-base font-semibold leading-snug text-navy">{m.title}</h2>
            <p className="mt-1 text-xs font-medium text-orange-700">{m.category.name}</p>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 rounded-xl border border-line/80 bg-paper px-3 py-2 text-xs text-muted">
              <span>Cập nhật {formatDate(m.updatedAt)}</span>
              <span>{m.viewCount} lượt xem</span>
              <span>{m._count.exercises} bài tập</span>
              <span>{m._count.progress} HS đã mở</span>
            </div>
            <div className="mt-3 grid grid-cols-[1fr_1fr_auto] gap-2">
              <Link href={`/library/${m.slug}`} className={buttonClasses({ variant: "outline", size: "sm", className: "w-full whitespace-nowrap" })}>
                <ExternalLink /> Xem
              </Link>
              <Link href={`/teacher/materials/${m.id}/edit`} className={buttonClasses({ variant: "primary", size: "sm", className: "w-full whitespace-nowrap" })}>
                <Edit /> Chỉnh sửa
              </Link>
              <form action={deleteMaterialAction}>
                <input type="hidden" name="id" value={m.id} />
                <ConfirmSubmit
                  variant="ghost"
                  size="sm"
                  className="border border-rose/20 px-2.5 text-rose hover:bg-rose/10"
                  message={`Xóa vĩnh viễn học liệu "${m.title}"?`}
                >
                  <Trash2 />
                </ConfirmSubmit>
              </form>
            </div>
          </Card>
        ))}
      </div>

      {/* Desktop Data Table (>= md) */}
      <Card className="hidden overflow-hidden md:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-line bg-paper text-[11px] font-semibold uppercase tracking-wider text-muted">
              <tr>
                <th className="whitespace-nowrap px-5 py-3.5">Tiêu đề học liệu</th>
                <th className="whitespace-nowrap px-4 py-3.5">Loại & Chủ đề</th>
                <th className="whitespace-nowrap px-4 py-3.5">Trạng thái</th>
                <th className="whitespace-nowrap px-4 py-3.5">Bài tập / Lượt học</th>
                <th className="whitespace-nowrap px-5 py-3.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {materials.map((m) => (
                <tr key={m.id} className="transition-colors hover:bg-paper/60">
                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-navy">{m.title}</p>
                    <p className="text-xs text-muted">Cập nhật {formatDate(m.updatedAt)} · {m.viewCount} lượt xem</p>
                  </td>
                  <td className="px-4 py-3.5">
                    <Badge tone="blue">{MATERIAL_TYPE_LABELS[m.type as MaterialType] ?? m.type}</Badge>
                    <p className="mt-1 text-xs text-muted">{m.category.name}</p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5">
                    <Badge tone={m.status === "PUBLISHED" ? "green" : "neutral"}>
                      {m.status === "PUBLISHED" ? "Công khai" : "Bản nháp"}
                    </Badge>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-xs text-muted">
                    {m._count.exercises} bài tập · {m._count.progress} HS đã mở
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Link href={`/library/${m.slug}`} className={buttonClasses({ variant: "ghost", size: "sm" })} title="Xem trang học liệu">
                        <ExternalLink />
                      </Link>
                      <Link href={`/teacher/materials/${m.id}/edit`} className={buttonClasses({ variant: "outline", size: "sm", className: "whitespace-nowrap" })}>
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
