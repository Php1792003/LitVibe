import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/ui/card";
import { buttonClasses } from "@/components/ui/button";
import { NotebookClient } from "./notebook-client";

export const metadata: Metadata = { title: "Sổ tay ý tưởng" };

export default async function NotebookPage() {
  const user = await requireUser();
  const ideas = await prisma.idea.findMany({
    where: { userId: user.id },
    orderBy: [{ pinned: "desc" }, { updatedAt: "desc" }],
  });

  return (
    <div>
      <PageHeader
        eyebrow="Sổ tay sáng tác cá nhân"
        title="Sổ tay ý tưởng"
        description="Ghi lại những cảm hứng chợt đến, sắp xếp bằng màu sắc và chuyển trực tiếp thành bản nháp trong Xưởng sáng tác bất cứ lúc nào."
        actions={
          <Link href="/discover" className={buttonClasses({ variant: "outline" })}>
            <ArrowLeft /> Về Trạm khám phá
          </Link>
        }
      />
      <NotebookClient
        ideas={ideas.map((i) => ({
          id: i.id,
          title: i.title,
          content: i.content,
          tags: i.tags,
          source: i.source,
          color: i.color,
          pinned: i.pinned,
          updatedAt: i.updatedAt.toISOString(),
        }))}
      />
    </div>
  );
}
