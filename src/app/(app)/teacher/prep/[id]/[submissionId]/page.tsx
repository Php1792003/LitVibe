import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, Globe2, Lock, Star, Trash2, UserCheck, UserPlus } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { ActionForm, FormFieldError } from "@/components/action-form";
import { Avatar, Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/client";
import { PREP_RATINGS, PREP_STATUS_LABELS } from "@/lib/constants";
import type { PrepQuestion } from "@/lib/outline-ai";
import { formatDate, timeAgo } from "@/lib/utils";
import {
  grantPeerPermissionAction,
  reviewPrepSubmissionAction,
  revokePeerPermissionAction,
  updatePrepSharingAction,
} from "@/actions/prep";

export default async function TeacherPrepReviewPage({
  params,
}: {
  params: Promise<{ id: string; submissionId: string }>;
}) {
  await requireUser(["TEACHER", "ADMIN"]);
  const { id, submissionId } = await params;

  const submission = await prisma.prepSubmission.findUnique({
    where: { id: submissionId },
    include: {
      outline: { include: { class: true } },
      student: { include: { profile: true } },
      peerPermissions: {
        orderBy: { createdAt: "desc" },
        include: { reviewer: { include: { profile: true } } },
      },
      peerReviews: {
        orderBy: { createdAt: "desc" },
        include: { reviewer: { include: { profile: true } } },
      },
    },
  });

  if (!submission || submission.outlineId !== id) notFound();

  // Classmates eligible for individual peer-review permission
  const classmates = await prisma.user.findMany({
    where: {
      classId: submission.outline.classId,
      role: { key: "STUDENT" },
      status: "ACTIVE",
      id: { not: submission.studentId },
    },
    orderBy: { fullName: "asc" },
    include: { profile: true },
  });

  const questions: PrepQuestion[] = JSON.parse(submission.outline.questions || "[]");
  const answers: Record<string, string> = JSON.parse(submission.answers || "{}");
  const questionNotes: Record<string, string> = JSON.parse(submission.questionNotes || "{}");
  const studentName = submission.student.profile?.displayName ?? submission.student.fullName;

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href={`/teacher/prep/${id}`} className={buttonClasses({ variant: "ghost", size: "sm" })}>
          <ArrowLeft /> Về danh sách lớp {submission.outline.class.name}
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={submission.status === "REVIEWED" ? "green" : submission.status === "SUBMITTED" ? "orange" : "neutral"}>
            {PREP_STATUS_LABELS[submission.status] ?? submission.status}
          </Badge>
          <Badge tone={submission.visibility === "CLASS_SHARED" ? "green" : "outline"}>
            {submission.visibility === "CLASS_SHARED" ? <><Globe2 /> Đang chia sẻ cả lớp</> : <><Lock /> Đang riêng tư</>}
          </Badge>
        </div>
      </div>

      {/* Student Header */}
      <Card className="bg-paper p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <Avatar name={studentName} src={submission.student.profile?.avatarUrl} color={submission.student.profile?.avatarColor} size={48} />
            <div>
              <p className="eyebrow">Bài soạn của học sinh · Lớp {submission.outline.class.name}</p>
              <h1 className="text-2xl font-semibold text-navy">{studentName} — {submission.outline.title}</h1>
              <p className="text-xs text-muted">
                {submission.outline.lessonPeriod ? `${submission.outline.lessonPeriod} · ` : ""}
                {submission.submittedAt ? `Nộp bài ngày ${formatDate(submission.submittedAt, true)}` : "Học sinh đang soạn bản nháp"}
              </p>
            </div>
          </div>
          <Link href={`/prep/submissions/${submission.id}`} className={buttonClasses({ variant: "outline", size: "sm", className: "w-full sm:w-auto" })}>
            Xem dưới góc nhìn học sinh
          </Link>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1.45fr_0.95fr]">
        {/* Left: Teacher Review Form (Per-question notes + Overall Feedback) */}
        <ActionForm action={reviewPrepSubmissionAction} className="space-y-4">
          <input type="hidden" name="submissionId" value={submission.id} />

          {questions.map((q, idx) => (
            <Card key={q.id} className="p-5 space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-orange-700">{q.section}</p>
              <h3 className="text-base font-semibold text-navy">Câu {idx + 1}. {q.prompt}</h3>
              <div className="rounded-xl border border-line bg-paper p-3.5 text-sm leading-relaxed whitespace-pre-line text-ink">
                {answers[q.id]?.trim() || <span className="italic text-muted">(Học sinh chưa trả lời câu này)</span>}
              </div>
              <Field label={`Ghi chú riêng cho Câu ${idx + 1} (tùy chọn)`}>
                <Input
                  name={`note_${q.id}`}
                  defaultValue={questionNotes[q.id] ?? ""}
                  placeholder="Góp ý ngắn riêng cho câu trả lời này..."
                  className="text-xs"
                />
              </Field>
            </Card>
          ))}

          <Card className="border-teal/30 p-6 space-y-4">
            <h2 className="text-xl font-semibold text-navy">Nhận xét & Đánh giá tổng quan của giáo viên</h2>
            <Field label="Mức đánh giá / Xếp loại">
              <Select name="teacherRating" defaultValue={submission.teacherRating ?? "Hoàn thành tốt"}>
                {PREP_RATINGS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </Select>
            </Field>
            <Field label="Nhận xét chi tiết gửi học sinh" required>
              <Textarea
                name="teacherFeedback"
                rows={4}
                defaultValue={submission.teacherFeedback ?? ""}
                placeholder="Khen ngợi sự chuẩn bị bài của học sinh và lưu ý những ý cần bổ sung trước tiết học..."
                required
                minLength={3}
                maxLength={3000}
              />
              <FormFieldError name="teacherFeedback" />
            </Field>
            <SubmitButton size="lg" pendingText="Đang lưu nhận xét..." className="w-full sm:w-auto">
              <CheckCircle2 /> Lưu nhận xét & Thông báo học sinh
            </SubmitButton>
          </Card>
        </ActionForm>

        {/* Right: Privacy, Individual Peer-Review Permissions & Class Sharing Controls */}
        <div className="space-y-5">
          {/* 1. Share to entire class */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Globe2 className="size-5 text-teal" />
              <div>
                <h2 className="text-lg font-semibold text-navy">Chia sẻ cho lớp {submission.outline.class.name}</h2>
                <p className="text-xs text-muted">Mặc định bài soạn ở chế độ riêng tư theo từng học sinh.</p>
              </div>
            </div>

            <ActionForm action={updatePrepSharingAction} className="space-y-3.5">
              <input type="hidden" name="submissionId" value={submission.id} />
              <Field label="Chế độ hiển thị bài soạn">
                <Select name="visibility" defaultValue={submission.visibility}>
                  <option value="PRIVATE">Riêng tư (chỉ học sinh, GV & bạn được phân quyền)</option>
                  <option value="CLASS_SHARED">Chia sẻ cho TẤT CẢ học sinh lớp {submission.outline.class.name}</option>
                </Select>
              </Field>
              <Checkbox
                name="allowClassReview"
                defaultChecked={submission.allowClassReview}
                label={<span className="text-xs">Cho phép học sinh lớp {submission.outline.class.name} gửi nhận xét khi chia sẻ cả lớp</span>}
              />
              <SubmitButton variant="primary" size="sm" className="w-full" pendingText="Đang cập nhật...">
                Lưu chế độ chia sẻ lớp
              </SubmitButton>
            </ActionForm>
          </Card>

          {/* 2. Individual Peer-Review Permissions */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center gap-2">
              <UserCheck className="size-5 text-plum" />
              <div>
                <h2 className="text-lg font-semibold text-navy">Phân quyền học sinh đánh giá</h2>
                <p className="text-xs text-muted">
                  Chọn học sinh cụ thể được phép vào xem & nhận xét bài soạn riêng tư này.
                </p>
              </div>
            </div>

            {classmates.length === 0 ? (
              <p className="text-xs text-muted">Chưa có học sinh khác trong lớp {submission.outline.class.name}.</p>
            ) : (
              <ActionForm action={grantPeerPermissionAction} resetOnSuccess className="space-y-3">
                <input type="hidden" name="submissionId" value={submission.id} />
                <Field label="Chọn học sinh trong lớp">
                  <Select name="reviewerId" defaultValue={classmates[0]?.id ?? ""}>
                    {classmates.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.profile?.displayName ?? st.fullName} (@{st.username})
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Mức quyền">
                  <Select name="canReview" defaultValue="true">
                    <option value="true">Xem bài & Gửi đánh giá nhận xét</option>
                    <option value="false">Chỉ được xem bài soạn</option>
                  </Select>
                </Field>
                <SubmitButton variant="outline" size="sm" className="w-full" pendingText="Đang cấp quyền...">
                  <UserPlus /> Cấp quyền & Gửi thông báo
                </SubmitButton>
              </ActionForm>
            )}

            <div className="border-t border-line pt-3">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
                Học sinh đã được phân quyền ({submission.peerPermissions.length})
              </p>
              {submission.peerPermissions.length === 0 ? (
                <p className="text-xs text-muted">Chưa phân quyền cho học sinh nào.</p>
              ) : (
                <ul className="space-y-2">
                  {submission.peerPermissions.map((p) => {
                    const name = p.reviewer.profile?.displayName ?? p.reviewer.fullName;
                    return (
                      <li key={p.id} className="flex items-center justify-between gap-2 rounded-lg border border-line bg-paper px-3 py-2 text-xs">
                        <div className="flex min-w-0 items-center gap-2">
                          <Avatar name={name} src={p.reviewer.profile?.avatarUrl} color={p.reviewer.profile?.avatarColor} size={24} />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-navy">{name}</p>
                            <p className="text-[11px] text-muted">{p.canReview ? "Xem & đánh giá" : "Chỉ xem"}</p>
                          </div>
                        </div>
                        <form action={revokePeerPermissionAction}>
                          <input type="hidden" name="submissionId" value={submission.id} />
                          <input type="hidden" name="reviewerId" value={p.reviewerId} />
                          <button className="rounded p-1 text-muted hover:bg-rose/10 hover:text-rose" title="Thu hồi quyền">
                            <Trash2 className="size-3.5" />
                          </button>
                        </form>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </Card>

          {/* 3. Peer Reviews Received */}
          {submission.peerReviews.length > 0 && (
            <Card className="p-5 space-y-3">
              <h3 className="text-base font-semibold text-navy">Nhận xét từ học sinh đánh giá ({submission.peerReviews.length})</h3>
              {submission.peerReviews.map((pr) => (
                <div key={pr.id} className="rounded-xl border border-line bg-paper p-3 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-navy">{pr.reviewer.profile?.displayName ?? pr.reviewer.fullName}</span>
                    <span className="inline-flex items-center gap-0.5 text-orange-600">
                      {pr.rating} <Star className="size-3 fill-orange" />
                    </span>
                  </div>
                  {pr.strength && <p className="text-teal"><b>Tốt:</b> {pr.strength}</p>}
                  {pr.suggestion && <p className="text-orange-700"><b>Góp ý:</b> {pr.suggestion}</p>}
                  <p className="text-ink">{pr.comment}</p>
                  <p className="text-[10.5px] text-muted">{timeAgo(pr.createdAt)}</p>
                </div>
              ))}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
