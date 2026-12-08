import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, RotateCcw, XCircle } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { ActionForm, FormFieldError } from "@/components/action-form";
import { Avatar, Card } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Checkbox, Field, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/client";
import { AttachmentGallery } from "@/components/attachment-gallery";
import { genreLabel } from "@/lib/constants";
import { formatDate } from "@/lib/utils";
import { renderMarkdown } from "@/lib/markdown";
import { reviewSubmissionAction } from "@/actions/teacher";

export default async function TeacherReviewDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser(["TEACHER", "ADMIN"]);
  const { id } = await params;

  const submission = await prisma.writingSubmission.findUnique({
    where: { id },
    include: {
      author: { include: { profile: true, class: true } },
      challenge: true,
      attachments: true,
      publishedWork: true,
    },
  });
  if (!submission) notFound();

  const authorName = submission.author.profile?.displayName ?? submission.author.fullName;

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex items-center justify-between">
        <Link href="/teacher/submissions" className={buttonClasses({ variant: "ghost", size: "sm" })}>
          <ArrowLeft /> Quay lại danh sách bài gửi
        </Link>
        <StatusBadge status={submission.status} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_0.95fr]">
        {/* Student Submission Content */}
        <article className="card overflow-hidden">
          <div className="border-b border-line bg-paper p-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="orange">{genreLabel(submission.genre)}</Badge>
              {submission.topic && <Badge tone="outline">{submission.topic}</Badge>}
              {submission.challenge && <Badge tone="purple">{submission.challenge.title}</Badge>}
            </div>
            <h1 className="mt-3 text-3xl font-semibold text-navy">{submission.title}</h1>
            {submission.description && <p className="mt-2 text-sm text-muted">{submission.description}</p>}
            <div className="mt-4 flex items-center gap-3 border-t border-line pt-4">
              <Avatar name={authorName} src={submission.author.profile?.avatarUrl} color={submission.author.profile?.avatarColor} size={38} />
              <div className="text-xs">
                <Link href={`/authors/${submission.author.username}`} className="font-semibold text-navy hover:underline">
                  {authorName}
                </Link>
                <p className="text-muted">
                  {submission.author.class ? `Lớp ${submission.author.class.name} · ` : ""}
                  {submission.wordCount} từ · Gửi ngày {formatDate(submission.submittedAt ?? submission.updatedAt, true)}
                </p>
              </div>
            </div>
          </div>
          <div className="space-y-6 p-6 sm:p-8">
            <AttachmentGallery attachments={submission.attachments} />
            {submission.content.trim() && (
              <div className="prose-lit" dangerouslySetInnerHTML={{ __html: renderMarkdown(submission.content) }} />
            )}
          </div>
        </article>

        {/* Teacher Decision Panel */}
        <Card className="h-fit p-6">
          <p className="eyebrow">Quyết định phê duyệt</p>
          <h2 className="mt-1 text-xl font-semibold text-navy">Nhận xét & Phản hồi sư phạm</h2>
          <p className="mt-1 text-xs text-muted">
            Thông báo sẽ được gửi ngay cho học sinh khi thầy/cô duyệt, yêu cầu chỉnh sửa hoặc từ chối.
          </p>

          <ActionForm action={reviewSubmissionAction} redirectTo="/teacher/submissions" className="mt-5 space-y-4">
            <input type="hidden" name="submissionId" value={submission.id} />
            <Field label="Lời nhận xét / góp ý dành cho học sinh" htmlFor="rev-fb" hint="Bắt buộc tối thiểu 5 ký tự khi yêu cầu chỉnh sửa hoặc từ chối.">
              <Textarea
                id="rev-fb"
                name="feedback"
                rows={5}
                maxLength={2000}
                defaultValue={submission.teacherFeedback ?? ""}
                placeholder="Ghi nhận điểm sáng trong bài viết và gợi ý cụ thể để học sinh hoàn thiện..."
              />
              <FormFieldError name="feedback" />
            </Field>

            <div className="rounded-xl border border-line bg-cream/60 p-3.5">
              <Checkbox
                name="isFeatured"
                defaultChecked={submission.publishedWork?.isFeatured ?? false}
                label="Đánh dấu là Tác phẩm nổi bật khi công bố trên Diễn đàn"
              />
            </div>

            <div className="flex flex-col gap-2.5 pt-2">
              <SubmitButton name="decision" value="APPROVED" variant="primary" pendingText="Đang duyệt...">
                <CheckCircle2 /> Duyệt & Công bố lên Diễn đàn
              </SubmitButton>
              <SubmitButton name="decision" value="REVISION" variant="outline" pendingText="Đang gửi yêu cầu...">
                <RotateCcw /> Yêu cầu học sinh chỉnh sửa
              </SubmitButton>
              <SubmitButton name="decision" value="REJECTED" variant="danger" pendingText="Đang xử lý...">
                <XCircle /> Từ chối công bố
              </SubmitButton>
            </div>
          </ActionForm>
        </Card>
      </div>
    </div>
  );
}
