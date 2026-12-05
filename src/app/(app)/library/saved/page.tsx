import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, Bookmark, CheckCircle2, Heart } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Card, EmptyState, LinkTabs, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { MATERIAL_TYPE_LABELS, type MaterialType } from "@/lib/constants";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Học liệu đã lưu" };

export default async function SavedLibraryPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await requireUser();
  const { tab = "saved" } = await searchParams;

  const [bookmarks, progress] = await Promise.all([
    prisma.materialBookmark.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: { material: { include: { category: true } } },
    }),
    prisma.studentProgress.findMany({
      where: { userId: user.id },
      orderBy: { lastViewedAt: "desc" },
      include: { material: { include: { category: true } } },
    }),
  ]);

  const savedItems = bookmarks.filter((b) => b.kind === "SAVED").map((b) => ({ mat: b.material, date: b.createdAt, status: "" }));
  const favItems = bookmarks.filter((b) => b.kind === "FAVORITE").map((b) => ({ mat: b.material, date: b.createdAt, status: "" }));
  const progItems = progress.map((p) => ({ mat: p.material, date: p.lastViewedAt, status: p.status }));

  const list = tab === "favorite" ? favItems : tab === "progress" ? progItems : savedItems;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Kệ sách cá nhân"
        title="Học liệu đã lưu & Tiến độ"
        description="Truy cập nhanh các bài học yêu thích, tài liệu đã lưu và tiến độ ôn tập Ngữ văn 8 của bạn."
        actions={
          <Link href="/library" className={buttonClasses({ variant: "outline" })}>
            <ArrowLeft /> Về Kho học liệu
          </Link>
        }
      />

      <LinkTabs
        active={tab}
        tabs={[
          { key: "saved", label: "Đã lưu", count: savedItems.length, href: "/library/saved?tab=saved" },
          { key: "favorite", label: "Yêu thích", count: favItems.length, href: "/library/saved?tab=favorite" },
          { key: "progress", label: "Lịch sử & tiến độ", count: progItems.length, href: "/library/saved?tab=progress" },
        ]}
      />

      {list.length === 0 ? (
        <EmptyState
          icon={tab === "favorite" ? Heart : Bookmark}
          title="Danh sách này đang trống"
          description="Mở bất kỳ học liệu nào trong Kho học liệu số để đánh dấu yêu thích, lưu lại hoặc cập nhật tiến độ."
          action={
            <Link href="/library" className={buttonClasses()}>
              Khám phá Kho học liệu
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {list.map(({ mat, date, status }) => (
            <Link key={mat.id} href={`/library/${mat.slug}`} className="card card-hover flex flex-col p-5">
              <div className="flex items-center justify-between gap-2">
                <Badge tone="blue">{MATERIAL_TYPE_LABELS[mat.type as MaterialType] ?? mat.type}</Badge>
                {status === "COMPLETED" && (
                  <Badge tone="green">
                    <CheckCircle2 /> Hoàn thành
                  </Badge>
                )}
                {status === "IN_PROGRESS" && <Badge tone="orange">Đang học</Badge>}
              </div>
              <p className="mt-2.5 text-xs font-medium text-orange-700">{mat.category.name}</p>
              <h3 className="mt-1 text-lg font-semibold text-navy">{mat.title}</h3>
              <p className="mt-1.5 line-clamp-2 flex-1 text-sm text-muted">{mat.summary}</p>
              <p className="mt-3 text-xs text-muted">Cập nhật: {formatDate(date)}</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
