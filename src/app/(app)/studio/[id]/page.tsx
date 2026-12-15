import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ExternalLink, MessageSquareQuote, PenTool, RotateCcw, Trash2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser, isStaff } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { ConfirmSubmit, SubmitButton } from "@/components/ui/client";
import { AttachmentGallery } from "@/components/attachment-gallery";
import { EDITABLE_STATUSES, genreLabel, type SubmissionStatus } from "@/lib/constants";
import { formatDate } from "@/lib/utils";
import { renderMarkdown } from "@/lib/markdown";
import { deleteSubmissionAction, withdrawSubmissionAction } from "@/actions/studio";

export default async function SubmissionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;

  const submission = await prisma.writingSubmission.findUnique({
    where: { id },
    include: {
      author: { include: { profile: true, class: true } },
      reviewer: { include: { profile: true } },
      challenge: true,
      attachments: true,
      publishedWork: true,
    },
  });

  if (!submission) notFound();
  const isOwner = submission.authorId === user.id;
  if (!isOwner && !isStaff(user.role)) redirect("/studio");

  const canEdit = (isOwner || user.role === "ADMIN") && EDITABLE_STATUSES.includes(submission.status as SubmissionStatus);

  return (
    <div className="mx-auto max-w-4xl space-y-6 animate-fade-up">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <Link href="/studio" className={buttonClasses({ variant: "ghost", size: "sm", className: "self-start" })}>
          <ArrowLeft /> Về Xưởng sáng tác
        </Link>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center [&>form]:w-full sm:[&>form]:w-auto">
          {canEdit && (
            <Link href={`/studio/${submission.id}/edit`} className={buttonClasses({ variant: "primary", size: "sm", className: "w-full sm:w-auto" })}>
              <PenTool /> Chỉnh sửa bài
            </Link>
          )}
          {isOwner && submission.status === "PENDING" && (
            <form action={withdrawSubmissionAction}>
              <input type="hidden" name="id" value={submission.id} />
              <SubmitButton variant="outline" size="sm" className="w-full sm:w-auto">
                <RotateCcw /> Rút về bản nháp
              </SubmitButton>
            </form>
          )}
          {submission.publishedWork && (
            <Link href={`/forum/${submission.publishedWork.id}`} className={buttonClasses({ variant: "accent", size: "sm", className: "w-full sm:w-auto" })}>
              <ExternalLink /> Xem Diễn đàn
            </Link>
          )}
          {isStaff(user.role) && (
            <Link href={`/teacher/submissions/${submission.id}`} className={buttonClasses({ variant: "subtle", size: "sm", className: "w-full sm:w-auto" })}>
              Mở trang duyệt bài
            </Link>
          )}
          {canEdit && (
            <form action={deleteSubmissionAction}>
              <input type="hidden" name="id" value={submission.id} />
              <ConfirmSubmit variant="ghost" size="sm" className="w-full border border-rose/20 text-rose hover:bg-rose/10 sm:w-auto sm:border-0" message="Bạn chắc chắn muốn xóa vĩnh viễn tác phẩm này?">
                <Trash2 /> Xóa
              </ConfirmSubmit>
            </form>
          )}
        </div>
      </div>

      {/* Teacher Feedback Banner */}
      {submission.teacherFeedback && (
        <Card className="border-plum/30 bg-plum/6 p-5">
          <p className="flex items-center gap-2 text-sm font-semibold text-plum">
            <MessageSquareQuote className="size-4" />
            Phản hồi từ {submission.reviewer?.profile?.displayName ?? "Giáo viên"}
            {submission.reviewedAt && <span className="font-normal text-muted">· {formatDate(submission.reviewedAt, true)}</span>}
          </p>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-navy">{submission.teacherFeedback}</p>
        </Card>
      )}

      <article className="card overflow-hidden">
        <div className="border-b border-line bg-paper p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={submission.status} />
            <Badge tone="blue">{genreLabel(submission.genre)}</Badge>
            {submission.topic && <Badge tone="outline">Chủ đề: {submission.topic}</Badge>}
            {submission.challenge && <Badge tone="orange">{submission.challenge.title}</Badge>}
          </div>
          <h1 className="mt-4 text-3xl font-semibold text-navy sm:text-4xl">{submission.title}</h1>
          {submission.description && <p className="mt-2 text-base text-muted">{submission.description}</p>}
          <div className="mt-4 flex flex-wrap gap-4 text-xs text-muted">
            <span>Tác giả: <b className="text-navy">{submission.author.profile?.displayName ?? submission.author.fullName}</b></span>
            <span>{submission.wordCount} từ</span>
            <span>Cập nhật: {formatDate(submission.updatedAt, true)}</span>
          </div>
        </div>

        <div className="space-y-6 p-6 sm:p-10">
          <AttachmentGallery attachments={submission.attachments} />
          {submission.content.trim() && (
            <div className="prose-lit" dangerouslySetInnerHTML={{ __html: renderMarkdown(submission.content) }} />
          )}
        </div>
      </article>
    </div>
  );
}
