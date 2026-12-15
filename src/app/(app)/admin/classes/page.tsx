import type { Metadata } from "next";
import { Plus, Trash2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { ActionForm, FormFieldError } from "@/components/action-form";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select } from "@/components/ui/form";
import { ConfirmSubmit, SubmitButton } from "@/components/ui/client";
import { createClassAction, deleteClassAction, updateClassAction } from "@/actions/admin";

export const metadata: Metadata = { title: "Quản lý Lớp học" };

export default async function AdminClassesPage() {
  await requireUser(["ADMIN"]);
  const [classes, teachers] = await Promise.all([
    prisma.class.findMany({
      orderBy: { name: "asc" },
      include: {
        homeroomTeacher: true,
        _count: { select: { students: true, studyOutlines: true } },
      },
    }),
    prisma.user.findMany({ where: { role: { key: "TEACHER" }, status: "ACTIVE" }, orderBy: { fullName: "asc" } }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Quản trị · Tổ chức lớp học"
        title="Quản lý lớp khối 8"
        description="Tạo lớp học, sửa tên/mã tham gia, phân công giáo viên phụ trách hoặc xóa lớp đã tạo nhầm."
      />

      <div className="grid gap-6 lg:grid-cols-[0.95fr_1.45fr]">
        <Card className="h-fit p-6">
          <h2 className="text-lg font-semibold text-navy">Thêm lớp học mới</h2>
          <ActionForm action={createClassAction} resetOnSuccess className="mt-4 space-y-4">
            <Field label="Tên lớp" required>
              <Input name="name" placeholder="VD: 8A3" required minLength={2} maxLength={30} />
              <FormFieldError name="name" />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Năm học" required>
                <Input
                  name="schoolYear"
                  defaultValue="2025-2026"
                  required
                  pattern="\d{4}-\d{4}"
                  data-pattern-msg="Định dạng YYYY-YYYY (VD: 2025-2026)"
                />
                <FormFieldError name="schoolYear" />
              </Field>
              <Field label="Mã tham gia (join code)" required>
                <Input
                  name="joinCode"
                  placeholder="VAN8A3"
                  className="uppercase"
                  required
                  minLength={4}
                  maxLength={16}
                  pattern="[A-Za-z0-9]{4,16}"
                  data-pattern-msg="4–16 chữ cái hoặc số, không dấu cách"
                />
                <FormFieldError name="joinCode" />
              </Field>
            </div>
            <Field label="Giáo viên phụ trách">
              <Select name="homeroomTeacherId" defaultValue="">
                <option value="">Chưa phân công</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>{t.fullName}</option>
                ))}
              </Select>
            </Field>
            <SubmitButton className="w-full" pendingText="Đang tạo lớp..."><Plus /> Tạo lớp học</SubmitButton>
          </ActionForm>
        </Card>

        <div className="space-y-3.5">
          {classes.length === 0 ? (
            <EmptyState
              title="Chưa có lớp học nào"
              description="Hãy tạo lớp học đầu tiên ở khung bên trái để học sinh có thể tham gia."
            />
          ) : (
            classes.map((c) => {
              return (
                <Card key={c.id} className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-xl font-semibold text-navy">Lớp {c.name}</h3>
                        <Badge tone="blue">{c._count.students} học sinh</Badge>
                        {c._count.studyOutlines > 0 && (
                          <Badge tone="orange">{c._count.studyOutlines} đề cương</Badge>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-muted">Năm học {c.schoolYear}</p>
                    </div>

                    <ActionForm action={deleteClassAction}>
                      <input type="hidden" name="id" value={c.id} />
                      <ConfirmSubmit
                        variant="ghost"
                        size="sm"
                        tone="danger"
                        confirmTitle="Xóa lớp học"
                        confirmText="Xóa lớp học"
                        targetLabel={`Lớp ${c.name} (${c.schoolYear})`}
                        targetMeta={`Mã lớp: ${c.joinCode} · ${c._count.students} học sinh · ${c._count.studyOutlines} đề cương`}
                        message="Bạn chắc chắn muốn xóa lớp học này khỏi hệ thống?"
                        note={
                          c._count.students > 0 || c._count.studyOutlines > 0
                            ? "Tài khoản học sinh vẫn được giữ nguyên (chuyển về Chưa phân lớp). Các đề cương gắn với lớp này sẽ bị xóa vĩnh viễn."
                            : "Thao tác này không thể hoàn tác."
                        }
                        className="text-rose hover:bg-rose/10"
                      >
                        <Trash2 /> Xóa lớp
                      </ConfirmSubmit>
                    </ActionForm>
                  </div>

                  <ActionForm action={updateClassAction} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[110px_110px_120px_1fr_auto] lg:items-start">
                    <input type="hidden" name="id" value={c.id} />
                    <Field label="Tên lớp" required>
                      <Input name="name" defaultValue={c.name} className="h-9 text-xs font-semibold" required minLength={2} maxLength={30} />
                      <FormFieldError name="name" />
                    </Field>
                    <Field label="Năm học" required>
                      <Input
                        name="schoolYear"
                        defaultValue={c.schoolYear}
                        className="h-9 text-xs"
                        required
                        pattern="\d{4}-\d{4}"
                        data-pattern-msg="VD: 2025-2026"
                      />
                      <FormFieldError name="schoolYear" />
                    </Field>
                    <Field label="Mã tham gia" required>
                      <Input
                        name="joinCode"
                        defaultValue={c.joinCode}
                        className="h-9 uppercase text-xs font-semibold"
                        required
                        minLength={4}
                        maxLength={16}
                        pattern="[A-Za-z0-9]{4,16}"
                        data-pattern-msg="4–16 chữ/số"
                      />
                      <FormFieldError name="joinCode" />
                    </Field>
                    <Field label="Giáo viên phụ trách">
                      <Select name="homeroomTeacherId" defaultValue={c.homeroomTeacherId ?? ""} className="h-9 text-xs">
                        <option value="">Chưa phân công</option>
                        {teachers.map((t) => (
                          <option key={t.id} value={t.id}>{t.fullName}</option>
                        ))}
                      </Select>
                    </Field>
                    <div className="lg:pt-6">
                      <SubmitButton size="sm" variant="outline" pendingText="Đang lưu..." className="w-full lg:w-auto">Cập nhật</SubmitButton>
                    </div>
                  </ActionForm>
                </Card>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
