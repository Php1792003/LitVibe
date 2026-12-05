import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/services";
import { PageHeader } from "@/components/ui/card";
import { buttonClasses } from "@/components/ui/button";
import { SUBMISSION_GENRES, type SubmissionGenre } from "@/lib/constants";
import { SubmissionEditor } from "../submission-editor";

export const metadata: Metadata = { title: "Sáng tác mới" };

export default async function NewSubmissionPage({
  searchParams,
}: {
  searchParams: Promise<{ genre?: string; topic?: string; title?: string; challengeId?: string }>;
}) {
  await requireUser();
  const sp = await searchParams;
  const [challenges, settings] = await Promise.all([
    prisma.writingChallenge.findMany({ orderBy: [{ isFeatured: "desc" }, { endsAt: "desc" }], select: { id: true, title: true } }),
    getSettings(),
  ]);

  const genre = SUBMISSION_GENRES.includes(sp.genre as SubmissionGenre) ? sp.genre! : "TAN_VAN";

  return (
    <div>
      <PageHeader
        eyebrow="Xưởng sáng tác"
        title="Bắt đầu tác phẩm mới"
        description="Chọn thể loại yêu thích, viết trực tiếp trên LitVibe và lưu bản nháp bất cứ lúc nào."
        actions={
          <Link href="/studio" className={buttonClasses({ variant: "outline" })}>
            <ArrowLeft /> Về Xưởng sáng tác
          </Link>
        }
      />
      <SubmissionEditor
        initial={{
          title: sp.title ?? "",
          description: "",
          genre,
          topic: sp.topic ?? "",
          content: "",
          challengeId: sp.challengeId ?? "",
        }}
        challenges={challenges}
        limits={{ image: settings.maxImageMB, video: settings.maxVideoMB, audio: settings.maxAudioMB, doc: settings.maxDocumentMB }}
      />
    </div>
  );
}
