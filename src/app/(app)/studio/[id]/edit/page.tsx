import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/services";
import { PageHeader } from "@/components/ui/card";
import { buttonClasses } from "@/components/ui/button";
import { EDITABLE_STATUSES, type SubmissionStatus } from "@/lib/constants";
import { SubmissionEditor } from "../../submission-editor";

export const metadata: Metadata = { title: "Chỉnh sửa tác phẩm" };

export default async function EditSubmissionPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;

  const [submission, challenges, settings] = await Promise.all([
    prisma.writingSubmission.findUnique({ where: { id }, include: { attachments: true } }),
    prisma.writingChallenge.findMany({ orderBy: [{ isFeatured: "desc" }, { endsAt: "desc" }], select: { id: true, title: true } }),
    getSettings(),
  ]);

  if (!submission) notFound();
  if (submission.authorId !== user.id && user.role !== "ADMIN") redirect("/studio");
  if (user.role === "STUDENT" && !EDITABLE_STATUSES.includes(submission.status as SubmissionStatus)) {
    redirect(`/studio/${submission.id}`);
  }

  return (
    <div>
      <PageHeader
        eyebrow="Xưởng sáng tác"
        title="Chỉnh sửa tác phẩm"
        description="Hoàn thiện bài viết, thêm tệp minh họa hoặc gửi giáo viên phê duyệt."
        actions={
          <Link href={`/studio/${submission.id}`} className={buttonClasses({ variant: "outline" })}>
            <ArrowLeft /> Xem chi tiết
          </Link>
        }
      />
      <SubmissionEditor
        initial={{
          id: submission.id,
          title: submission.title,
          description: submission.description ?? "",
          genre: submission.genre,
          topic: submission.topic ?? "",
          content: submission.content,
          challengeId: submission.challengeId ?? "",
          status: submission.status,
          teacherFeedback: submission.teacherFeedback,
          attachments: submission.attachments.map((a) => ({
            id: a.id,
            kind: a.kind,
            fileName: a.fileName,
            mimeType: a.mimeType,
            size: a.size,
            url: `/api/files/${a.storageKey}`,
          })),
        }}
        challenges={challenges}
        limits={{ image: settings.maxImageMB, video: settings.maxVideoMB, audio: settings.maxAudioMB, doc: settings.maxDocumentMB }}
      />
    </div>
  );
}
