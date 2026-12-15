import "server-only";
import { prisma } from "./db";
import type { CurrentUser } from "./auth";
import { CHAT_REACTIONS } from "./chat-constants";

export type AccessibleChatRoom = {
  id: string;
  name: string;
  schoolYear: string;
  chatMuted: boolean;
  homeroomTeacherId: string | null;
  homeroomTeacher: {
    id: string;
    username: string;
    fullName: string;
    displayName: string;
    avatarUrl: string | null;
    avatarColor: string;
  } | null;
  studentCount: number;
  lastMessage: {
    id: string;
    content: string;
    isDeleted: boolean;
    attachmentName: string | null;
    senderName: string;
    createdAt: string;
  } | null;
};

/**
 * Single source of truth for Class Group Chat access:
 * - STUDENT: ONLY their own assigned class (`user.classId`).
 * - TEACHER: ONLY classes where they are the assigned teacher (`homeroomTeacherId === user.id`).
 * - ADMIN: All classes for supervision & support.
 */
export async function canAccessClassChat(user: CurrentUser, classId: string): Promise<boolean> {
  if (!classId) return false;
  if (user.role === "ADMIN") {
    const exists = await prisma.class.findUnique({ where: { id: classId }, select: { id: true } });
    return Boolean(exists);
  }
  if (user.role === "STUDENT") {
    return Boolean(user.classId && user.classId === classId);
  }
  if (user.role === "TEACHER") {
    const cls = await prisma.class.findFirst({
      where: { id: classId, homeroomTeacherId: user.id },
      select: { id: true },
    });
    return Boolean(cls);
  }
  return false;
}

/** Whether the user can moderate (pin, delete others' messages, mute/unmute) in this class room */
export async function canModerateClassChat(user: CurrentUser, classId: string): Promise<boolean> {
  if (user.role === "ADMIN") return true;
  if (user.role === "TEACHER") {
    const cls = await prisma.class.findFirst({
      where: { id: classId, homeroomTeacherId: user.id },
      select: { id: true },
    });
    return Boolean(cls);
  }
  return false;
}

/** List all class chat rooms the current user is allowed to enter */
export async function getAccessibleChatRooms(user: CurrentUser): Promise<AccessibleChatRoom[]> {
  const where =
    user.role === "ADMIN"
      ? {}
      : user.role === "TEACHER"
        ? { homeroomTeacherId: user.id }
        : user.classId
          ? { id: user.classId }
          : { id: "__none__" };

  const classes = await prisma.class.findMany({
    where,
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      schoolYear: true,
      chatMuted: true,
      homeroomTeacherId: true,
      homeroomTeacher: {
        select: {
          id: true,
          username: true,
          fullName: true,
          profile: { select: { displayName: true, avatarUrl: true, avatarColor: true } },
        },
      },
      _count: { select: { students: { where: { role: { key: "STUDENT" }, status: "ACTIVE" } } } },
      chatMessages: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: {
          id: true,
          content: true,
          isDeleted: true,
          attachmentName: true,
          createdAt: true,
          sender: {
            select: {
              fullName: true,
              profile: { select: { displayName: true } },
            },
          },
        },
      },
    },
  });

  return classes.map((c) => {
    const last = c.chatMessages[0];
    return {
      id: c.id,
      name: c.name,
      schoolYear: c.schoolYear,
      chatMuted: c.chatMuted,
      homeroomTeacherId: c.homeroomTeacherId,
      homeroomTeacher: c.homeroomTeacher
        ? {
            id: c.homeroomTeacher.id,
            username: c.homeroomTeacher.username,
            fullName: c.homeroomTeacher.fullName,
            displayName: c.homeroomTeacher.profile?.displayName ?? c.homeroomTeacher.fullName,
            avatarUrl: c.homeroomTeacher.profile?.avatarUrl ?? null,
            avatarColor: c.homeroomTeacher.profile?.avatarColor ?? "#172D4C",
          }
        : null,
      studentCount: c._count.students,
      lastMessage: last
        ? {
            id: last.id,
            content: last.content,
            isDeleted: last.isDeleted,
            attachmentName: last.attachmentName,
            senderName: last.sender.profile?.displayName ?? last.sender.fullName,
            createdAt: last.createdAt.toISOString(),
          }
        : null,
    };
  });
}

export type SerializedChatReaction = {
  emoji: string;
  count: number;
  reactedByMe: boolean;
  users: { id: string; displayName: string }[];
};

export type SerializedChatMessage = {
  id: string;
  classId: string;
  content: string;
  attachmentUrl: string | null;
  attachmentName: string | null;
  attachmentKind: string | null;
  isPinned: boolean;
  isDeleted: boolean;
  createdAt: string;
  sender: {
    id: string;
    username: string;
    displayName: string;
    role: string;
    avatarUrl: string | null;
    avatarColor: string;
  };
  replyTo: {
    id: string;
    content: string;
    isDeleted: boolean;
    senderName: string;
    attachmentName: string | null;
  } | null;
  reactions: SerializedChatReaction[];
};

