import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertCircle, ArrowLeft, ArrowRight, Download, Globe2, Lock, RotateCcw, Trash2, Undo2, UserCheck } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { ActionForm } from "@/components/action-form";
import { Avatar, Card, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { ConfirmSubmit, SubmitButton } from "@/components/ui/client";
import { PREP_STATUS_LABELS } from "@/lib/constants";
import type { PrepQuestion } from "@/lib/outline-ai";
import { timeAgo } from "@/lib/utils";
import { deleteOutlineAction, recallOutlineAction, restoreOutlineAction } from "@/actions/prep";
import { OutlineQuestionsModal } from "./outline-questions-modal";

export default async function TeacherOutlineDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser(["TEACHER", "ADMIN"]);
  const { id } = await params;

  const outline = await prisma.studyOutline.findUnique({
    where: { id },
    include: {
      class: {
        include: {
          students: {
            where: { role: { key: "STUDENT" } },
            orderBy: { fullName: "asc" },
            include: { profile: true },
          },
        },
      },
      assignedTeacher: { include: { profile: true } },
      submissions: {
        include: {
          _count: { select: { peerPermissions: true, peerReviews: true } },
        },
      },
    },
  });
  if (!outline) notFound();

  const subByStudent = new Map(outline.submissions.map((s) => [s.studentId, s]));
  const teacherName = outline.assignedTeacher.profile?.displayName ?? outline.assignedTeacher.fullName;
  const isRecalled = outline.status === "RECALLED";
  const parsedQuestions: PrepQuestion[] = JSON.parse(outline.questions || "[]");
  const canManage =
    user.role === "ADMIN" ||
    outline.assignedTeacherId === user.id ||
    outline.createdById === user.id ||
    outline.class.homeroomTeacherId === user.id;

  const totalStudents = outline.class.students.length;
  const submittedCount = outline.submissions.filter((s) => s.status === "SUBMITTED").length;
  const reviewedCount = outline.submissions.filter((s) => s.status === "REVIEWED").length;
  const sharedCount = outline.submissions.filter((s) => s.visibility === "CLASS_SHARED").length;

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <Link href={isRecalled ? "/teacher/prep?scope=recalled" : "/teacher/prep"} className={buttonClasses({ variant: "ghost", size: "sm", className: "self-start" })}>
          <ArrowLeft /> Về danh sách đề cương
        </Link>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center [&>form]:w-full sm:[&>form]:w-auto">
          {outline.sourceFileKey && (
            <a href={`/api/files/${outline.sourceFileKey}?download=1`} className={buttonClasses({ variant: "outline", size: "sm", className: "w-full sm:w-auto" })}>
              <Download /> Tải đề cương gốc
            </a>
          )}
          {canManage && <OutlineQuestionsModal outlineId={outline.id} initialQuestions={parsedQuestions} />}
          {canManage && !isRecalled && (
            <ActionForm action={recallOutlineAction}>
              <input type="hidden" name="id" value={outline.id} />
              <ConfirmSubmit
                variant="outline"
                size="sm"
                tone="warning"
                confirmTitle="Thu hồi đề cương đã giao"
                confirmText="Thu hồi bài tập"
                targetLabel={outline.title}
                targetMeta={`Lớp ${outline.class.name}${outline.lessonPeriod ? ` · ${outline.lessonPeriod}` : ""}`}
                message="Đề cương sẽ lập tức được ẩn khỏi học sinh và gửi thông báo thu hồi tới cả lớp."
                note="Bạn vẫn có thể mở lại đề cương này hoặc xóa vĩnh viễn trong mục Đã thu hồi."
                className="w-full border-rose/30 text-rose hover:bg-rose/10 sm:w-auto"
              >
                <Undo2 /> Thu hồi bài
              </ConfirmSubmit>
            </ActionForm>
          )}
          {canManage && isRecalled && (
            <ActionForm action={restoreOutlineAction}>
              <input type="hidden" name="id" value={outline.id} />
              <SubmitButton variant="primary" size="sm" pendingText="Đang mở lại..." className="w-full sm:w-auto">
                <RotateCcw /> Giao lại lớp
              </SubmitButton>
            </ActionForm>
          )}
          {canManage && (
            <form action={deleteOutlineAction}>
              <input type="hidden" name="id" value={outline.id} />
              <ConfirmSubmit
                variant="ghost"
                size="sm"
                tone="danger"
                confirmTitle="Xóa vĩnh viễn đề cương"
                confirmText="Xóa vĩnh viễn"
                targetLabel={outline.title}
                targetMeta={`Lớp ${outline.class.name} · ${outline.submissions.length} bài soạn`}
                message="Toàn bộ câu hỏi và bài soạn học sinh đã nộp cho đề cương này sẽ bị xóa hoàn toàn."
                note="Thao tác này không thể hoàn tác sau khi xác nhận."
                className="w-full border border-rose/20 text-rose hover:bg-rose/10 sm:w-auto sm:border-0"
              >
                <Trash2 /> Xóa vĩnh viễn
              </ConfirmSubmit>
            </form>
          )}
        </div>
      </div>

      {isRecalled && (
        <div className="flex items-center gap-3 rounded-xl border border-rose/30 bg-rose/8 px-4 py-3 text-sm text-rose">
          <AlertCircle className="size-4 shrink-0" />
          <span>
            Đề cương này <b>đã được thu hồi</b> — học sinh lớp {outline.class.name} hiện không thấy bài tập này. Bạn có thể bấm <b>Giao lại cho lớp</b> nếu muốn mở lại, hoặc <b>Xóa vĩnh viễn</b>.
          </span>
        </div>
      )}

      <PageHeader
        eyebrow={`Lớp ${outline.class.name} · GV phụ trách: ${teacherName}`}
        title={outline.title}
        description={outline.lessonPeriod ? `${outline.lessonPeriod}${outline.description ? ` — ${outline.description}` : ""}` : outline.description ?? undefined}
      />

      {/* Quick Class Submission Overview */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
        <div className="rounded-xl border border-line bg-white px-4 py-3 shadow-xs">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted">Đã nộp bài</p>
          <p className="mt-1 font-display text-2xl font-semibold text-navy">
            {submittedCount + reviewedCount}
            <span className="text-sm font-normal text-muted">/{totalStudents}</span>
          </p>
        </div>
        <div className="rounded-xl border border-line bg-white px-4 py-3 shadow-xs">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted">Chờ nhận xét</p>
          <p className="mt-1 font-display text-2xl font-semibold text-orange-700">{submittedCount}</p>
        </div>
        <div className="rounded-xl border border-line bg-white px-4 py-3 shadow-xs">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted">Đã nhận xét</p>
          <p className="mt-1 font-display text-2xl font-semibold text-teal">{reviewedCount}</p>
        </div>
        <div className="rounded-xl border border-line bg-white px-4 py-3 shadow-xs">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted">Chia sẻ cả lớp</p>
          <p className="mt-1 font-display text-2xl font-semibold text-plum">{sharedCount}</p>
        </div>
      </div>

      {/* Mobile Executive Card List (< md) */}
      <div className="space-y-3 md:hidden">
        {outline.class.students.length === 0 ? (
          <Card className="p-6 text-center text-sm text-muted">Lớp {outline.class.name} chưa có học sinh nào.</Card>
        ) : (
          outline.class.students.map((st) => {
            const sub = subByStudent.get(st.id);
            const name = st.profile?.displayName ?? st.fullName;
            return (
              <Card key={st.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={name} src={st.profile?.avatarUrl} color={st.profile?.avatarColor} size={40} />
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-semibold text-navy">{name}</p>
                      <p className="truncate text-xs text-muted">
                        @{st.username}
                        {sub?.submittedAt ? ` · Nộp ${timeAgo(sub.submittedAt)}` : ""}
                      </p>
                    </div>
                  </div>
                  {!sub ? (
                    <Badge tone="neutral" className="shrink-0">Chưa bắt đầu</Badge>
                  ) : (
                    <Badge
                      tone={sub.status === "REVIEWED" ? "green" : sub.status === "SUBMITTED" ? "orange" : "neutral"}
                      className="shrink-0"
                    >
                      {sub.status === "REVIEWED" ? "Đã nhận xét" : sub.status === "SUBMITTED" ? "Chờ nhận xét" : "Bản nháp"}
                    </Badge>
                  )}
                </div>

                {sub ? (
                  <>
                    <div className="mt-3.5 grid grid-cols-2 gap-2.5 rounded-xl border border-line/80 bg-paper p-3">
                      <div className="min-w-0 space-y-1">
                        <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">Quyền chia sẻ</p>
                        <div className="flex flex-wrap gap-1">
                          <Badge tone={sub.visibility === "CLASS_SHARED" ? "green" : "outline"}>
                            {sub.visibility === "CLASS_SHARED" ? <><Globe2 /> Chia sẻ lớp</> : <><Lock /> Riêng tư</>}
                          </Badge>
                          {sub._count.peerPermissions > 0 && (
                            <Badge tone="purple">
                              <UserCheck /> {sub._count.peerPermissions} HS chấm chéo
                            </Badge>
                          )}
                        </div>
                      </div>
                      <div className="min-w-0 space-y-0.5 border-l border-line/80 pl-2.5">
                        <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">Đánh giá</p>
                        <p className="text-xs font-semibold text-navy">{sub.teacherRating || "Chưa chấm"}</p>
                        <p className="text-[11.5px] text-muted">{sub._count.peerReviews} nhận xét bạn bè</p>
                      </div>
                    </div>

                    <div className="mt-3">
                      <Link
                        href={`/teacher/prep/${outline.id}/${sub.id}`}
                        className={buttonClasses({
                          variant: sub.status === "SUBMITTED" ? "primary" : "outline",
                          size: "sm",
                          className: "w-full whitespace-nowrap",
                        })}
                      >
                        {sub.status === "SUBMITTED" ? "Nhận xét & Phân quyền" : "Mở bài soạn"} <ArrowRight />
                      </Link>
                    </div>
                  </>
                ) : (
                  <p className="mt-3 border-t border-line/70 pt-2.5 text-xs text-muted">Học sinh chưa mở hoặc chưa nộp bài soạn.</p>
                )}
              </Card>
            );
          })
        )}
      </div>

      {/* Desktop Data Table (>= md) */}
      <Card className="hidden overflow-hidden md:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="border-b border-line bg-paper text-[11px] font-semibold uppercase tracking-wider text-muted">
              <tr>
                <th className="whitespace-nowrap px-5 py-3.5">Học sinh lớp {outline.class.name}</th>
                <th className="whitespace-nowrap px-4 py-3.5">Trạng thái bài soạn</th>
                <th className="whitespace-nowrap px-4 py-3.5">Quyền riêng tư & Chia sẻ</th>
                <th className="whitespace-nowrap px-4 py-3.5">Đánh giá GV / Bạn bè</th>
                <th className="whitespace-nowrap px-5 py-3.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {outline.class.students.map((st) => {
                const sub = subByStudent.get(st.id);
                const name = st.profile?.displayName ?? st.fullName;
                return (
                  <tr key={st.id} className="transition-colors hover:bg-paper/60">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <Avatar name={name} src={st.profile?.avatarUrl} color={st.profile?.avatarColor} size={34} />
                        <div className="min-w-0">
                          <p className="font-semibold text-navy">{name}</p>
                          <p className="text-xs text-muted">@{st.username}</p>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      {!sub ? (
                        <Badge tone="neutral">Chưa bắt đầu</Badge>
                      ) : (
                        <div>
                          <Badge tone={sub.status === "REVIEWED" ? "green" : sub.status === "SUBMITTED" ? "orange" : "neutral"}>
                            {PREP_STATUS_LABELS[sub.status] ?? sub.status}
                          </Badge>
                          {sub.submittedAt && <p className="mt-1 text-[11px] text-muted">Nộp {timeAgo(sub.submittedAt)}</p>}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      {!sub ? (
                        <span className="text-xs text-muted">—</span>
                      ) : (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge tone={sub.visibility === "CLASS_SHARED" ? "green" : "outline"}>
                            {sub.visibility === "CLASS_SHARED" ? <><Globe2 /> Chia sẻ cả lớp</> : <><Lock /> Riêng tư</>}
                          </Badge>
                          {sub._count.peerPermissions > 0 && (
                            <Badge tone="purple">
                              <UserCheck /> {sub._count.peerPermissions} HS được phân quyền
                            </Badge>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs text-muted">
                      {sub ? (
                        <>
                          <p className="font-semibold text-navy">{sub.teacherRating || "Chưa chấm"}</p>
                          <p>{sub._count.peerReviews} nhận xét bạn bè</p>
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right">
                      {sub ? (
                        <Link
                          href={`/teacher/prep/${outline.id}/${sub.id}`}
                          className={buttonClasses({
                            variant: sub.status === "SUBMITTED" ? "primary" : "outline",
                            size: "sm",
                            className: "whitespace-nowrap",
                          })}
                        >
                          {sub.status === "SUBMITTED" ? "Nhận xét & Phân quyền" : "Mở bài soạn"} <ArrowRight />
                        </Link>
                      ) : (
                        <span className="text-xs text-muted">Chưa có bài</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
