import type { Metadata } from "next";
import { Plus, Trash2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { ActionForm, FormFieldError } from "@/components/action-form";
import { Card, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { ConfirmSubmit, SubmitButton } from "@/components/ui/client";
import { createCategoryAction, deleteCategoryAction } from "@/actions/admin";

export const metadata: Metadata = { title: "Danh mục học liệu" };

export default async function AdminCategoriesPage() {
  await requireUser(["ADMIN"]);
  const categories = await prisma.learningCategory.findMany({
    orderBy: { order: "asc" },
    include: { _count: { select: { materials: true } } },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Quản trị · Kho học liệu số"
        title="Danh mục bài học & chủ đề"
        description="Tổ chức các đơn vị bài học và chủ đề chuyên sâu cho chương trình Ngữ văn lớp 8."
      />

      <div className="grid gap-6 lg:grid-cols-[0.95fr_1.45fr]">
        <Card className="h-fit p-6">
          <h2 className="text-lg font-semibold text-navy">Thêm danh mục mới</h2>
          <ActionForm action={createCategoryAction} resetOnSuccess className="mt-4 space-y-4">
            <Field label="Tên danh mục / bài học" required>
              <Input name="name" placeholder="VD: Bài 6: Chân dung cuộc sống" required minLength={2} maxLength={120} />
              <FormFieldError name="name" />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Phân loại">
                <Select name="kind" defaultValue="UNIT">
                  <option value="UNIT">Bài học (SGK)</option>
                  <option value="TOPIC">Chủ đề mở rộng</option>
                </Select>
              </Field>
              <Field label="Thứ tự hiển thị" required>
                <Input name="order" type="number" min={0} max={999} defaultValue={categories.length + 1} required />
                <FormFieldError name="order" />
              </Field>
            </div>
            <Field label="Mô tả ngắn">
              <Textarea name="description" rows={2} maxLength={300} placeholder="Khái quát nội dung kiến thức..." />
              <FormFieldError name="description" />
            </Field>
            <SubmitButton className="w-full"><Plus /> Thêm danh mục</SubmitButton>
          </ActionForm>
        </Card>

        <Card className="divide-y divide-line overflow-hidden">
          {categories.map((c) => (
            <div key={c.id} className="flex items-start justify-between gap-4 p-5">
              <div>
                <div className="flex items-center gap-2">
                  <Badge tone={c.kind === "UNIT" ? "blue" : "orange"}>{c.kind === "UNIT" ? "Bài học" : "Chủ đề"}</Badge>
                  <span className="text-xs text-muted">Thứ tự #{c.order} · {c._count.materials} học liệu</span>
                </div>
                <h3 className="mt-1.5 text-lg font-semibold text-navy">{c.name}</h3>
                {c.description && <p className="mt-1 text-xs text-muted">{c.description}</p>}
              </div>
              {c._count.materials === 0 && (
                <form action={deleteCategoryAction}>
                  <input type="hidden" name="id" value={c.id} />
                  <ConfirmSubmit variant="ghost" size="icon" className="size-8 text-rose" message={`Xóa danh mục "${c.name}"?`}>
                    <Trash2 className="size-4" />
                  </ConfirmSubmit>
                </form>
              )}
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}
