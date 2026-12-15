import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { ArrowLeft, Calendar, Eye, Flame, Trophy } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser, isStaff } from "@/lib/auth";
import { Avatar, Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { AttachmentGallery } from "@/components/attachment-gallery";
import { genreLabel } from "@/lib/constants";
import { formatDate } from "@/lib/utils";
import { renderMarkdown } from "@/lib/markdown";
import { PositiveFeedbackSection, WorkActionBar } from "./work-interactions";

export default async function ForumWorkDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;

  const [work, liked] = await Promise.all([
    prisma.publishedWork.findUnique({
      where: { id },
      include: {
        author: {
          select: {
            id: true,
            username: true,
            fullName: true,
            profile: { select: { displayName: true, avatarUrl: true, avatarColor: true, bio: true } },
            class: { select: { name: true } },
          },
        },
        submission: {
          select: {
            content: true,
            topic: true,
            description: true,
            wordCount: true,
            teacherFeedback: true,
            attachments: true,
            challenge: { select: { id: true, title: true } },
          },
        },
        comments: {
          where: { status: "VISIBLE" },
          orderBy: { createdAt: "asc" },
          include: {
            author: {
              select: {
                id: true,
                username: true,
                fullName: true,
                role: { select: { key: true } },
                profile: { select: { displayName: true, avatarUrl: true, avatarColor: true } },
              },
            },
            replies: {
              where: { status: "VISIBLE" },
              orderBy: { createdAt: "asc" },
              include: {
                author: {
                  select: {
                    id: true,
                    username: true,
                    fullName: true,
                    role: { select: { key: true } },
                    profile: { select: { displayName: true, avatarUrl: true, avatarColor: true } },
                  },
                },
              },
            },
          },
        },
      },
    }),
    prisma.like.findUnique({
      where: { userId_workId: { userId: user.id, workId: id } },
      select: { id: true },
    }),
  ]);

  if (!work || (work.status !== "VISIBLE" && !isStaff(user.role))) notFound();

  after(async () => {
    await prisma.publishedWork
      .update({ where: { id: work.id }, data: { viewCount: { increment: 1 } } })
      .catch(() => {});
  });

  const authorName = work.author.profile?.displayName ?? work.author.fullName;
  const html = renderMarkdown(work.submission.content);
  const isPoetry = work.genre === "THO";

  return (
    <div className="mx-auto max-w-4xl space-y-8 animate-fade-up">
      <div className="flex items-center justify-between">
        <Link href="/forum" className={buttonClasses({ variant: "ghost", size: "sm" })}>
          <ArrowLeft /> Về Diễn đàn đọc
        </Link>
        {work.status !== "VISIBLE" && <Badge tone="red">Đang bị ẩn bởi giáo viên</Badge>}
      </div>

      {/* Magazine Reading View */}
      <article className="card overflow-hidden">
        <header className="border-b border-line bg-paper p-6 sm:p-10">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="orange">{genreLabel(work.genre)}</Badge>
            {work.isFeatured && (
              <Badge tone="navy">
                <Flame /> Tác phẩm nổi bật
              </Badge>
            )}
            {work.submission.topic && <Badge tone="outline">{work.submission.topic}</Badge>}
            {work.submission.challenge && (
              <Badge tone="purple">
                <Trophy /> {work.submission.challenge.title}
              </Badge>
            )}
          </div>

          <h1 className="mt-4 text-3xl font-semibold leading-tight text-navy sm:text-[42px]">{work.title}</h1>
          {work.submission.description && (
            <p className="mt-3 text-base italic leading-relaxed text-muted">{work.submission.description}</p>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5">
            <Link href={`/authors/${work.author.username}`} className="flex items-center gap-3 hover:opacity-85">
              <Avatar name={authorName} src={work.author.profile?.avatarUrl} color={work.author.profile?.avatarColor} size={44} />
              <div>
                <p className="font-semibold text-navy">{authorName}</p>
                <p className="text-xs text-muted">
                  @{work.author.username}
                  {work.author.class ? ` · Lớp ${work.author.class.name}` : ""}
                </p>
              </div>
            </Link>
            <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
              <span className="inline-flex items-center gap-1">
                <Calendar className="size-3.5" /> Công bố {formatDate(work.publishedAt, true)}
              </span>
              <span className="inline-flex items-center gap-1">
                <Eye className="size-3.5" /> {work.viewCount + 1} lượt đọc
              </span>
            </div>
          </div>
        </header>

        <div className="space-y-6 p-6 sm:p-10">
          <AttachmentGallery attachments={work.submission.attachments} />
          {work.submission.content.trim() && (
            <div
              className={`prose-lit ${!isPoetry ? "dropcap" : "mx-auto max-w-xl text-center"}`}
              dangerouslySetInnerHTML={{ __html: html }}
            />
          )}
        </div>

        <WorkActionBar
          workId={work.id}
          workTitle={work.title}
          initialLiked={Boolean(liked)}
          initialLikes={work.likeCount}
          initialShares={work.shareCount}
          commentCount={work.comments.length}
        />
      </article>

      {/* Author Spotlight Box */}
      <Card className="flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3.5">
          <Avatar name={authorName} src={work.author.profile?.avatarUrl} color={work.author.profile?.avatarColor} size={50} />
          <div>
            <p className="text-xs uppercase tracking-wider text-orange-700 font-semibold">Về tác giả</p>
            <p className="text-lg font-semibold text-navy">{authorName}</p>
            <p className="line-clamp-2 text-xs text-muted">{work.author.profile?.bio || "Thành viên sáng tác trên LitVibe."}</p>
          </div>
        </div>
        <Link href={`/authors/${work.author.username}`} className={buttonClasses({ variant: "outline", size: "sm", className: "w-full sm:w-auto sm:shrink-0" })}>
          Xem Hồ sơ tác giả →
        </Link>
      </Card>

      {/* Positive Feedback & Threaded Q&A */}
      <PositiveFeedbackSection
        workId={work.id}
        workAuthorId={work.authorId}
        currentUserId={user.id}
        currentUserRole={user.role}
        comments={work.comments.map((c) => ({
          id: c.id,
          type: c.type,
          content: c.content,
          createdAt: c.createdAt.toISOString(),
          author: {
            id: c.author.id,
            username: c.author.username,
            displayName: c.author.profile?.displayName ?? c.author.fullName,
            avatarUrl: c.author.profile?.avatarUrl ?? null,
            avatarColor: c.author.profile?.avatarColor ?? "#172D4C",
            role: c.author.role.key,
          },
          replies: c.replies.map((r) => ({
            id: r.id,
            content: r.content,
            createdAt: r.createdAt.toISOString(),
            author: {
              id: r.author.id,
              username: r.author.username,
              displayName: r.author.profile?.displayName ?? r.author.fullName,
              avatarUrl: r.author.profile?.avatarUrl ?? null,
              avatarColor: r.author.profile?.avatarColor ?? "#172D4C",
              role: r.author.role.key,
            },
          })),
        }))}
      />
    </div>
  );
}
