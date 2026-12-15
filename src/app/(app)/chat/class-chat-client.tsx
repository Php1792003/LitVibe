"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowDown,
  BellRing,
  Check,
  Download,
  FileText,
  GraduationCap,
  Info,
  Loader2,
  Lock,
  Megaphone,
  MessageCircleMore,
  PanelRightClose,
  PanelRightOpen,
  Paperclip,
  Pin,
  PinOff,
  Reply,
  Search,
  Send,
  ShieldCheck,
  SmilePlus,
  Sparkles,
  Trash2,
  Unlock,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { Avatar } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/client";
import { startNavigationLoading } from "@/components/ui/navigation-loader";
import type {
  AccessibleChatRoom,
  SerializedChatMessage,
  SerializedChatReaction,
} from "@/lib/chat-access";
import { CHAT_REACTIONS, CHAT_REACTION_LABEL } from "@/lib/chat-constants";
import {
  CHAT_SOUND_TONES,
  SOUND_SETTINGS_EVENT,
  getChatSoundTone,
  initChatSoundUnlock,
  isChatSoundMuted,
  playChatNotificationChime,
  setChatSoundMuted,
  setChatSoundTone,
  type ChatSoundTone,
} from "@/lib/chat-sound";
import type { RoleKey } from "@/lib/constants";
import { cn, timeAgo } from "@/lib/utils";

export type ChatMember = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  avatarColor: string;
  role: "TEACHER" | "STUDENT";
};

type PendingAttachment = {
  storageKey: string;
  fileName: string;
  kind: "IMAGE" | "DOCUMENT";
  url: string;
};

const QUICK_STARTERS = [
  "Chào thầy/cô và cả lớp mình nhé!",
  "Các bạn đã soạn xong đề cương bài mới chưa?",
  "Mọi người cùng trao đổi ý tưởng viết bài tuần này nhé!",
];