export const CHAT_MESSAGE_INCLUDE = {
  sender: {
    select: {
      id: true,
      username: true,
      fullName: true,
      role: { select: { key: true } },
      profile: { select: { displayName: true, avatarUrl: true, avatarColor: true } },
    },
  },
  replyTo: {
    select: {
      id: true,
      content: true,
      isDeleted: true,
      attachmentName: true,
      sender: {
        select: {
          fullName: true,
          profile: { select: { displayName: true } },
        },
      },
    },
  },
  reactions: {
    orderBy: { createdAt: "asc" as const },
    select: {
      emoji: true,
      userId: true,
      user: {
        select: {
          id: true,
          fullName: true,
          profile: { select: { displayName: true } },
        },
      },
    },
  },
} as const;

type RawChatReactionRow = {
  emoji: string;
  userId: string;
  user: {
    id: string;
    fullName: string;
    profile: { displayName: string } | null;
  };
};

const EMOJI_ORDER = new Map<string, number>(CHAT_REACTIONS.map((r, i) => [r.emoji, i]));

export function serializeChatReactions(
  rows: RawChatReactionRow[],
  currentUserId: string,
): SerializedChatReaction[] {
  if (rows.length === 0) return [];
  const grouped = new Map<string, { id: string; displayName: string }[]>();
  for (const r of rows) {
    const list = grouped.get(r.emoji) ?? [];
    list.push({
      id: r.user.id,
      displayName: r.user.profile?.displayName ?? r.user.fullName,
    });
    grouped.set(r.emoji, list);
  }
  return Array.from(grouped.entries())
    .map(([emoji, users]) => ({
      emoji,
      count: users.length,
      reactedByMe: users.some((u) => u.id === currentUserId),
      users,
    }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return (EMOJI_ORDER.get(a.emoji) ?? 99) - (EMOJI_ORDER.get(b.emoji) ?? 99);
    });
}

export function serializeChatMessage(
  m: {
    id: string;
    classId: string;
    content: string;
    attachmentKey: string | null;
    attachmentName: string | null;
    attachmentKind: string | null;
    isPinned: boolean;
    isDeleted: boolean;
    createdAt: Date;
    sender: {
      id: string;
      username: string;
      fullName: string;
      role: { key: string };
      profile: { displayName: string; avatarUrl: string | null; avatarColor: string } | null;
    };
    replyTo: {
      id: string;
      content: string;
      isDeleted: boolean;
      attachmentName: string | null;
      sender: {
        fullName: string;
        profile: { displayName: string } | null;
      };
    } | null;
    reactions?: RawChatReactionRow[];
  },
  currentUserId: string,
): SerializedChatMessage {
  return {
    id: m.id,
    classId: m.classId,
    content: m.isDeleted ? "" : m.content,
    attachmentUrl: !m.isDeleted && m.attachmentKey ? `/api/files/${m.attachmentKey}` : null,
    attachmentName: !m.isDeleted ? m.attachmentName : null,
    attachmentKind: !m.isDeleted ? m.attachmentKind : null,
    isPinned: m.isDeleted ? false : m.isPinned,
    isDeleted: m.isDeleted,
    createdAt: m.createdAt.toISOString(),
    sender: {
      id: m.sender.id,
      username: m.sender.username,
      displayName: m.sender.profile?.displayName ?? m.sender.fullName,
      role: m.sender.role.key,
      avatarUrl: m.sender.profile?.avatarUrl ?? null,
      avatarColor: m.sender.profile?.avatarColor ?? "#172D4C",
    },
    replyTo: m.replyTo
      ? {
          id: m.replyTo.id,
          content: m.replyTo.isDeleted ? "" : m.replyTo.content,
          isDeleted: m.replyTo.isDeleted,
          senderName: m.replyTo.sender.profile?.displayName ?? m.replyTo.sender.fullName,
          attachmentName: m.replyTo.isDeleted ? null : m.replyTo.attachmentName,
        }
      : null,
    reactions: m.isDeleted ? [] : serializeChatReactions(m.reactions ?? [], currentUserId),
  };
}

/**
 * Notify all other members of a class (active students + assigned teacher + optional reply target)
 * whenever a new message arrives in the class group chat.
 * Groups consecutive unread chat notifications per (recipient, class) to avoid flooding the bell
 * while bumping `createdAt` and updating the latest sender & preview in real time.
 */
