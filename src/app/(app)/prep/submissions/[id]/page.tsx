import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Globe2, Lock, MessageSquareQuote, PenLine, ShieldAlert, Star, UserCheck } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { checkPrepAccess } from "@/lib/prep-access";
import { Avatar, Card, EmptyState } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { PREP_STATUS_LABELS } from "@/lib/constants";
import type { PrepQuestion } from "@/lib/outline-ai";
import { formatDate, timeAgo } from "@/lib/utils";
import { PeerReviewForm } from "./peer-review-form";

export default async function PrepSubmissionViewPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;

  const submission = await prisma.prepSubmission.findUnique({
    where: { id },
    include: {
      outline: {
        include: {
          class: true,
          assignedTeacher: { include: { profile: true } },
        },
      },
      student: { include: { profile: true, class: true } },
      reviewedBy: { include: { profile: true } },
      peerPermissions: { include: { reviewer: { include: { profile: true } } } },
      peerReviews: {
        orderBy: { createdAt: "desc" },
        include: { reviewer: { include: { profile: true } } },
      },
    },
  });

  if (!submission) notFound();

  const access = await checkPrepAccess(user, submission);
  if (!access.canView) {
    return (
      <div className="mx-auto max-w-xl py-12">
        <EmptyState
          icon={ShieldAlert}
          title="Bài soạn này đang ở chế độ riêng tư"
          description="Bạn chỉ có thể xem bài soạn của bạn cùng lớp khi được giáo viên phân quyền đánh giá hoặc khi giáo viên chia sẻ bài soạn đó cho cả lớp."
          action={
            <Link href="/prep" className={buttonClasses({ variant: "outline" })}>
              <ArrowLeft /> Quay lại Soạn bài
            </Link>
          }
        />
      </div>
    );
  }

  const questions: PrepQuestion[] = JSON.parse(submission.outline.questions || "[]");
  const answers: Record<string, string> = JSON.parse(submission.answers || "{}");
  const questionNotes: Record<string, string> = JSON.parse(submission.questionNotes || "{}");
  const studentName = submission.student.profile?.displayName ?? submission.student.fullName;
  const myExistingPeerReview = submission.peerReviews.find((r) => r.reviewerId === user.id);

  return (
    <div className="mx-auto max-w-4xl space-y-6 animate-fade-up">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <Link href="/prep" className={buttonClasses({ variant: "ghost", size: "sm", className: "self-start" })}>
          <ArrowLeft /> Quay lại Soạn bài
        </Link>
        {(access.reason === "OWNER" || access.canManageAsTeacher) && (
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
            {access.reason === "OWNER" && (
              <Link href={`/prep/${submission.outlineId}`} className={buttonClasses({ variant: "outline", size: "sm", className: "w-full sm:w-auto" })}>
                <PenLine /> Chỉnh sửa bài soạn
              </Link>
            )}
            {access.canManageAsTeacher && (
              <Link href={`/teacher/prep/${submission.outlineId}/${submission.id}`} className={buttonClasses({ variant: "primary", size: "sm", className: "w-full sm:w-auto" })}>
                Chấm & Phân quyền (Giáo viên)
              </Link>
            )}
          </div>
        )}
      </div>

      {/* Access Context Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-paper px-4 py-3 text-xs">
        <div className="flex items-center gap-2 font-medium text-navy">
          {submission.visibility === "CLASS_SHARED" ? (
            <>
              <Globe2 className="size-4 text-teal" />
              <span>Giáo viên đã chia sẻ bài soạn này cho tất cả học sinh lớp <b>{submission.outline.class.name}</b>.</span>
            </>
          ) : access.reason === "PEER_GRANTED" ? (
            <>
              <UserCheck className="size-4 text-plum" />
              <span>Bài soạn riêng tư · Bạn được giáo viên phân quyền vào xem{access.canReviewAsPeer ? " và đánh giá nhận xét" : ""}.</span>
            </>
          ) : (
            <>
              <Lock className="size-4 text-orange-700" />
              <span>
                Chế độ riêng tư — chỉ tác giả, giáo viên phụ trách
                {submission.peerPermissions.length > 0 ? ` và ${submission.peerPermissions.length} bạn được giáo viên phân quyền` : ""} có thể xem.
              </span>
            </>
          )}
        </div>
        <Badge tone={submission.status === "REVIEWED" ? "green" : submission.status === "SUBMITTED" ? "blue" : "neutral"}>
          {PREP_STATUS_LABELS[submission.status] ?? submission.status}
        </Badge>
      </div>

      {/* Header */}
      <Card className="p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="navy">Lớp {submission.outline.class.name}</Badge>
          {submission.outline.lessonPeriod && <Badge tone="orange">{submission.outline.lessonPeriod}</Badge>}
        </div>
        <h1 className="mt-3 text-3xl font-semibold text-navy">{submission.outline.title}</h1>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <div className="flex items-center gap-3">
            <Avatar name={studentName} src={submission.student.profile?.avatarUrl} color={submission.student.profile?.avatarColor} size={40} />
            <div>
              <p className="text-sm font-semibold text-navy">{studentName}</p>
              <p className="text-xs text-muted">
                {submission.submittedAt ? `Nộp bài ngày ${formatDate(submission.submittedAt, true)}` : "Đang ở bản nháp"}
              </p>
            </div>
          </div>
          {submission.teacherRating && <Badge tone="green">Giáo viên đánh giá: {submission.teacherRating}</Badge>}
        </div>
      </Card>

      {/* Teacher Overall Feedback */}
      {submission.teacherFeedback && (
        <Card className="border-teal/30 bg-teal/8 p-5">
          <p className="flex items-center gap-2 text-sm font-semibold text-teal">
            <MessageSquareQuote className="size-4" />
            Nhận xét của {submission.reviewedBy?.profile?.displayName ?? "Giáo viên"}
            {submission.reviewedAt && <span className="font-normal text-muted">· {formatDate(submission.reviewedAt, true)}</span>}
          </p>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-navy">{submission.teacherFeedback}</p>
        </Card>
      )}

      {/* Answers Q&A List */}
      <div className="space-y-4">
        {questions.map((q, idx) => (
          <Card key={q.id} className="p-5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-orange-700">{q.section}</p>
            <h3 className="mt-1 text-base font-semibold text-navy">
              Câu {idx + 1}. {q.prompt}
            </h3>
            <div className="mt-3 rounded-xl border border-line bg-paper p-4 text-[15px] leading-relaxed whitespace-pre-line text-ink">
              {answers[q.id]?.trim() || <span className="italic text-muted">(Chưa trả lời)</span>}
            </div>
            {questionNotes[q.id] && (
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-teal/25 bg-teal/6 px-3.5 py-2.5 text-xs text-navy">
                <MessageSquareQuote className="mt-0.5 size-4 shrink-0 text-teal" />
                <span>
                  <b>Nhận xét giáo viên:</b> {questionNotes[q.id]}
                </span>
              </div>
            )}
          </Card>
        ))}
      </div>

      {/* Peer Review Composer (ONLY for teacher-permitted reviewers or class when allowClassReview is true) */}
      {access.canReviewAsPeer && (
        <PeerReviewForm
          submissionId={submission.id}
          existing={
            myExistingPeerReview
              ? {
                  rating: myExistingPeerReview.rating,
                  strength: myExistingPeerReview.strength ?? "",
                  suggestion: myExistingPeerReview.suggestion ?? "",
                  comment: myExistingPeerReview.comment,
                }
              : null
          }
        />
      )}

      {/* Peer Reviews List */}
      {submission.peerReviews.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold text-navy">Đánh giá từ các bạn được phân quyền ({submission.peerReviews.length})</h2>
          {submission.peerReviews.map((pr) => {
            const revName = pr.reviewer.profile?.displayName ?? pr.reviewer.fullName;
            return (
              <Card key={pr.id} className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={revName} src={pr.reviewer.profile?.avatarUrl} color={pr.reviewer.profile?.avatarColor} size={32} />
                    <div>
                      <p className="text-sm font-semibold text-navy">{revName}</p>
                      <p className="text-[11px] text-muted">{timeAgo(pr.createdAt)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5 text-orange-600">
                    {Array.from({ length: pr.rating }).map((_, i) => (
                      <Star key={i} className="size-4 fill-orange" />
                    ))}
                  </div>
                </div>
                {(pr.strength || pr.suggestion) && (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {pr.strength && (
                      <div className="rounded-lg bg-teal/8 px-3 py-2 text-xs text-navy">
                        <b className="text-teal">Điểm làm tốt:</b> {pr.strength}
                      </div>
                    )}
                    {pr.suggestion && (
                      <div className="rounded-lg bg-orange-50 px-3 py-2 text-xs text-navy">
                        <b className="text-orange-700">Gợi ý bổ sung:</b> {pr.suggestion}
                      </div>
                    )}
                  </div>
                )}
                <p className="mt-3 whitespace-pre-line text-sm text-ink">{pr.comment}</p>
              </Card>
            );
          })}
        </section>
      )}
    </div>
  );
}
