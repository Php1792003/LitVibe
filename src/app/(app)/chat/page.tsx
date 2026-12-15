import Link from "next/link";
import type { Metadata } from "next";
import { MessageCircleMore, Shapes } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import {
  CHAT_MESSAGE_INCLUDE,
  getAccessibleChatRooms,
  getUnreadChatCountsByClass,
  markClassChatNotificationsRead,
  serializeChatMessage,
} from "@/lib/chat-access";
import { EmptyState, PageHeader } from "@/components/ui/card";
import { buttonClasses } from "@/components/ui/button";
import { ClassChatClient, type ChatMember } from "./class-chat-client";

export const metadata: Metadata = { title: "Thảo luận lớp học" };

export default async function ClassChatPage({
  searchParams,
}: {
  searchParams: Promise<{ classId?: string }>;
}) {
  const user = await requireUser();
  const { classId } = await searchParams;
  const rooms = await getAccessibleChatRooms(user);

  if (rooms.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Cộng đồng lớp học · LitVibe"
          title="Thảo luận nhóm lớp"
          description="Không gian trao đổi bài học, soạn đề cương và chia sẻ cảm hứng viết giữa học sinh cùng lớp và giáo viên được phân công."
        />
        <EmptyState
          icon={MessageCircleMore}
          title={
            user.role === "TEACHER"
              ? "Bạn chưa được phân công lớp giảng dạy nào"
              : user.role === "ADMIN"
                ? "Chưa có lớp học nào trong hệ thống"
                : "Bạn chưa được xếp vào lớp học nào"
          }
          description={
            user.role === "TEACHER"
              ? "Phòng thảo luận tự động hiển thị đúng các lớp bạn được phân công giảng dạy. Vui lòng liên hệ Quản trị viên để gán lớp cho bạn."
              : user.role === "ADMIN"
                ? "Hãy tạo lớp học và phân công giáo viên trong khu vực Quản lý lớp học để mở phòng thảo luận."
                : "Hãy liên hệ giáo viên Ngữ văn hoặc quản trị viên để được thêm vào lớp học của bạn."
          }
          action={
            user.role === "ADMIN" ? (
              <Link href="/admin/classes" className={buttonClasses()}>
                <Shapes /> Mở Quản lý lớp học
              </Link>
            ) : (
              <Link href="/dashboard" className={buttonClasses({ variant: "outline" })}>
                Về Trang chủ
              </Link>
            )
          }
        />
      </div>
    );
  }

  const activeRoom = rooms.find((r) => r.id === classId) ?? rooms[0];

  // Clear unread chat notifications for the room the user just opened
  await markClassChatNotificationsRead(user.id, activeRoom.id);

  const [classDetail, recentDesc, pinnedRows, initialUnreadByClass] = await Promise.all([
    prisma.class.findUnique({
      where: { id: activeRoom.id },
      select: {
        homeroomTeacher: {
          select: {
            id: true,
            username: true,
            fullName: true,
            profile: { select: { displayName: true, avatarUrl: true, avatarColor: true } },
          },
        },
        students: {
          where: { role: { key: "STUDENT" }, status: "ACTIVE" },
          orderBy: { fullName: "asc" },
          select: {
            id: true,
            username: true,
            fullName: true,
            profile: { select: { displayName: true, avatarUrl: true, avatarColor: true } },
          },
        },
      },
    }),
    prisma.classChatMessage.findMany({
      where: { classId: activeRoom.id },
      orderBy: { createdAt: "desc" },
      take: 120,
      include: CHAT_MESSAGE_INCLUDE,
    }),
    prisma.classChatMessage.findMany({
      where: { classId: activeRoom.id, isPinned: true, isDeleted: false },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: CHAT_MESSAGE_INCLUDE,
    }),
    getUnreadChatCountsByClass(user.id),
  ]);

  const members: ChatMember[] = [];
  if (classDetail?.homeroomTeacher) {
    const t = classDetail.homeroomTeacher;
    members.push({
      id: t.id,
      username: t.username,
      displayName: t.profile?.displayName ?? t.fullName,
      avatarUrl: t.profile?.avatarUrl ?? null,
      avatarColor: t.profile?.avatarColor ?? "#172D4C",
      role: "TEACHER",
    });
  }
  for (const s of classDetail?.students ?? []) {
    members.push({
      id: s.id,
      username: s.username,
      displayName: s.profile?.displayName ?? s.fullName,
      avatarUrl: s.profile?.avatarUrl ?? null,
      avatarColor: s.profile?.avatarColor ?? "#172D4C",
      role: "STUDENT",
    });
  }

  const canModerate =
    user.role === "ADMIN" || (user.role === "TEACHER" && activeRoom.homeroomTeacherId === user.id);

  return (
    <ClassChatClient
      currentUser={{
        id: user.id,
        role: user.role,
        displayName: user.displayName,
      }}
      rooms={rooms}
      activeRoom={activeRoom}
      initialMessages={recentDesc.reverse().map((m) => serializeChatMessage(m, user.id))}
      initialPinned={pinnedRows.map((m) => serializeChatMessage(m, user.id))}
      initialUnreadByClass={initialUnreadByClass}
      members={members}
      canModerate={canModerate}
    />
  );
}