export async function notifyClassChatMessage(params: {
  classId: string;
  className: string;
  messageId: string;
  senderId: string;
  senderName: string;
  recipientIds: string[];
  replyToSenderId?: string | null;
  preview: string;
}) {
  const uniqueRecipients = Array.from(new Set(params.recipientIds)).filter(
    (id) => id && id !== params.senderId,
  );
  if (uniqueRecipients.length === 0) return;

  const baseLink = `/chat?classId=${params.classId}`;
  const link = `${baseLink}&msg=${params.messageId}`;
  const now = new Date();

  const existingUnread = await prisma.notification.findMany({
    where: {
      userId: { in: uniqueRecipients },
      type: "CLASS_CHAT",
      isRead: false,
      OR: [{ link: baseLink }, { link: { startsWith: `${baseLink}&` } }],
    },
    select: { id: true, userId: true },
  });

  const existingByUser = new Map<string, string>();
  for (const row of existingUnread) {
    if (!existingByUser.has(row.userId)) existingByUser.set(row.userId, row.id);
  }

  const toCreate: {
    userId: string;
    type: string;
    title: string;
    message: string;
    link: string;
  }[] = [];
  const toUpdate: Promise<unknown>[] = [];

  for (const recipientId of uniqueRecipients) {
    const isDirectReply = Boolean(params.replyToSenderId && params.replyToSenderId === recipientId);
    const title = isDirectReply
      ? `${params.senderName} đã trả lời bạn · Lớp ${params.className}`
      : `Tin nhắn mới · Lớp ${params.className}`;
    const message = `${params.senderName}: ${params.preview}`.slice(0, 180);

    const existingId = existingByUser.get(recipientId);
    if (existingId) {
      toUpdate.push(
        prisma.notification.update({
          where: { id: existingId },
          data: { title, message, link, createdAt: now },
        }),
      );
    } else {
      toCreate.push({
        userId: recipientId,
        type: "CLASS_CHAT",
        title,
        message,
        link,
      });
    }
  }

  await Promise.all([
    toCreate.length > 0 ? prisma.notification.createMany({ data: toCreate }) : Promise.resolve(),
    ...toUpdate,
  ]);
}

/**
 * Update any existing notifications (chat, @all broadcast, or pin alert — both read & unread)
 * that reference a recalled/removed chat message so its old content is immediately replaced.
 */
export async function syncNotificationsOnMessageRecall(params: {
  classId: string;
  className: string;
  messageId: string;
  senderName: string;
  content: string;
  attachmentName?: string | null;
  attachmentKind?: string | null;
  recalledBySelf: boolean;
}) {
  const baseLink = `/chat?classId=${params.classId}`;
  const exactMsgLink = `${baseLink}&msg=${params.messageId}`;
  const recalledTitle = `Tin nhắn đã được thu hồi · Lớp ${params.className}`;
  const recalledBody = params.recalledBySelf
    ? `${params.senderName}: Tin nhắn đã được thu hồi`
    : "Tin nhắn đã được thu hồi bởi giáo viên";

  // Build legacy message preview candidates so notifications created before `&msg=` are also updated
  const legacyMessages = new Set<string>();
  const trimmed = params.content.trim();
  if (trimmed) {
    legacyMessages.add(`${params.senderName}: ${trimmed.slice(0, 130)}`.slice(0, 180));
    legacyMessages.add(trimmed.slice(0, 150));
    legacyMessages.add(trimmed.slice(0, 140));
  }
  if (params.attachmentKind === "IMAGE") {
    const imgPreview = `đã gửi một hình ảnh${params.attachmentName ? ` (${params.attachmentName})` : ""}`;
    legacyMessages.add(`${params.senderName}: ${imgPreview}`.slice(0, 180));
  } else if (params.attachmentName) {
    legacyMessages.add(`${params.senderName}: đã gửi tệp ${params.attachmentName}`.slice(0, 180));
    legacyMessages.add(params.attachmentName);
  }

  const orConditions: Record<string, unknown>[] = [{ link: exactMsgLink }];
  if (legacyMessages.size > 0) {
    orConditions.push({
      link: baseLink,
      message: { in: Array.from(legacyMessages) },
    });
  }

  await prisma.notification.updateMany({
    where: {
      OR: orConditions,
    },
    data: {
      title: recalledTitle,
      message: recalledBody,
      link: baseLink,
    },
  });
}

/** Mark unread CLASS_CHAT notifications for a specific class as read when user views that room */
export async function markClassChatNotificationsRead(userId: string, classId: string) {
  const baseLink = `/chat?classId=${classId}`;
  await prisma.notification.updateMany({
    where: {
      userId,
      type: "CLASS_CHAT",
      isRead: false,
      OR: [{ link: baseLink }, { link: { startsWith: `${baseLink}&` } }],
    },
    data: { isRead: true },
  });
}

/** Map of classId -> unread CLASS_CHAT notification count for the current user */
export async function getUnreadChatCountsByClass(userId: string): Promise<Record<string, number>> {
  const rows = await prisma.notification.findMany({
    where: {
      userId,
      type: "CLASS_CHAT",
      isRead: false,
      link: { startsWith: "/chat?classId=" },
    },
    select: { link: true },
  });
  const counts: Record<string, number> = {};
  for (const r of rows) {
    if (!r.link) continue;
    const classId = r.link.slice("/chat?classId=".length).split("&")[0];
    if (classId) counts[classId] = (counts[classId] ?? 0) + 1;
  }
  return counts;
}
