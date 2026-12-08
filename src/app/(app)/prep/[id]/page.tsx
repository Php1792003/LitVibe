import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Calendar, Download, ExternalLink, Lock, MessageSquareQuote, Undo2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser, isStaff } from "@/lib/auth";
import { Card, EmptyState } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { PREP_STATUS_LABELS } from "@/lib/constants";
import type { PrepQuestion } from "@/lib/outline-ai";
import { formatDate } from "@/lib/utils";
import { PrepAnswerForm } from "./prep-form";

export default async function OutlineFillPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;

  const outline = await prisma.studyOutline.findUnique({
    where: { id },
    include: {
      class: true,
      assignedTeacher: { include: { profile: true } },
    },
  });
  if (!outline) notFound();
  if (!isStaff(user.role) && user.classId !== outline.classId) redirect("/prep");
  if (!isStaff(user.role) && outline.status !== "OPEN") {
    return (
      <div className="mx-auto max-w-xl py-12">
        <EmptyState
          icon={Undo2}
          title="Đề cương này đã được giáo viên thu hồi"
          description="Giáo viên đã thu hồi hoặc đóng bài soạn này nên bạn không cần nộp bài nữa."
          action={
            <Link href="/prep" className={buttonClasses({ variant: "outline" })}>
              <ArrowLeft /> Quay lại Soạn bài
            </Link>
          }
        />
      </div>
    );
  }

  const existing = await prisma.prepSubmission.findUnique({
    where: { outlineId_studentId: { outlineId: outline.id, studentId: user.id } },
  });

  const questions: PrepQuestion[] = JSON.parse(outline.questions || "[]");
  const initialAnswers: Record<string, string> = existing ? JSON.parse(existing.answers || "{}") : {};
  const questionNotes: Record<string, string> = existing ? JSON.parse(existing.questionNotes || "{}") : {};
  const teacherName = outline.assignedTeacher.profile?.displayName ?? outline.assignedTeacher.fullName;

  return (
    <div className="mx-auto max-w-4xl space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/prep" className={buttonClasses({ variant: "ghost", size: "sm" })}>
          <ArrowLeft /> Về danh sách đề cương
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          {outline.sourceFileKey && (
            <a href={`/api/files/${outline.sourceFileKey}?download=1`} className={buttonClasses({ variant: "outline", size: "sm" })}>
              <Download /> Tải tệp đề cương gốc
            </a>
          )}
          {existing && (
            <Link href={`/prep/submissions/${existing.id}`} className={buttonClasses({ variant: "subtle", size: "sm" })}>
              <ExternalLink /> Xem trang bài đã nộp
            </Link>
          )}
        </div>
      </div>

      {/* Outline Masthead */}
      <Card className="bg-paper p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="navy">Lớp {outline.class.name}</Badge>
          {outline.lessonPeriod && <Badge tone="orange">{outline.lessonPeriod}</Badge>}
          <Badge tone="outline"><Lock /> Bài soạn riêng tư</Badge>
          {existing && (
            <Badge tone={existing.status === "REVIEWED" ? "green" : "blue"}>
              {PREP_STATUS_LABELS[existing.status] ?? existing.status}
            </Badge>
          )}
        </div>
        <h1 className="mt-3 text-3xl font-semibold text-navy">{outline.title}</h1>
        {outline.description && <p className="mt-2 text-sm text-muted">{outline.description}</p>}
        <div className="mt-4 flex flex-wrap gap-5 text-xs text-muted">
          <span>Giáo viên phụ trách tiết Văn: <b className="text-navy">{teacherName}</b></span>
          <span>Số câu hỏi: <b className="text-navy">{questions.length}</b></span>
          {outline.dueDate && (
            <span className="inline-flex items-center gap-1">
              <Calendar className="size-3.5" /> Hạn nộp: {formatDate(outline.dueDate, true)}
            </span>
          )}
        </div>
      </Card>

      {existing?.teacherFeedback && (
        <Card className="border-teal/30 bg-teal/8 p-5">
          <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-teal">
            <MessageSquareQuote className="size-4" /> Nhận xét tổng quan từ giáo viên
            {existing.teacherRating && <Badge tone="green">{existing.teacherRating}</Badge>}
          </div>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-navy">{existing.teacherFeedback}</p>
        </Card>
      )}

      <PrepAnswerForm
        outlineId={outline.id}
        questions={questions}
        initialAnswers={initialAnswers}
        questionNotes={questionNotes}
        assignedTeacherName={teacherName}
      />
    </div>
  );
}
