import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, Calendar, FileSpreadsheet, Plus, RotateCcw, Trash2, Undo2, Users } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { ActionForm } from "@/components/action-form";
import { Card, EmptyState, LinkTabs, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { ConfirmSubmit, SubmitButton } from "@/components/ui/client";
import { formatDate } from "@/lib/utils";
import { deleteOutlineAction, recallOutlineAction, restoreOutlineAction } from "@/actions/prep";

export const metadata: Metadata = { title: "Quản lý Đề cương & Bài soạn" };

export default async function TeacherPrepListPage({ searchParams }: { searchParams: Promise<{ scope?: string }> }) {
  const user = await requireUser(["TEACHER", "ADMIN"]);
  const { scope = "mine" } = await searchParams;
  const activeScope = scope === "all" || scope === "recalled" ? scope : "mine";

  const teacherOwnedFilter =
    user.role === "TEACHER"
      ? { OR: [{ assignedTeacherId: user.id }, { createdById: user.id }, { class: { homeroomTeacherId: user.id } }] }
      : {};

  const where =
    activeScope === "recalled"
      ? { status: "RECALLED", ...teacherOwnedFilter }
      : activeScope === "mine" && user.role === "TEACHER"
        ? { status: "OPEN", ...teacherOwnedFilter }
        : { status: "OPEN" };

  const [outlines, mineCount, allCount, recalledCount] = await Promise.all([
    prisma.studyOutline.findMany({
      where,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        lessonPeriod: true,
        description: true,
        dueDate: true,
        status: true,
        assignedTeacherId: true,
        createdById: true,
        class: {
          select: {
            name: true,
            homeroomTeacherId: true,
            _count: { select: { students: true } },
          },
        },
        assignedTeacher: {
          select: {
            fullName: true,
            profile: { select: { displayName: true } },
          },
        },
        submissions: { select: { status: true, visibility: true } },
      },
    }),
    prisma.studyOutline.count({
      where: { status: "OPEN", ...(user.role === "TEACHER" ? teacherOwnedFilter : {}) },
    }),
    prisma.studyOutline.count({ where: { status: "OPEN" } }),
    prisma.studyOutline.count({ where: { status: "RECALLED", ...teacherOwnedFilter } }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Giáo viên · Soạn bài theo đề cương AI"
        title="Đề cương & Bài soạn của học sinh"
        description="Upload đề cương, tick chọn giao cho một hoặc nhiều lớp bạn giảng dạy, nhận xét bài soạn, phân quyền đánh giá chéo và thu hồi bài đã giao nhầm bất cứ lúc nào."
        actions={
          <Link href="/prep/new" className={buttonClasses({ variant: "primary" })}>
            <Plus /> Upload & Giao đề cương mới
          </Link>
        }
      />

      <LinkTabs
        active={activeScope}
        tabs={[
          { key: "mine", label: "Tiết tôi phụ trách", count: mineCount, href: "/teacher/prep?scope=mine" },
          { key: "all", label: "Tất cả đang mở", count: allCount, href: "/teacher/prep?scope=all" },
          { key: "recalled", label: "Đã thu hồi", count: recalledCount, href: "/teacher/prep?scope=recalled" },
        ]}
      />

      {outlines.length === 0 ? (
        <EmptyState
          icon={FileSpreadsheet}
          title={activeScope === "recalled" ? "Không có đề cương nào bị thu hồi" : "Chưa có đề cương nào đang mở"}
          description={
            activeScope === "recalled"
              ? "Các bài soạn giao nhầm được giáo viên thu hồi sẽ nằm an toàn ở mục này để bạn giao lại hoặc xóa vĩnh viễn."
              : "Nhấn Upload & Giao đề cương mới để AI sinh form trả lời câu hỏi cho các lớp bạn giảng dạy."
          }
          action={
            activeScope !== "recalled" ? (
              <Link href="/prep/new" className={buttonClasses()}>
                <Plus /> Upload đề cương đầu tiên
              </Link>
            ) : null
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {outlines.map((ol) => {
            const submitted = ol.submissions.filter((s) => s.status === "SUBMITTED").length;
            const reviewed = ol.submissions.filter((s) => s.status === "REVIEWED").length;
            const shared = ol.submissions.filter((s) => s.visibility === "CLASS_SHARED").length;
            const totalStudents = ol.class._count.students;
            const teacherName = ol.assignedTeacher.profile?.displayName ?? ol.assignedTeacher.fullName;
            const isRecalled = ol.status === "RECALLED";
            const canManage =
              user.role === "ADMIN" ||
              ol.assignedTeacherId === user.id ||
              ol.createdById === user.id ||
              ol.class.homeroomTeacherId === user.id;

            return (
              <Card key={ol.id} className={`flex flex-col p-6 ${isRecalled ? "border-rose/25 bg-paper/70" : ""}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone="navy">Lớp {ol.class.name}</Badge>
                    {isRecalled ? (
                      <Badge tone="red">Đã thu hồi</Badge>
                    ) : (
                      <>
                        {submitted > 0 && <Badge tone="orange">{submitted} chờ nhận xét</Badge>}
                        {reviewed > 0 && <Badge tone="green">{reviewed} đã nhận xét</Badge>}
                      </>
                    )}
                  </div>
                  {!isRecalled && shared > 0 && <Badge tone="purple">{shared} bài chia sẻ lớp</Badge>}
                </div>

                <h2 className="mt-3 text-xl font-semibold text-navy">{ol.title}</h2>
                {ol.lessonPeriod && <p className="mt-1 text-xs font-semibold text-orange-700">{ol.lessonPeriod}</p>}
                {ol.description && <p className="mt-2 flex-1 text-sm text-muted">{ol.description}</p>}

                <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-line pt-3.5 text-xs text-muted">
                  <span className="inline-flex items-center gap-1">
                    <Users className="size-3.5" /> Đã nộp: <b className="text-navy">{submitted + reviewed}/{totalStudents}</b> HS
                  </span>
                  <span>Phụ trách: <b className="text-navy">{teacherName}</b></span>
                  {ol.dueDate && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="size-3.5" /> Hạn: {formatDate(ol.dueDate)}
                    </span>
                  )}
                </div>

                <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                  {isRecalled ? (
                    <>
                      {canManage && (
                        <ActionForm action={restoreOutlineAction} className="w-full sm:w-auto">
                          <input type="hidden" name="id" value={ol.id} />
                          <SubmitButton variant="primary" size="sm" pendingText="Đang mở lại..." className="w-full sm:w-auto">
                            <RotateCcw /> Giao lại cho lớp
                          </SubmitButton>
                        </ActionForm>
                      )}
                      <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center sm:gap-1.5 [&>form]:w-full sm:[&>form]:w-auto">
                        <Link href={`/teacher/prep/${ol.id}`} className={buttonClasses({ variant: "outline", size: "sm", className: "w-full sm:w-auto" })}>
                          Chi tiết
                        </Link>
                        {canManage && (
                          <form action={deleteOutlineAction}>
                            <input type="hidden" name="id" value={ol.id} />
                            <ConfirmSubmit
                              variant="ghost"
                              size="sm"
                              tone="danger"
                              confirmTitle="Xóa vĩnh viễn đề cương"
                              confirmText="Xóa vĩnh viễn"
                              targetLabel={ol.title}
                              targetMeta={`Lớp ${ol.class.name}${ol.lessonPeriod ? ` · ${ol.lessonPeriod}` : ""} · ${submitted + reviewed} bài nộp`}
                              message="Toàn bộ form câu hỏi và các bài soạn của học sinh thuộc đề cương này sẽ bị xóa khỏi hệ thống."
                              note="Dữ liệu đã xóa sẽ không thể khôi phục lại."
                              className="w-full border border-rose/20 text-rose hover:bg-rose/10 sm:w-auto sm:border-0"
                            >
                              <Trash2 /> Xóa hẳn
                            </ConfirmSubmit>
                          </form>
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      <Link href={`/teacher/prep/${ol.id}`} className={buttonClasses({ variant: "primary", size: "sm", className: "w-full sm:w-auto" })}>
                        Xem bài soạn của học sinh <ArrowRight />
                      </Link>
                      <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center sm:gap-1 [&>form]:w-full sm:[&>form]:w-auto">
                        <Link href={`/prep/${ol.id}`} className={buttonClasses({ variant: "outline", size: "sm", className: "w-full sm:w-auto sm:border-0 sm:bg-transparent sm:hover:bg-navy-50" })}>
                          Xem Form
                        </Link>
                        {canManage && (
                          <ActionForm action={recallOutlineAction}>
                            <input type="hidden" name="id" value={ol.id} />
                            <ConfirmSubmit
                              variant="ghost"
                              size="sm"
                              tone="warning"
                              confirmTitle="Thu hồi bài tập đã giao"
                              confirmText="Thu hồi bài tập"
                              targetLabel={ol.title}
                              targetMeta={`Lớp ${ol.class.name}${ol.lessonPeriod ? ` · ${ol.lessonPeriod}` : ""}`}
                              message="Bài soạn sẽ lập tức được ẩn khỏi danh sách của học sinh và gửi thông báo thu hồi tới cả lớp."
                              note="Đề cương vẫn được lưu an toàn trong mục Đã thu hồi để bạn mở lại hoặc xóa hẳn bất cứ lúc nào."
                              className="w-full border border-rose/20 text-rose hover:bg-rose/10 sm:w-auto sm:border-0"
                            >
                              <Undo2 /> Thu hồi
                            </ConfirmSubmit>
                          </ActionForm>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
