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
import { PrepSplitWorkspace } from "./prep-workspace";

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
    <div className="space-y-5 animate-fade-up">
      {/* Top Action Bar */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <Link href="/prep" className={buttonClasses({ variant: "ghost", size: "sm", className: "self-start" })}>
          <ArrowLeft /> Về danh sách đề cương
        </Link>
        {(outline.sourceFileKey || existing) && (
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
            {outline.sourceFileKey && (
              <a href={`/api/files/${outline.sourceFileKey}?download=1`} className={buttonClasses({ variant: "outline", size: "sm", className: "w-full sm:w-auto" })}>
                <Download /> Tải tệp đề cương gốc
              </a>
            )}
            {existing && (
              <Link href={`/prep/submissions/${existing.id}`} className={buttonClasses({ variant: "subtle", size: "sm", className: "w-full sm:w-auto" })}>
                <ExternalLink /> Xem trang bài đã nộp
              </Link>
            )}
          </div>
        )}
      </div>

      {/* Compact Editorial Header */}
      <Card className="bg-paper px-6 py-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="navy">Lớp {outline.class.name}</Badge>
              {outline.lessonPeriod && <Badge tone="orange">{outline.lessonPeriod}</Badge>}
              <Badge tone="outline"><Lock /> Riêng tư</Badge>
              {existing && (
                <Badge tone={existing.status === "REVIEWED" ? "green" : "blue"}>
                  {PREP_STATUS_LABELS[existing.status] ?? existing.status}
                </Badge>
              )}
            </div>
            <h1 className="mt-2 text-2xl font-semibold text-navy sm:text-3xl">{outline.title}</h1>
            {outline.description && <p className="mt-1 text-sm text-muted">{outline.description}</p>}
          </div>
          <div className="flex shrink-0 flex-wrap gap-x-5 gap-y-1 text-xs text-muted lg:flex-col lg:items-end">
            <span>GV dạy tiết Văn: <b className="text-navy">{teacherName}</b></span>
            <span>Form trả lời: <b className="text-navy">{questions.length} câu hỏi</b></span>
            {outline.dueDate && (
              <span className="inline-flex items-center gap-1">
                <Calendar className="size-3.5" /> Hạn nộp: {formatDate(outline.dueDate, true)}
              </span>
            )}
          </div>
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

      {/* Split-Screen Workspace: Left = Full Word/PDF/Outline Document · Right = Answer Form */}
      <PrepSplitWorkspace
        outlineId={outline.id}
        fileUrl={outline.sourceFileKey ? `/api/files/${outline.sourceFileKey}` : null}
        fileName={outline.sourceFileName}
        rawText={outline.rawText}
        questions={questions}
        initialAnswers={initialAnswers}
        questionNotes={questionNotes}
        assignedTeacherName={teacherName}
      />
    </div>
  );
}