function formatClock(iso: string) {
  return new Intl.DateTimeFormat("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function formatDayLabel(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
  if (sameDay(d, now)) return "Hôm nay";
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(d, yesterday)) return "Hôm qua";
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

export function ClassChatClient({
  currentUser,
  rooms,
  activeRoom,
  initialMessages,
  initialPinned,
  initialUnreadByClass = {},
  members,
  canModerate,
}: {
  currentUser: { id: string; role: RoleKey; displayName: string };
  rooms: AccessibleChatRoom[];
  activeRoom: AccessibleChatRoom;
  initialMessages: SerializedChatMessage[];
  initialPinned: SerializedChatMessage[];
  initialUnreadByClass?: Record<string, number>;
  members: ChatMember[];
  canModerate: boolean;
}) {
  const router = useRouter();
  const [messages, setMessages] = React.useState<SerializedChatMessage[]>(initialMessages);
  const [pinned, setPinned] = React.useState<SerializedChatMessage[]>(initialPinned);
  const [chatMuted, setChatMuted] = React.useState(activeRoom.chatMuted);
  const [unreadByClass, setUnreadByClass] =
    React.useState<Record<string, number>>(initialUnreadByClass);

  const [text, setText] = React.useState("");
  const [replyTo, setReplyTo] = React.useState<SerializedChatMessage | null>(null);
  const [attachment, setAttachment] = React.useState<PendingAttachment | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [sending, setSending] = React.useState(false);
  const [togglingMute, setTogglingMute] = React.useState(false);

  // Panels, popovers, & modals
  const [rightPanelOpen, setRightPanelOpen] = React.useState(true);
  const [rightTab, setRightTab] = React.useState<"members" | "media">("members");
  const [memberSearch, setMemberSearch] = React.useState("");
  const [roomSearch, setRoomSearch] = React.useState("");
  const [mobileInfoOpen, setMobileInfoOpen] = React.useState(false);

  const [pickerMsgId, setPickerMsgId] = React.useState<string | null>(null);
  const [mobileActionMsgId, setMobileActionMsgId] = React.useState<string | null>(null);
  const [reactionDetailMsgId, setReactionDetailMsgId] = React.useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<SerializedChatMessage | null>(null);
  const [deleting, setDeleting] = React.useState(false);
  const [lightbox, setLightbox] = React.useState<{ url: string; name: string } | null>(null);

  // Incoming alert UI state
  const [incomingBanner, setIncomingBanner] = React.useState<{
    senderName: string;
    count: number;
  } | null>(null);
  const [soundMuted, setSoundMuted] = React.useState(false);
  const [soundTone, setSoundTone] = React.useState<ChatSoundTone>("chime");
  const [soundMenuOpen, setSoundMenuOpen] = React.useState(false);

  const feedRef = React.useRef<HTMLDivElement>(null);
  const bottomRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const nearBottomRef = React.useRef(true);
  const knownIdsRef = React.useRef<Set<string>>(new Set(initialMessages.map((m) => m.id)));
  const reactingKeysRef = React.useRef<Set<string>>(new Set());
  const baseTitleRef = React.useRef<string>("");
  const hiddenUnreadRef = React.useRef(0);
  const syncVersionRef = React.useRef<string>("");

  // Hydrate sound preference & unlock audio engine on first gesture
  React.useEffect(() => {
    initChatSoundUnlock();
    const syncSound = () => {
      setSoundMuted(isChatSoundMuted());
      setSoundTone(getChatSoundTone());
    };
    syncSound();
    baseTitleRef.current = document.title;
    window.addEventListener(SOUND_SETTINGS_EVENT, syncSound);
    return () => window.removeEventListener(SOUND_SETTINGS_EVENT, syncSound);
  }, []);

  // Announce active room to NotificationBell so it suppresses duplicate global toasts for THIS room
  React.useEffect(() => {
    document.documentElement.dataset.activeChatClassId = activeRoom.id;
    // Also tell Header Bell & Sidebar to sync immediately since server just marked this room read
    window.dispatchEvent(new Event("litvibe:notifications-sync"));
    return () => {
      if (document.documentElement.dataset.activeChatClassId === activeRoom.id) {
        delete document.documentElement.dataset.activeChatClassId;
      }
    };
  }, [activeRoom.id]);

  // Listen to global unread-chat events from Header Bell to keep multi-class badges synced
  React.useEffect(() => {
    const onUnreadChat = (e: Event) => {
      const detail = (e as CustomEvent<{ byClass?: Record<string, number> }>).detail;
      if (detail?.byClass) {
        setUnreadByClass(detail.byClass);
      }
    };
    window.addEventListener("litvibe:unread-chat", onUnreadChat);
    return () => window.removeEventListener("litvibe:unread-chat", onUnreadChat);
  }, []);

  // Reset local state when switching class rooms
  React.useEffect(() => {
    setMessages(initialMessages);
    setPinned(initialPinned);
    setChatMuted(activeRoom.chatMuted);
    setUnreadByClass(initialUnreadByClass);
    setReplyTo(null);
    setAttachment(null);
    setText("");
    setIncomingBanner(null);
    setPickerMsgId(null);
    setMobileActionMsgId(null);
    setReactionDetailMsgId(null);
    knownIdsRef.current = new Set(initialMessages.map((m) => m.id));
    hiddenUnreadRef.current = 0;
    syncVersionRef.current = "";
    if (baseTitleRef.current) document.title = baseTitleRef.current;

    requestAnimationFrame(() => {
      bottomRef.current?.scrollIntoView({ behavior: "auto" });
    });
  }, [activeRoom.id, initialMessages, initialPinned, activeRoom.chatMuted, initialUnreadByClass]);

  // Auto-resize composer textarea cleanly
  React.useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [text]);

  // Real-time background sync with fingerprint skip (zero heavy payload when room is unchanged)
  const syncRoom = React.useCallback(
    async (signal?: AbortSignal, forceFull = false) => {
      try {
        const markRead = document.visibilityState === "visible" ? "1" : "0";
        const vQuery =
          !forceFull && syncVersionRef.current
            ? `&v=${encodeURIComponent(syncVersionRef.current)}`
            : "";
        const res = await fetch(
          `/api/chat/${activeRoom.id}?limit=120&markRead=${markRead}${vQuery}`,
          {
            cache: "no-store",
            signal,
          },
        );
        if (!res.ok) return;
        const json = await res.json();
        if (!json.ok) return;

        if (typeof json.version === "string") {
          syncVersionRef.current = json.version;
        }
        setChatMuted(Boolean(json.chatMuted));
        if (json.unreadChatByClass) {
          setUnreadByClass(json.unreadChatByClass);
        }

        if (json.unchanged) {
          return;
        }

        const incoming: SerializedChatMessage[] = json.messages ?? [];
        const newlyArrived = incoming.filter((m) => !knownIdsRef.current.has(m.id));
        const fromOthers = newlyArrived.filter(
          (m) => m.sender.id !== currentUser.id && !m.isDeleted,
        );

        for (const m of incoming) knownIdsRef.current.add(m.id);

        setMessages(incoming);
        setPinned(json.pinnedMessages ?? []);

        if (fromOthers.length > 0) {
          const latestOther = fromOthers[fromOthers.length - 1];
          playChatNotificationChime();

          if (document.hidden) {
            hiddenUnreadRef.current += fromOthers.length;
            const base = baseTitleRef.current || "Thảo luận lớp học · LitVibe";
            document.title = `(${hiddenUnreadRef.current}) Tin nhắn mới · ${base}`;
          } else {
            // Let Header Bell & Sidebar know we read the incoming message immediately
            window.dispatchEvent(new Event("litvibe:notifications-sync"));
          }

          if (nearBottomRef.current) {
            requestAnimationFrame(() => {
              bottomRef.current?.scrollIntoView({ behavior: "smooth" });
            });
          } else {
            setIncomingBanner((prev) => ({
              senderName: latestOther.sender.displayName,
              count: (prev?.count ?? 0) + fromOthers.length,
            }));
          }
        }
      } catch {
        /* ignore transient network/abort errors */
      }
    },
    [activeRoom.id, currentUser.id],
  );

  React.useEffect(() => {
    const ac = new AbortController();
    let timer: ReturnType<typeof setTimeout> | null = null;
    let active = true;

    const schedule = () => {
      if (!active) return;
      const delay = document.hidden ? 12000 : 4000;
      timer = setTimeout(async () => {
        await syncRoom(ac.signal);
        schedule();
      }, delay);
    };
    schedule();

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        hiddenUnreadRef.current = 0;
        if (baseTitleRef.current) document.title = baseTitleRef.current;
        void syncRoom(ac.signal);
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      ac.abort();
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      if (baseTitleRef.current) document.title = baseTitleRef.current;
    };
  }, [syncRoom]);

  // Close emoji reaction picker, sound popover, or mobile action bar on outside click or Escape
  React.useEffect(() => {
    if (!pickerMsgId && !mobileActionMsgId && !soundMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (pickerMsgId && !target?.closest("[data-reaction-picker]")) {
        setPickerMsgId(null);
      }
      if (mobileActionMsgId && !target?.closest("[data-mobile-msg-zone]")) {
        setMobileActionMsgId(null);
      }
      if (soundMenuOpen && !target?.closest("[data-sound-popover]")) {
        setSoundMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPickerMsgId(null);
        setMobileActionMsgId(null);
        setSoundMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [pickerMsgId, mobileActionMsgId, soundMenuOpen]);

  function handleFeedScroll() {
    const el = feedRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const isNear = distanceFromBottom < 120;
    nearBottomRef.current = isNear;
    if (isNear) setIncomingBanner(null);
  }

  function jumpToBottom() {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    setIncomingBanner(null);
  }

  function jumpToMessage(id: string) {
    const el = document.getElementById(`chat-msg-${id}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("ring-2", "ring-orange/80", "bg-orange-50/60");
      setTimeout(() => {
        el.classList.remove("ring-2", "ring-orange/80", "bg-orange-50/60");
      }, 1500);
    }
  }

  function handleToggleSound() {
    const next = !soundMuted;
    setSoundMuted(next);
    setChatSoundMuted(next);
    if (!next) {
      playChatNotificationChime({ tone: soundTone, forcePreview: true });
      toast.success("Đã bật âm báo khi có tin nhắn mới.");
    } else {
      toast.info("Đã tắt âm báo tin nhắn.");
    }
  }

  function handleSelectTone(tone: ChatSoundTone) {
    setSoundTone(tone);
    setChatSoundTone(tone);
    if (soundMuted) {
      setSoundMuted(false);
      setChatSoundMuted(false);
    }
    playChatNotificationChime({ tone, forcePreview: true });
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploading(true);
    try {
      const fd = new FormData();
      fd.set("scope", "chat");
      fd.set("classId", activeRoom.id);
      fd.set("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast.error(json.error || "Không thể tải tệp lên.");
        return;
      }
      setAttachment({
        storageKey: json.file.storageKey,
        fileName: json.file.fileName,
        kind: json.file.kind === "IMAGE" ? "IMAGE" : "DOCUMENT",
        url: json.url,
      });
      inputRef.current?.focus();
    } catch {
      toast.error("Lỗi kết nối khi tải tệp.");
    } finally {
      setUploading(false);
    }
  }

  async function handleSend(e?: React.FormEvent, presetText?: string) {
    e?.preventDefault();
    const content = (presetText ?? text).trim();
    if (!content && !attachment) return;
    if (sending) return;

    setSending(true);
    try {
      const res = await fetch(`/api/chat/${activeRoom.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content,
          replyToId: replyTo?.id ?? null,
          attachmentKey: attachment?.storageKey ?? null,
          attachmentName: attachment?.fileName ?? null,
          attachmentKind: attachment?.kind ?? null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast.error(json.error || "Không thể gửi tin nhắn.");
        return;
      }
      knownIdsRef.current.add(json.message.id);
      syncVersionRef.current = "";
      setMessages((prev) =>
        prev.some((m) => m.id === json.message.id) ? prev : [...prev, json.message],
      );
      setText("");
      setReplyTo(null);
      setAttachment(null);
      nearBottomRef.current = true;
      setIncomingBanner(null);
      requestAnimationFrame(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
      });
    } catch {
      toast.error("Lỗi kết nối khi gửi tin nhắn.");
    } finally {
      setSending(false);
    }
  }

  async function handleToggleReaction(msg: SerializedChatMessage, emoji: string) {
    if (msg.isDeleted) return;
    const lockKey = `${msg.id}:${emoji}`;
    if (reactingKeysRef.current.has(lockKey)) return;
    reactingKeysRef.current.add(lockKey);
    setPickerMsgId(null);
    setMobileActionMsgId(null);

    const prevReactions = msg.reactions;
    const emojiOrder = new Map<string, number>(CHAT_REACTIONS.map((r, i) => [r.emoji, i]));
    const existing = prevReactions.find((r) => r.emoji === emoji);
    let optimistic: SerializedChatReaction[];

    if (existing) {
      if (existing.reactedByMe) {
        const remainingUsers = existing.users.filter((u) => u.id !== currentUser.id);
        optimistic =
          remainingUsers.length > 0
            ? prevReactions.map((r) =>
                r.emoji === emoji
                  ? { ...r, count: remainingUsers.length, reactedByMe: false, users: remainingUsers }
                  : r,
              )
            : prevReactions.filter((r) => r.emoji !== emoji);
      } else {
        const nextUsers = [
          ...existing.users,
          { id: currentUser.id, displayName: currentUser.displayName },
        ];
        optimistic = prevReactions.map((r) =>
          r.emoji === emoji
            ? { ...r, count: nextUsers.length, reactedByMe: true, users: nextUsers }
            : r,
        );
      }
    } else {
      optimistic = [
        ...prevReactions,
        {
          emoji,
          count: 1,
          reactedByMe: true,
          users: [{ id: currentUser.id, displayName: currentUser.displayName }],
        },
      ];
    }

    optimistic = [...optimistic].sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return (emojiOrder.get(a.emoji) ?? 99) - (emojiOrder.get(b.emoji) ?? 99);
    });

    setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, reactions: optimistic } : m)));

    try {
      const res = await fetch(`/api/chat/${activeRoom.id}/${msg.id}/reactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emoji }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setMessages((prev) =>
          prev.map((m) => (m.id === msg.id ? { ...m, reactions: prevReactions } : m)),
        );
        toast.error(json.error || "Không thể thả cảm xúc.");
        return;
      }
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, reactions: json.reactions } : m)),
      );
      syncVersionRef.current = "";
    } catch {
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, reactions: prevReactions } : m)),
      );
      toast.error("Lỗi kết nối khi thả cảm xúc.");
    } finally {
      reactingKeysRef.current.delete(lockKey);
    }
  }

  async function handlePinToggle(msg: SerializedChatMessage) {
    setMobileActionMsgId(null);
    const action = msg.isPinned ? "UNPIN" : "PIN";
    try {
      const res = await fetch(`/api/chat/${activeRoom.id}/${msg.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast.error(json.error || "Không thể cập nhật ghim tin nhắn.");
        return;
      }
      toast.success(
        action === "PIN" ? "Đã ghim tin nhắn lên đầu phòng chat lớp." : "Đã bỏ ghim tin nhắn.",
      );
      await syncRoom(undefined, true);
    } catch {
      toast.error("Lỗi kết nối.");
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/chat/${activeRoom.id}/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast.error(json.error || "Không thể thu hồi tin nhắn.");
        return;
      }
      toast.success(
        deleteTarget.sender.id === currentUser.id
          ? "Đã thu hồi tin nhắn."
          : "Đã gỡ tin nhắn khỏi phòng chat.",
      );
      setDeleteTarget(null);
      await syncRoom(undefined, true);
    } catch {
      toast.error("Lỗi kết nối.");
    } finally {
      setDeleting(false);
    }
  }

  async function handleToggleMute() {
    setTogglingMute(true);
    try {
      const next = !chatMuted;
      const res = await fetch(`/api/chat/${activeRoom.id}/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chatMuted: next }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast.error(json.error || "Không thể thay đổi trạng thái phòng chat.");
        return;
      }
      setChatMuted(json.chatMuted);
      toast.success(
        json.chatMuted
          ? `Đã tạm khóa chat học sinh lớp ${activeRoom.name}.`
          : `Đã mở lại thảo luận cho học sinh lớp ${activeRoom.name}.`,
      );
    } catch {
      toast.error("Lỗi kết nối.");
    } finally {
      setTogglingMute(false);
    }
  }

  function insertBroadcastMention() {
    setText((prev) => {
      if (prev.includes("@cả lớp")) return prev;
      return prev ? `@cả lớp ${prev}` : "@cả lớp ";
    });
    inputRef.current?.focus();
  }

  const teacherMember = members.find((m) => m.role === "TEACHER") ?? null;
  const studentMembers = members.filter((m) => m.role === "STUDENT");
  const filteredStudents = React.useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return studentMembers;
    return studentMembers.filter(
      (s) => s.displayName.toLowerCase().includes(q) || s.username.toLowerCase().includes(q),
    );
  }, [memberSearch, studentMembers]);

  const filteredRooms = React.useMemo(() => {
    const q = roomSearch.trim().toLowerCase();
    if (!q) return rooms;
    return rooms.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        (r.homeroomTeacher?.displayName.toLowerCase().includes(q) ?? false),
    );
  }, [roomSearch, rooms]);

  const sharedImages = React.useMemo(
    () =>
      messages
        .filter((m) => !m.isDeleted && m.attachmentUrl && m.attachmentKind === "IMAGE")
        .slice(-12)
        .reverse(),
    [messages],
  );

  const sharedDocs = React.useMemo(
    () =>
      messages
        .filter((m) => !m.isDeleted && m.attachmentUrl && m.attachmentKind !== "IMAGE")
        .slice(-10)
        .reverse(),
    [messages],
  );

  const totalMembers = members.length;
  const isInputBlocked = chatMuted && !canModerate;
  const topPinned = pinned[0] ?? null;
  const reactionDetailMsg = reactionDetailMsgId
    ? messages.find((m) => m.id === reactionDetailMsgId) ?? null
    : null;

  // Shared Info Panel Content (used in both Desktop right pane & Mobile/Tablet drawer)
  const infoPanelContent = (
    <div className="flex h-full flex-col">
      {/* Compact Class Crest Banner */}
      <div className="border-b border-line bg-gradient-to-br from-[#FAF7F0] to-white px-4 py-4">
        <div className="flex items-center gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-navy to-navy-800 font-display text-sm font-bold text-orange shadow-xs">
            {activeRoom.name}
          </div>
          <div className="min-w-0">
            <h3 className="truncate font-sans text-sm font-bold text-navy">
              Lớp {activeRoom.name}
            </h3>
            <p className="text-xs text-muted">
              Năm học {activeRoom.schoolYear} · {totalMembers} thành viên
            </p>
          </div>
        </div>

        {/* Clean 2-tab switcher */}
        <div className="mt-3.5 grid grid-cols-2 gap-1 rounded-xl border border-line bg-paper p-1">
          <button
            type="button"
            onClick={() => setRightTab("members")}
            className={cn(
              "rounded-lg px-2.5 py-1.5 text-xs font-semibold transition",
              rightTab === "members"
                ? "bg-white text-navy shadow-2xs"
                : "text-muted hover:text-navy",
            )}
          >
            Thành viên ({totalMembers})
          </button>
          <button
            type="button"
            onClick={() => setRightTab("media")}
            className={cn(
              "rounded-lg px-2.5 py-1.5 text-xs font-semibold transition",
              rightTab === "media"
                ? "bg-white text-navy shadow-2xs"
                : "text-muted hover:text-navy",
            )}
          >
            Tệp & Ghim ({pinned.length + sharedImages.length + sharedDocs.length})
          </button>
        </div>
      </div>

      {/* Panel Body */}
      <div className="scrollbar-thin flex-1 space-y-5 overflow-y-auto p-4">
        {rightTab === "members" ? (
          <>
            <div>
              <p className="mb-2 text-[10.5px] font-bold uppercase tracking-[0.14em] text-orange-700">
                Giáo viên phụ trách
              </p>
              {teacherMember ? (
                <Link
                  href={`/authors/${teacherMember.username}`}
                  onClick={() => setMobileInfoOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl border border-orange/35 bg-gradient-to-r from-[#FFF9F0] to-white p-2.5 shadow-2xs transition hover:border-orange"
                >
                  <Avatar
                    name={teacherMember.displayName}
                    src={teacherMember.avatarUrl}
                    color={teacherMember.avatarColor}
                    size={38}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-semibold text-navy">
                      {teacherMember.displayName}
                    </p>
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-orange-700">
                      <GraduationCap className="size-3.5" /> Giáo viên lớp {activeRoom.name}
                    </span>
                  </div>
                </Link>
              ) : (
                <p className="rounded-xl border border-dashed border-line bg-paper px-3 py-2.5 text-xs text-muted">
                  Chưa phân công giáo viên cho lớp này.
                </p>
              )}
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-muted">
                  Học sinh ({studentMembers.length})
                </p>
              </div>

              {studentMembers.length > 4 && (
                <div className="relative mb-2.5">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
                  <input
                    type="text"
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="Tìm học sinh trong lớp..."
                    className="h-8 w-full rounded-lg border border-line bg-paper pl-8 pr-2.5 text-xs text-ink placeholder:text-muted/75 focus:border-navy-200 focus:bg-white focus:outline-none"
                  />
                </div>
              )}

              {filteredStudents.length === 0 ? (
                <p className="py-2 text-xs text-muted">
                  {studentMembers.length === 0
                    ? "Chưa có học sinh nào trong lớp."
                    : "Không tìm thấy học sinh phù hợp."}
                </p>
              ) : (
                <ul className="space-y-0.5">
                  {filteredStudents.map((st) => (
                    <li key={st.id}>
                      <Link
                        href={`/authors/${st.username}`}
                        onClick={() => setMobileInfoOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 transition hover:bg-cream"
                      >
                        <Avatar
                          name={st.displayName}
                          src={st.avatarUrl}
                          color={st.avatarColor}
                          size={30}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-medium text-navy">
                            {st.displayName}
                            {st.id === currentUser.id && (
                              <span className="ml-1 text-[11px] font-semibold text-orange-700">
                                (Bạn)
                              </span>
                            )}
                          </p>
                          <p className="truncate text-[11px] text-muted">@{st.username}</p>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        ) : (
          <>
            {/* Pinned Messages List */}
            <div>
              <p className="mb-2 text-[10.5px] font-bold uppercase tracking-[0.14em] text-orange-700">
                Tin nhắn đã ghim ({pinned.length})
              </p>
              {pinned.length === 0 ? (
                <p className="rounded-xl border border-dashed border-line bg-paper px-3 py-3 text-xs text-muted">
                  Chưa có tin nhắn nào được ghim trong lớp.
                </p>
              ) : (
                <div className="space-y-2">
                  {pinned.map((pm) => (
                    <div
                      key={pm.id}
                      className="rounded-xl border border-orange/25 bg-[#FFF9F0] p-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-semibold text-navy">
                          {pm.sender.displayName}
                        </span>
                        <span className="shrink-0 text-[10.5px] text-muted">
                          {timeAgo(pm.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-ink/85">
                        {pm.content || pm.attachmentName || "Tệp đính kèm"}
                      </p>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setMobileInfoOpen(false);
                            jumpToMessage(pm.id);
                          }}
                          className="font-semibold text-orange-700 hover:underline"
                        >
                          Đi tới tin nhắn →
                        </button>
                        {canModerate && (
                          <button
                            type="button"
                            onClick={() => handlePinToggle(pm)}
                            className="text-muted hover:text-rose"
                          >
                            Bỏ ghim
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Shared Images Gallery */}
            <div>
              <p className="mb-2 text-[10.5px] font-bold uppercase tracking-[0.14em] text-muted">
                Hình ảnh đã gửi ({sharedImages.length})
              </p>
              {sharedImages.length === 0 ? (
                <p className="text-xs text-muted">Chưa có hình ảnh nào được chia sẻ.</p>
              ) : (
                <div className="grid grid-cols-3 gap-1.5">
                  {sharedImages.map((img) => (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() =>
                        setLightbox({
                          url: img.attachmentUrl!,
                          name: img.attachmentName || "Ảnh lớp học",
                        })
                      }
                      className="group relative aspect-square overflow-hidden rounded-lg border border-line bg-paper"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={img.attachmentUrl!}
                        alt={img.attachmentName || "Ảnh"}
                        className="size-full object-cover transition duration-200 group-hover:scale-105"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Shared Documents */}
            <div>
              <p className="mb-2 text-[10.5px] font-bold uppercase tracking-[0.14em] text-muted">
                Tài liệu lớp học ({sharedDocs.length})
              </p>
              {sharedDocs.length === 0 ? (
                <p className="text-xs text-muted">Chưa có tài liệu nào được gửi.</p>
              ) : (
                <ul className="space-y-1.5">
                  {sharedDocs.map((doc) => (
                    <li key={doc.id}>
                      <a
                        href={`${doc.attachmentUrl}?download=1`}
                        className="flex items-center gap-2 rounded-xl border border-line bg-paper px-2.5 py-2 text-xs transition hover:border-navy-200 hover:bg-white"
                      >
                        <FileText className="size-4 shrink-0 text-orange" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium text-navy">
                            {doc.attachmentName || "Tài liệu"}
                          </p>
                          <p className="truncate text-[10.5px] text-muted">
                            {doc.sender.displayName} · {timeAgo(doc.createdAt)}
                          </p>
                        </div>
                        <Download className="size-3.5 shrink-0 text-muted" />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}

        <div className="rounded-xl border border-line bg-paper p-3 text-[11.5px] leading-relaxed text-muted">
          <p className="flex items-center gap-1.5 font-semibold text-navy">
            <ShieldCheck className="size-3.5 text-teal" /> Văn hóa thảo luận
          </p>
          <p className="mt-1">
            Trao đổi văn minh, tôn trọng thầy cô và bạn học. Tin nhắn mới sẽ tự động gửi thông báo
            tới các thành viên trong lớp.
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5 animate-fade-up sm:gap-3">
      {/* Mobile / Tablet Multi-Class Switcher Strip */}
      {rooms.length > 1 && (
        <div className="scrollbar-thin -mx-1 flex shrink-0 gap-2 overflow-x-auto px-1 pb-0.5 lg:hidden">
          {rooms.map((r) => {
            const active = r.id === activeRoom.id;
            const roomUnread = active ? 0 : unreadByClass[r.id] ?? 0;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  const dest = `/chat?classId=${r.id}`;
                  startNavigationLoading(dest);
                  router.push(dest);
                }}
                className={cn(
                  "inline-flex min-h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-semibold transition",
                  active
                    ? "border-navy bg-navy text-white shadow-xs"
                    : "border-line bg-white text-navy hover:border-navy-200",
                )}
              >
                <span>Lớp {r.name}</span>
                {roomUnread > 0 ? (
                  <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-orange px-1.5 py-0.5 text-[10px] font-bold text-navy">
                    {roomUnread > 9 ? "9+" : roomUnread}
                  </span>
                ) : (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[10.5px]",
                      active ? "bg-white/15 text-white/90" : "bg-cream-200 text-muted",
                    )}
                  >
                    {r.studentCount + (r.homeroomTeacher ? 1 : 0)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Unified Professional Split-Pane Chat Workspace */}
      <div className="flex min-h-[440px] flex-1 overflow-hidden rounded-2xl border border-line bg-white shadow-[0_1px_2px_rgba(23,45,76,0.04),0_12px_32px_-12px_rgba(23,45,76,0.14)]">
        {/* LEFT PANE: Class Switcher (Desktop lg+ when user has > 1 class) */}
        {rooms.length > 1 && (
          <aside className="hidden w-[272px] shrink-0 flex-col border-r border-line bg-white lg:flex">
            <div className="border-b border-line bg-[#FAF8F4] px-4 py-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-orange-700">
                    Phòng thảo luận
                  </p>
                  <h2 className="mt-0.5 font-sans text-sm font-bold text-navy">
                    Các lớp phụ trách
                  </h2>
                </div>
                <span className="rounded-full bg-navy-50 px-2 py-0.5 text-xs font-bold text-navy">
                  {rooms.length}
                </span>
              </div>
              {rooms.length > 4 && (
                <div className="relative mt-2.5">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
                  <input
                    type="text"
                    value={roomSearch}
                    onChange={(e) => setRoomSearch(e.target.value)}
                    placeholder="Tìm nhanh tên lớp..."
                    className="h-8 w-full rounded-lg border border-line bg-white pl-8 pr-2.5 text-xs placeholder:text-muted/75 focus:border-navy-200 focus:outline-none"
                  />
                </div>
              )}
            </div>

            <div className="scrollbar-thin flex-1 divide-y divide-line/60 overflow-y-auto">
              {filteredRooms.map((r) => {
                const active = r.id === activeRoom.id;
                const roomUnread = active ? 0 : unreadByClass[r.id] ?? 0;
                const preview = r.lastMessage
                  ? r.lastMessage.isDeleted
                    ? "Tin nhắn đã được thu hồi"
                    : `${r.lastMessage.senderName}: ${
                        r.lastMessage.content || r.lastMessage.attachmentName || "Tệp đính kèm"
                      }`
                  : "Chưa có tin nhắn nào";
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      const dest = `/chat?classId=${r.id}`;
                      startNavigationLoading(dest);
                      router.push(dest);
                    }}
                    className={cn(
                      "relative flex w-full items-start gap-3 px-4 py-3.5 text-left transition",
                      active
                        ? "bg-navy/[0.045]"
                        : roomUnread > 0
                          ? "bg-orange-50/45 hover:bg-orange-50/70"
                          : "hover:bg-cream/65",
                    )}
                  >
                    {active && (
                      <span className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-orange" />
                    )}
                    <span
                      className={cn(
                        "flex size-10 shrink-0 items-center justify-center rounded-xl font-display text-sm font-bold shadow-2xs",
                        active
                          ? "bg-gradient-to-br from-navy to-navy-800 text-orange"
                          : "bg-navy-50 text-navy",
                      )}
                    >
                      {r.name}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <p className="truncate text-[13.5px] font-semibold text-navy">
                          Lớp {r.name}
                        </p>
                        {roomUnread > 0 ? (
                          <span className="inline-flex min-w-[18px] shrink-0 items-center justify-center rounded-full bg-orange px-1.5 py-0.5 text-[10px] font-bold text-navy">
                            {roomUnread > 9 ? "9+" : roomUnread}
                          </span>
                        ) : (
                          r.lastMessage && (
                            <span className="shrink-0 text-[10.5px] text-muted">
                              {timeAgo(r.lastMessage.createdAt)}
                            </span>
                          )
                        )}
                      </div>
                      <p
                        className={cn(
                          "mt-0.5 truncate text-xs",
                          roomUnread > 0 ? "font-medium text-navy" : "text-muted",
                        )}
                      >
                        {preview}
                      </p>
                      <div className="mt-1 flex items-center gap-1.5 text-[10.5px] text-muted/80">
                        <span>{r.studentCount + (r.homeroomTeacher ? 1 : 0)} thành viên</span>
                        {r.chatMuted && (
                          <span className="inline-flex items-center gap-0.5 text-rose">
                            · <Lock className="size-2.5" /> Khóa
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>
        )}

        {/* CENTER PANE: Main Chat Conversation Stage */}
        <section className="relative flex min-w-0 flex-1 flex-col bg-white">
          {/* Executive Room Header */}
          <header className="flex items-center justify-between gap-2 border-b border-line bg-white px-3.5 py-3 sm:px-5">
            <div className="flex min-w-0 items-center gap-3">
              <div className="relative flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-navy to-navy-800 font-display text-sm font-bold text-orange shadow-xs">
                {activeRoom.name}
                <span
                  className={cn(
                    "absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full ring-2 ring-white",
                    chatMuted ? "bg-rose" : "bg-teal",
                  )}
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="truncate font-sans text-[15px] font-bold text-navy sm:text-base">
                    Thảo luận Lớp {activeRoom.name}
                  </h1>
                  <span className="hidden rounded-full border border-line bg-paper px-2 py-0.5 text-[10.5px] font-medium text-muted md:inline-flex">
                    {activeRoom.schoolYear}
                  </span>
                  {chatMuted && (
                    <span className="hidden items-center gap-1 rounded-full bg-rose/10 px-2 py-0.5 text-[10.5px] font-semibold text-rose sm:inline-flex">
                      <Lock className="size-3" /> Đang khóa chat
                    </span>
                  )}
                </div>
                <p className="truncate text-xs text-muted">
                  {teacherMember ? `GV: ${teacherMember.displayName} · ` : ""}
                  {totalMembers} thành viên
                  <span className="ml-1.5 hidden items-center gap-1 text-teal sm:inline-flex">
                    · Thông báo tức thì
                  </span>
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
              {/* Sound Notification Selector & Preview Popover */}
              <div className="relative" data-sound-popover>
                <button
                  type="button"
                  onClick={() => setSoundMenuOpen((v) => !v)}
                  title="Cài đặt âm thanh tin nhắn đến"
                  aria-expanded={soundMenuOpen}
                  aria-label="Cài đặt âm thanh tin nhắn đến"
                  className={cn(
                    "flex size-9 items-center justify-center rounded-xl border transition",
                    soundMuted
                      ? "border-line bg-paper text-muted hover:bg-cream hover:text-navy"
                      : soundMenuOpen
                        ? "border-orange bg-orange-50 text-orange-700"
                        : "border-line bg-white text-navy hover:bg-navy-50",
                  )}
                >
                  {soundMuted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
                </button>

                {soundMenuOpen && (
                  <div className="absolute right-0 top-full z-40 mt-2 w-72 overflow-hidden rounded-2xl border border-line bg-white shadow-[var(--shadow-lift)] animate-fade-up">
                    <div className="flex items-center justify-between border-b border-line bg-[#FAF8F4] px-3.5 py-2.5">
                      <div>
                        <p className="text-xs font-bold text-navy">Âm báo tin nhắn đến</p>
                        <p className="text-[11px] text-muted">
                          {soundMuted ? "Đang tắt tiếng" : "Phát chuông khi có tin mới"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleToggleSound}
                        className={cn(
                          "rounded-full px-2.5 py-1 text-[11px] font-semibold transition",
                          soundMuted
                            ? "bg-navy text-white hover:bg-navy-700"
                            : "bg-orange-100 text-orange-700 hover:bg-orange-200",
                        )}
                      >
                        {soundMuted ? "Bật lại" : "Tắt âm"}
                      </button>
                    </div>

                    <div className="space-y-1 p-2">
                      {CHAT_SOUND_TONES.map((t) => {
                        const selected = soundTone === t.id && !soundMuted;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => handleSelectTone(t.id)}
                            className={cn(
                              "flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition",
                              selected
                                ? "bg-orange-50/90 text-navy ring-1 ring-orange/40"
                                : "text-ink hover:bg-cream",
                            )}
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-navy">{t.label}</p>
                              <p className="text-[11px] text-muted">{t.description}</p>
                            </div>
                            {selected ? (
                              <Check className="size-4 shrink-0 text-orange-700" />
                            ) : (
                              <Volume2 className="size-3.5 shrink-0 text-muted/70" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="border-t border-line bg-paper px-3 py-2">
                      <button
                        type="button"
                        onClick={() =>
                          playChatNotificationChime({ tone: soundTone, forcePreview: true })
                        }
                        className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-line bg-white py-1.5 text-xs font-semibold text-navy transition hover:border-navy-200 hover:bg-cream"
                      >
                        <Volume2 className="size-3.5 text-orange-600" /> Nghe thử âm báo ngay
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {canModerate && (
                <Button
                  type="button"
                  variant={chatMuted ? "accent" : "outline"}
                  size="sm"
                  disabled={togglingMute}
                  onClick={handleToggleMute}
                  className="h-9 rounded-xl px-2.5 sm:px-3"
                  title={chatMuted ? "Mở lại chat cho học sinh" : "Tạm khóa chat học sinh"}
                >
                  {togglingMute ? (
                    <Loader2 className="animate-spin" />
                  ) : chatMuted ? (
                    <Unlock />
                  ) : (
                    <Lock />
                  )}
                  <span className="hidden sm:inline">{chatMuted ? "Mở chat" : "Khóa chat"}</span>
                </Button>
              )}

              {/* Desktop Right Panel Toggle (xl+) */}
              <button
                type="button"
                onClick={() => setRightPanelOpen((v) => !v)}
                title={rightPanelOpen ? "Thu gọn bảng thông tin lớp" : "Mở bảng thông tin lớp"}
                aria-label="Bật tắt bảng thông tin lớp"
                className={cn(
                  "hidden size-9 items-center justify-center rounded-xl border transition xl:flex",
                  rightPanelOpen
                    ? "border-navy-200 bg-navy-50 text-navy"
                    : "border-line bg-white text-muted hover:bg-cream hover:text-navy",
                )}
              >
                {rightPanelOpen ? (
                  <PanelRightClose className="size-4" />
                ) : (
                  <PanelRightOpen className="size-4" />
                )}
              </button>

              {/* Mobile / Tablet Info & Members Drawer Trigger */}
              <button
                type="button"
                onClick={() => setMobileInfoOpen(true)}
                aria-label="Xem thông tin và thành viên lớp"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-white px-2.5 text-xs font-semibold text-navy transition hover:bg-cream xl:hidden"
              >
                <Users className="size-4" />
                <span>{totalMembers}</span>
              </button>
            </div>
          </header>

          {/* Pinned Announcement Strip */}
          {topPinned && (
            <div className="flex items-center justify-between gap-2 border-b border-orange/20 bg-[#FFF9F0] px-3.5 py-2 text-xs sm:px-5">
              <button
                type="button"
                onClick={() => jumpToMessage(topPinned.id)}
                className="flex min-w-0 flex-1 items-center gap-2.5 text-left transition hover:opacity-85"
              >
                <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-orange/15 text-orange-700">
                  <Pin className="size-3.5" />
                </span>
                <span className="min-w-0 flex-1 truncate text-navy">
                  <strong className="font-semibold text-orange-700">
                    {topPinned.sender.displayName}:
                  </strong>{" "}
                  {topPinned.content || topPinned.attachmentName || "Tệp đính kèm"}
                </span>
              </button>

              <div className="flex shrink-0 items-center gap-1.5">
                {pinned.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setRightTab("media");
                      setRightPanelOpen(true);
                      if (window.innerWidth < 1280) setMobileInfoOpen(true);
                    }}
                    className="rounded-md bg-orange/15 px-2 py-0.5 text-[11px] font-semibold text-orange-700 hover:bg-orange/25"
                  >
                    +{pinned.length - 1} ghim
                  </button>
                )}
                {canModerate && (
                  <button
                    type="button"
                    onClick={() => handlePinToggle(topPinned)}
                    className="rounded-md px-2 py-0.5 text-[11px] font-medium text-muted hover:bg-orange/10 hover:text-orange-700"
                  >
                    Bỏ ghim
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Editorial Scrollable Message Canvas */}
          <div
            ref={feedRef}
            onScroll={handleFeedScroll}
            className="scrollbar-thin relative flex-1 overflow-y-auto bg-[#F6F3EC]/75 px-3 py-4 sm:px-5"
          >
            {messages.length === 0 ? (
              <div className="mx-auto flex h-full max-w-md flex-col items-center justify-center py-8 text-center">
                <div className="mb-3.5 flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-navy to-navy-800 text-orange shadow-sm">
                  <MessageCircleMore className="size-7" />
                </div>
                <h2 className="font-display text-xl font-semibold text-navy">
                  Không gian thảo luận Lớp {activeRoom.name}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">
                  Trao đổi bài học Ngữ văn, hỏi đáp đề cương và chia sẻ cảm hứng sáng tác cùng{" "}
                  {teacherMember ? (
                    <strong className="text-navy">{teacherMember.displayName}</strong>
                  ) : (
                    "giáo viên phụ trách"
                  )}{" "}
                  và các bạn trong lớp.
                </p>
                {!isInputBlocked && (
                  <div className="mt-5 flex flex-wrap justify-center gap-2">
                    {QUICK_STARTERS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        disabled={sending}
                        onClick={() => handleSend(undefined, q)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-2 text-xs font-medium text-navy shadow-2xs transition hover:border-orange hover:bg-orange-50"
                      >
                        <Sparkles className="size-3.5 text-orange-600" /> {q}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="mx-auto max-w-4xl">
                {messages.map((m, idx) => {
                  const isOwn = m.sender.id === currentUser.id;
                  const isTeacher = m.sender.role === "TEACHER" || m.sender.role === "ADMIN";
                  const prev = messages[idx - 1];
                  const next = messages[idx + 1];
                  const dayLabel = formatDayLabel(m.createdAt);
                  const showDay = !prev || formatDayLabel(prev.createdAt) !== dayLabel;

                  const sameAsPrev =
                    !showDay &&
                    prev &&
                    !prev.isDeleted &&
                    !m.isDeleted &&
                    prev.sender.id === m.sender.id &&
                    new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime() <
                      4 * 60 * 1000;

                  const sameAsNext =
                    next &&
                    !next.isDeleted &&
                    !m.isDeleted &&
                    formatDayLabel(next.createdAt) === dayLabel &&
                    next.sender.id === m.sender.id &&
                    new Date(next.createdAt).getTime() - new Date(m.createdAt).getTime() <
                      4 * 60 * 1000;

                  const canDeleteThis = !m.isDeleted && (isOwn || canModerate);
                  const isPickerOpen = pickerMsgId === m.id;
                  const isMobileSelected = mobileActionMsgId === m.id;

                  return (
                    <React.Fragment key={m.id}>
                      {showDay && (
                        <div className="my-4 flex items-center gap-3">
                          <div className="h-px flex-1 bg-line/80" />
                          <span className="rounded-full border border-line bg-white px-3 py-0.5 text-[11px] font-semibold text-muted shadow-2xs">
                            {dayLabel}
                          </span>
                          <div className="h-px flex-1 bg-line/80" />
                        </div>
                      )}

                      <div
                        id={`chat-msg-${m.id}`}
                        data-mobile-msg-zone
                        className={cn(
                          "group flex items-end gap-2.5 rounded-2xl px-1 py-0.5 transition-all duration-300",
                          isOwn ? "flex-row-reverse" : "flex-row",
                          sameAsPrev ? "mt-0.5" : "mt-3.5",
                        )}
                      >
                        {/* Sender Avatar (shown on last message of cluster or single message) */}
                        {!isOwn && (
                          <div className="w-8 shrink-0">
                            {!sameAsNext && (
                              <Link href={`/authors/${m.sender.username}`}>
                                <Avatar
                                  name={m.sender.displayName}
                                  src={m.sender.avatarUrl}
                                  color={m.sender.avatarColor}
                                  size={32}
                                />
                              </Link>
                            )}
                          </div>
                        )}

                        <div
                          className={cn(
                            "flex max-w-[85%] flex-col sm:max-w-[74%]",
                            isOwn ? "items-end" : "items-start",
                          )}
                        >
                          {/* Sender Name + Role Badge (start of cluster only) */}
                          {!isOwn && !sameAsPrev && (
                            <div className="mb-1 flex flex-wrap items-center gap-1.5 px-1">
                              <Link
                                href={`/authors/${m.sender.username}`}
                                className="text-xs font-semibold text-navy hover:underline"
                              >
                                {m.sender.displayName}
                              </Link>
                              {isTeacher && (
                                <span className="inline-flex items-center gap-0.5 rounded-full border border-orange/30 bg-orange-50 px-1.5 py-px text-[10px] font-semibold text-orange-700">
                                  <GraduationCap className="size-3" /> Giáo viên
                                </span>
                              )}
                            </div>
                          )}

                          {/* Bubble + Desktop Side Floating Action Toolbar */}
                          <div
                            className={cn(
                              "flex items-center gap-1.5",
                              isOwn ? "flex-row-reverse" : "flex-row",
                            )}
                          >
                            {m.isDeleted ? (
                              <div className="rounded-2xl border border-dashed border-line bg-white/70 px-3.5 py-2 text-xs italic text-muted">
                                Tin nhắn đã được thu hồi
                              </div>
                            ) : (
                              <div
                                onClick={(e) => {
                                  // On touch / narrow screens, tapping the bubble cleanly reveals actions
                                  if (window.innerWidth < 640) {
                                    const target = e.target as HTMLElement;
                                    if (!target.closest("a, button")) {
                                      setMobileActionMsgId((cur) => (cur === m.id ? null : m.id));
                                    }
                                  }
                                }}
                                className={cn(
                                  "relative rounded-2xl px-3.5 py-2.5 text-[14px] leading-relaxed transition",
                                  isOwn
                                    ? "bg-gradient-to-br from-[#1B355B] to-[#132642] text-white shadow-[0_2px_8px_rgba(23,45,76,0.16)]"
                                    : isTeacher
                                      ? "border border-orange/35 border-l-[3px] border-l-orange bg-white text-ink shadow-[0_2px_10px_rgba(232,124,46,0.08)]"
                                      : "border border-line/90 bg-white text-ink shadow-[0_1px_3px_rgba(23,45,76,0.05)]",
                                  isOwn && sameAsPrev && "rounded-tr-md",
                                  isOwn && sameAsNext && "rounded-br-md",
                                  !isOwn && sameAsPrev && "rounded-tl-md",
                                  !isOwn && sameAsNext && "rounded-bl-md",
                                  !sameAsNext && (isOwn ? "rounded-br-sm" : "rounded-bl-sm"),
                                  isMobileSelected && "ring-2 ring-orange/45 sm:ring-0",
                                )}
                              >
                                {m.isPinned && (
                                  <div
                                    className={cn(
                                      "mb-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                                      isOwn
                                        ? "bg-white/12 text-orange"
                                        : "bg-orange-50 text-orange-700",
                                    )}
                                  >
                                    <Pin className="size-2.5" /> Đã ghim
                                  </div>
                                )}

                                {/* Quoted Reply Snippet */}
                                {m.replyTo && (
                                  <button
                                    type="button"
                                    onClick={() => jumpToMessage(m.replyTo!.id)}
                                    className={cn(
                                      "mb-2 block w-full rounded-xl border-l-2 px-2.5 py-1.5 text-left text-xs transition",
                                      isOwn
                                        ? "border-orange bg-white/10 text-white/85 hover:bg-white/15"
                                        : "border-orange bg-[#FAF7F0] text-muted hover:bg-cream",
                                    )}
                                  >
                                    <span
                                      className={cn(
                                        "block font-semibold",
                                        isOwn ? "text-orange" : "text-navy",
                                      )}
                                    >
                                      {m.replyTo.senderName}
                                    </span>
                                    <span className="line-clamp-1 block">
                                      {m.replyTo.isDeleted
                                        ? "Tin nhắn đã được thu hồi"
                                        : m.replyTo.content ||
                                          m.replyTo.attachmentName ||
                                          "Tệp đính kèm"}
                                    </span>
                                  </button>
                                )}

                                {/* Image Attachment */}
                                {m.attachmentUrl && m.attachmentKind === "IMAGE" && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setLightbox({
                                        url: m.attachmentUrl!,
                                        name: m.attachmentName || "Ảnh đính kèm",
                                      })
                                    }
                                    className="mb-2 block overflow-hidden rounded-xl border border-black/10"
                                  >
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={m.attachmentUrl}
                                      alt={m.attachmentName || "Ảnh"}
                                      className="max-h-64 max-w-full rounded-xl object-cover transition hover:opacity-95"
                                    />
                                  </button>
                                )}

                                {/* Document Attachment */}
                                {m.attachmentUrl && m.attachmentKind !== "IMAGE" && (
                                  <a
                                    href={`${m.attachmentUrl}?download=1`}
                                    className={cn(
                                      "mb-2 flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-medium transition",
                                      isOwn
                                        ? "border-white/20 bg-white/10 text-white hover:bg-white/20"
                                        : "border-line bg-paper text-navy hover:bg-cream",
                                    )}
                                  >
                                    <FileText className="size-4 shrink-0 text-orange" />
                                    <span className="min-w-0 flex-1 truncate">
                                      {m.attachmentName || "Tài liệu đính kèm"}
                                    </span>
                                    <Download className="size-3.5 shrink-0 opacity-75" />
                                  </a>
                                )}

                                {m.content && (
                                  <p className="whitespace-pre-wrap break-words">{m.content}</p>
                                )}

                                <div
                                  className={cn(
                                    "mt-1 flex items-center justify-end gap-1.5 text-[10px]",
                                    isOwn ? "text-white/60" : "text-muted/75",
                                  )}
                                >
                                  <span>{formatClock(m.createdAt)}</span>
                                </div>
                              </div>
                            )}

                            {/* Desktop Side Floating Action Pill (Zero vertical clutter!) */}
                            {!m.isDeleted && (
                              <div
                                className={cn(
                                  "relative hidden shrink-0 items-center gap-0.5 rounded-full border border-line bg-white/95 p-0.5 shadow-sm backdrop-blur-sm transition-opacity sm:flex",
                                  isPickerOpen
                                    ? "opacity-100"
                                    : "pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100",
                                )}
                                data-reaction-picker
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPickerMsgId((cur) => (cur === m.id ? null : m.id))
                                  }
                                  title="Thả cảm xúc"
                                  aria-label="Thả cảm xúc"
                                  className={cn(
                                    "flex size-7 items-center justify-center rounded-full transition",
                                    isPickerOpen
                                      ? "bg-orange-100 text-orange-700"
                                      : "text-muted hover:bg-cream hover:text-navy",
                                  )}
                                >
                                  <SmilePlus className="size-3.5" />
                                </button>

                                {!isInputBlocked && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setReplyTo(m);
                                      inputRef.current?.focus();
                                    }}
                                    title="Trả lời tin nhắn"
                                    aria-label="Trả lời tin nhắn"
                                    className="flex size-7 items-center justify-center rounded-full text-muted transition hover:bg-cream hover:text-navy"
                                  >
                                    <Reply className="size-3.5" />
                                  </button>
                                )}

                                {canModerate && (
                                  <button
                                    type="button"
                                    onClick={() => handlePinToggle(m)}
                                    title={m.isPinned ? "Bỏ ghim tin nhắn" : "Ghim tin nhắn"}
                                    aria-label={m.isPinned ? "Bỏ ghim" : "Ghim"}
                                    className="flex size-7 items-center justify-center rounded-full text-muted transition hover:bg-orange-50 hover:text-orange-700"
                                  >
                                    {m.isPinned ? (
                                      <PinOff className="size-3.5" />
                                    ) : (
                                      <Pin className="size-3.5" />
                                    )}
                                  </button>
                                )}

                                {canDeleteThis && (
                                  <button
                                    type="button"
                                    onClick={() => setDeleteTarget(m)}
                                    title={isOwn ? "Thu hồi tin nhắn" : "Gỡ tin nhắn"}
                                    aria-label={isOwn ? "Thu hồi" : "Gỡ"}
                                    className="flex size-7 items-center justify-center rounded-full text-muted transition hover:bg-rose/10 hover:text-rose"
                                  >
                                    <Trash2 className="size-3.5" />
                                  </button>
                                )}

                                {/* Desktop Emoji Picker Popover */}
                                {isPickerOpen && (
                                  <div
                                    className={cn(
                                      "absolute bottom-full z-30 mb-2 flex items-center gap-0.5 rounded-full border border-line bg-white px-1.5 py-1 shadow-xl",
                                      isOwn ? "right-0" : "left-0",
                                    )}
                                  >
                                    {CHAT_REACTIONS.map((item) => {
                                      const active = m.reactions.some(
                                        (r) => r.emoji === item.emoji && r.reactedByMe,
                                      );
                                      return (
                                        <button
                                          key={item.emoji}
                                          type="button"
                                          title={item.label}
                                          aria-label={item.label}
                                          onClick={() => handleToggleReaction(m, item.emoji)}
                                          className={cn(
                                            "flex size-8 items-center justify-center rounded-full text-[17px] transition hover:scale-125 hover:bg-cream active:scale-95",
                                            active && "bg-orange-100 ring-1 ring-orange/60",
                                          )}
                                        >
                                          {item.emoji}
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Reaction Pills Row */}
                          {!m.isDeleted && m.reactions.length > 0 && (
                            <div
                              className={cn(
                                "mt-1.5 flex flex-wrap items-center gap-1",
                                isOwn ? "justify-end" : "justify-start",
                              )}
                            >
                              {m.reactions.map((r) => {
                                const names = r.users.map((u) =>
                                  u.id === currentUser.id ? "Bạn" : u.displayName,
                                );
                                const label = CHAT_REACTION_LABEL[r.emoji] ?? "Cảm xúc";
                                const tooltip = `${label} · ${names.join(", ")}`;
                                return (
                                  <button
                                    key={r.emoji}
                                    type="button"
                                    onClick={() => handleToggleReaction(m, r.emoji)}
                                    title={tooltip}
                                    aria-label={tooltip}
                                    className={cn(
                                      "inline-flex h-6.5 items-center gap-1 rounded-full border px-2 text-xs transition active:scale-95",
                                      r.reactedByMe
                                        ? "border-orange/70 bg-orange-50 font-semibold text-navy shadow-2xs"
                                        : "border-line bg-white text-ink hover:border-navy-200 hover:bg-paper",
                                    )}
                                  >
                                    <span className="text-[13px] leading-none">{r.emoji}</span>
                                    <span className="tabular-nums text-[11px]">{r.count}</span>
                                  </button>
                                );
                              })}

                              <button
                                type="button"
                                onClick={() => setReactionDetailMsgId(m.id)}
                                title="Xem danh sách thành viên đã thả cảm xúc"
                                aria-label="Xem ai đã thả cảm xúc"
                                className="inline-flex size-6.5 items-center justify-center rounded-full border border-transparent text-muted transition hover:border-line hover:bg-white hover:text-navy"
                              >
                                <Info className="size-3.5" />
                              </button>
                            </div>
                          )}

                          {/* Mobile Tap-to-Reveal Unified Reaction & Action Bar */}
                          {!m.isDeleted && isMobileSelected && (
                            <div
                              className={cn(
                                "mt-1.5 flex flex-col gap-1.5 rounded-2xl border border-line bg-white p-1.5 shadow-lg sm:hidden",
                                isOwn ? "items-end" : "items-start",
                              )}
                            >
                              <div className="flex items-center gap-0.5">
                                {CHAT_REACTIONS.map((item) => {
                                  const active = m.reactions.some(
                                    (r) => r.emoji === item.emoji && r.reactedByMe,
                                  );
                                  return (
                                    <button
                                      key={item.emoji}
                                      type="button"
                                      aria-label={item.label}
                                      onClick={() => handleToggleReaction(m, item.emoji)}
                                      className={cn(
                                        "flex size-8 items-center justify-center rounded-full text-base active:scale-95",
                                        active && "bg-orange-100 ring-1 ring-orange/60",
                                      )}
                                    >
                                      {item.emoji}
                                    </button>
                                  );
                                })}
                              </div>
                              <div className="flex flex-wrap items-center gap-1 border-t border-line/70 pt-1.5">
                                {!isInputBlocked && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setReplyTo(m);
                                      setMobileActionMsgId(null);
                                      inputRef.current?.focus();
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg bg-paper px-2.5 py-1 text-[11.5px] font-medium text-navy"
                                  >
                                    <Reply className="size-3" /> Trả lời
                                  </button>
                                )}
                                {canModerate && (
                                  <button
                                    type="button"
                                    onClick={() => handlePinToggle(m)}
                                    className="inline-flex items-center gap-1 rounded-lg bg-orange-50 px-2.5 py-1 text-[11.5px] font-medium text-orange-700"
                                  >
                                    {m.isPinned ? (
                                      <PinOff className="size-3" />
                                    ) : (
                                      <Pin className="size-3" />
                                    )}
                                    {m.isPinned ? "Bỏ ghim" : "Ghim"}
                                  </button>
                                )}
                                {canDeleteThis && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setMobileActionMsgId(null);
                                      setDeleteTarget(m);
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg bg-rose/10 px-2.5 py-1 text-[11.5px] font-medium text-rose"
                                  >
                                    <Trash2 className="size-3" /> {isOwn ? "Thu hồi" : "Gỡ"}
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </React.Fragment>
                  );
                })}
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Floating Incoming Message Pill when scrolled up */}
          {incomingBanner && (
            <button
              type="button"
              onClick={jumpToBottom}
              className="absolute bottom-24 left-1/2 z-20 inline-flex max-w-[90%] -translate-x-1/2 items-center gap-2 rounded-full bg-navy px-4 py-2 text-xs font-semibold text-white shadow-lg ring-2 ring-white/80 transition hover:bg-navy-700"
            >
              <BellRing className="size-3.5 shrink-0 text-orange" />
              <span className="truncate">
                {incomingBanner.count > 1
                  ? `${incomingBanner.count} tin nhắn mới (${incomingBanner.senderName})`
                  : `Tin nhắn mới từ ${incomingBanner.senderName}`}
              </span>
              <ArrowDown className="size-3.5 shrink-0 text-orange" />
            </button>
          )}

          {/* Executive Composer Footer */}
          <div className="border-t border-line bg-white px-3 py-2.5 sm:px-4 sm:py-3">
            {isInputBlocked ? (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-orange-200 bg-[#FFF9F0] px-4 py-3 text-center text-xs font-medium text-navy">
                <Lock className="size-4 shrink-0 text-orange-700" />
                <span>
                  Giáo viên đang tạm khóa chat lớp. Bạn vẫn có thể xem lại trao đổi và thả biểu cảm.
                </span>
              </div>
            ) : (
              <form onSubmit={handleSend} className="mx-auto max-w-4xl space-y-2">
                {/* Reply Context Pill */}
                {replyTo && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-[#FAF8F4] px-3 py-2 text-xs">
                    <div className="min-w-0 flex-1 border-l-2 border-orange pl-2.5">
                      <p className="font-semibold text-navy">
                        Đang trả lời {replyTo.sender.displayName}
                      </p>
                      <p className="truncate text-muted">
                        {replyTo.content || replyTo.attachmentName || "Tệp đính kèm"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReplyTo(null)}
                      className="rounded-lg p-1 text-muted hover:bg-cream hover:text-navy"
                      aria-label="Hủy trả lời"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                )}

                {/* Pending Attachment Preview */}
                {attachment && (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-navy-100 bg-navy-50/50 px-3 py-2 text-xs">
                    <div className="flex min-w-0 items-center gap-2.5">
                      {attachment.kind === "IMAGE" ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={attachment.url}
                          alt={attachment.fileName}
                          className="size-9 shrink-0 rounded-lg border border-line object-cover"
                        />
                      ) : (
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white text-orange shadow-2xs">
                          <FileText className="size-4" />
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-navy">{attachment.fileName}</p>
                        <p className="text-[11px] text-muted">
                          {attachment.kind === "IMAGE" ? "Hình ảnh đính kèm" : "Tài liệu đính kèm"}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAttachment(null)}
                      className="rounded-lg p-1.5 text-muted hover:bg-white hover:text-rose"
                      aria-label="Bỏ tệp đính kèm"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                )}

                {/* Unified Composer Capsule */}
                <div className="flex items-end gap-1.5 rounded-2xl border border-line bg-[#FAF8F4] p-1.5 transition focus-within:border-navy-200 focus-within:bg-white focus-within:ring-4 focus-within:ring-navy-50/75">
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    accept="image/*,.pdf,.doc,.docx,.pptx,.txt"
                    onChange={handleFileSelect}
                  />

                  <button
                    type="button"
                    disabled={uploading || sending}
                    onClick={() => fileInputRef.current?.click()}
                    title="Đính kèm ảnh hoặc tài liệu học tập"
                    aria-label="Đính kèm tệp"
                    className="flex size-9 shrink-0 items-center justify-center rounded-xl text-muted transition hover:bg-cream hover:text-navy disabled:opacity-50"
                  >
                    {uploading ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Paperclip className="size-4" />
                    )}
                  </button>

                  {canModerate && (
                    <button
                      type="button"
                      onClick={insertBroadcastMention}
                      title="Chèn @cả lớp để gửi thông báo quan trọng tới toàn bộ học sinh"
                      aria-label="Thông báo cả lớp"
                      className="hidden h-9 shrink-0 items-center gap-1 rounded-xl px-2 text-xs font-semibold text-orange-700 transition hover:bg-orange-50 sm:inline-flex"
                    >
                      <Megaphone className="size-3.5" />
                      <span className="hidden md:inline">@cả lớp</span>
                    </button>
                  )}

                  <textarea
                    ref={inputRef}
                    rows={1}
                    value={text}
                    maxLength={2000}
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                        e.preventDefault();
                        void handleSend();
                      }
                    }}
                    placeholder={
                      canModerate
                        ? `Nhắn tin cho lớp ${activeRoom.name} (dùng @cả lớp để báo toàn lớp)...`
                        : `Viết tin nhắn trao đổi cùng lớp ${activeRoom.name}...`
                    }
                    className="max-h-32 min-h-[36px] flex-1 resize-none bg-transparent px-1.5 py-2 text-sm leading-snug text-ink placeholder:text-muted/75 focus:outline-none"
                  />

                  <button
                    type="submit"
                    disabled={sending || uploading || (!text.trim() && !attachment)}
                    aria-label="Gửi tin nhắn"
                    className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-navy text-white shadow-xs transition hover:bg-navy-700 active:scale-95 disabled:cursor-not-allowed disabled:bg-navy/35"
                  >
                    {sending ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Send className="size-4" />
                    )}
                  </button>
                </div>

                <div className="hidden items-center justify-between px-1 text-[11px] text-muted/75 sm:flex">
                  <span>Enter để gửi · Shift + Enter để xuống dòng</span>
                  {text.length > 1500 && (
                    <span className={cn(text.length > 1900 && "font-semibold text-rose")}>
                      {text.length}/2000 ký tự
                    </span>
                  )}
                </div>
              </form>
            )}
          </div>
        </section>

        {/* RIGHT PANE: Collapsible Class Info, Members & Shared Files (xl+) */}
        {rightPanelOpen && (
          <aside className="hidden w-[288px] shrink-0 flex-col border-l border-line bg-white xl:flex">
            {infoPanelContent}
          </aside>
        )}
      </div>

      {/* Mobile / Tablet Info & Members Dialog */}
      <Dialog
        open={mobileInfoOpen}
        onClose={() => setMobileInfoOpen(false)}
        title={`Thông tin Lớp ${activeRoom.name}`}
        description="Thành viên phòng thảo luận, tin nhắn ghim và tài liệu đã chia sẻ."
      >
        <div className="-mx-1 max-h-[68vh] overflow-y-auto">{infoPanelContent}</div>
      </Dialog>

      {/* Recall / Remove Message Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title={
          deleteTarget?.sender.id === currentUser.id
            ? "Thu hồi tin nhắn"
            : "Gỡ tin nhắn khỏi lớp"
        }
        description={
          deleteTarget?.sender.id === currentUser.id
            ? "Tin nhắn này sẽ bị ẩn khỏi toàn bộ thành viên trong lớp."
            : `Gỡ tin nhắn của ${deleteTarget?.sender.displayName ?? "học sinh"} khỏi phòng chat lớp ${activeRoom.name}?`
        }
      >
        <div className="space-y-4">
          {deleteTarget && (
            <div className="rounded-xl border border-line bg-paper px-3.5 py-3 text-sm text-navy">
              {deleteTarget.content || deleteTarget.attachmentName || "Tệp đính kèm"}
            </div>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
              className="w-full sm:w-auto"
            >
              Hủy bỏ
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={deleting}
              onClick={handleConfirmDelete}
              className="w-full sm:w-auto"
            >
              {deleting ? <Loader2 className="animate-spin" /> : <Trash2 />}
              {deleteTarget?.sender.id === currentUser.id ? "Xác nhận thu hồi" : "Gỡ tin nhắn"}
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Reaction Details Dialog */}
      <Dialog
        open={Boolean(reactionDetailMsg)}
        onClose={() => setReactionDetailMsgId(null)}
        title="Biểu cảm tin nhắn"
        description={
          reactionDetailMsg
            ? `Các thành viên đã thả cảm xúc cho tin nhắn của ${reactionDetailMsg.sender.displayName}.`
            : undefined
        }
      >
        {reactionDetailMsg && (
          <div className="space-y-3">
            {reactionDetailMsg.reactions.length === 0 ? (
              <p className="text-sm text-muted">Chưa có biểu cảm nào cho tin nhắn này.</p>
            ) : (
              reactionDetailMsg.reactions.map((r) => (
                <div key={r.emoji} className="rounded-xl border border-line bg-paper p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy">
                      <span className="text-base leading-none">{r.emoji}</span>
                      {CHAT_REACTION_LABEL[r.emoji] ?? "Cảm xúc"}
                      <span className="rounded-full bg-white px-2 py-0.5 text-xs font-medium text-muted">
                        {r.count}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleReaction(reactionDetailMsg, r.emoji)}
                      className={cn(
                        "rounded-full border px-2.5 py-1 text-[11px] font-semibold transition",
                        r.reactedByMe
                          ? "border-orange/60 bg-orange-50 text-orange-700 hover:bg-orange-100"
                          : "border-line bg-white text-navy hover:bg-cream",
                      )}
                    >
                      {r.reactedByMe ? "Bỏ thả" : "Thả cùng"}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {r.users.map((u) => (
                      <span
                        key={u.id}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs",
                          u.id === currentUser.id
                            ? "border-orange/45 bg-orange-50/75 font-medium text-navy"
                            : "border-line bg-white text-ink",
                        )}
                      >
                        {u.displayName}
                        {u.id === currentUser.id && (
                          <span className="text-[10.5px] text-orange-700">(Bạn)</span>
                        )}
                        {teacherMember?.id === u.id && (
                          <span className="inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-orange-700">
                            <GraduationCap className="size-3" /> GV
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </Dialog>

      {/* Fullscreen Image Lightbox */}
      <Dialog
        open={Boolean(lightbox)}
        onClose={() => setLightbox(null)}
        title={lightbox?.name ?? "Ảnh đính kèm"}
        className="sm:max-w-3xl"
      >
        {lightbox && (
          <div className="space-y-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightbox.url}
              alt={lightbox.name}
              className="mx-auto max-h-[68vh] rounded-xl object-contain"
            />
            <div className="flex justify-end">
              <a
                href={`${lightbox.url}?download=1`}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-semibold text-navy hover:bg-cream"
              >
                <Download className="size-3.5" /> Tải ảnh về máy
              </a>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
