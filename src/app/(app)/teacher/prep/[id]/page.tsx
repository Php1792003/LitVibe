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

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href={isRecalled ? "/teacher/prep?scope=recalled" : "/teacher/prep"} className={buttonClasses({ variant: "ghost", size: "sm" })}>
          <ArrowLeft /> Về danh sách đề cương
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          {outline.sourceFileKey && (
            <a href={`/api/files/${outline.sourceFileKey}?download=1`} className={buttonClasses({ variant: "outline", size: "sm" })}>
              <Download /> Tải tệp đề cương gốc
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
                className="border-rose/30 text-rose hover:bg-rose/10"
              >
                <Undo2 /> Thu hồi bài đã giao
              </ConfirmSubmit>
            </ActionForm>
          )}
          {canManage && isRecalled && (
            <ActionForm action={restoreOutlineAction}>
              <input type="hidden" name="id" value={outline.id} />
              <SubmitButton variant="primary" size="sm" pendingText="Đang mở lại...">
                <RotateCcw /> Giao lại cho lớp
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
                className="text-rose hover:bg-rose/10"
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

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-paper text-xs uppercase text-muted">
              <tr>
                <th className="px-5 py-3">Học sinh lớp {outline.class.name}</th>
                <th className="px-4 py-3">Trạng thái bài soạn</th>
                <th className="px-4 py-3">Quyền riêng tư & Chia sẻ</th>
                <th className="px-4 py-3">Đánh giá GV / Bạn bè</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {outline.class.students.map((st) => {
                const sub = subByStudent.get(st.id);
                const name = st.profile?.displayName ?? st.fullName;
                return (
                  <tr key={st.id}>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <Avatar name={name} src={st.profile?.avatarUrl} color={st.profile?.avatarColor} size={34} />
                        <div>
                          <p className="font-semibold text-navy">{name}</p>
                          <p className="text-xs text-muted">@{st.username}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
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
                    <td className="px-4 py-3.5 text-xs text-muted">
                      {sub ? (
                        <>
                          <p className="font-medium text-navy">{sub.teacherRating || "Chưa chấm"}</p>
                          <p>{sub._count.peerReviews} nhận xét bạn bè</p>
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      {sub ? (
                        <Link
                          href={`/teacher/prep/${outline.id}/${sub.id}`}
                          className={buttonClasses({ variant: sub.status === "SUBMITTED" ? "primary" : "outline", size: "sm" })}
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
