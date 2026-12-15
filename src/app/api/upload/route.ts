import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser, isStaff } from "@/lib/auth";
import { canAccessClassChat } from "@/lib/chat-access";
import { validateAndSave, deleteStoredFile } from "@/lib/storage";
import { rateLimit } from "@/lib/services";
import { EDITABLE_STATUSES, type AttachmentKind, type SubmissionStatus } from "@/lib/constants";

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    if (!rateLimit(`upload:${user.id}`, 30, 10 * 60 * 1000)) {
      return NextResponse.json({ error: "Bạn tải tệp lên quá nhanh, vui lòng thử lại sau." }, { status: 429 });
    }

    const formData = await req.formData();
    const file = formData.get("file");
    const scope = String(formData.get("scope") ?? "submission");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Chưa chọn tệp để tải lên." }, { status: 400 });
    }

    if (scope === "avatar") {
      const saved = await validateAndSave(file, "avatars", ["IMAGE"]);
      const profile = await prisma.authorProfile.findUnique({ where: { userId: user.id } });
      if (profile?.avatarUrl?.startsWith("/api/files/")) {
        await deleteStoredFile(profile.avatarUrl.replace("/api/files/", ""));
      }
      const avatarUrl = `/api/files/${saved.storageKey}`;
      await prisma.authorProfile.upsert({
        where: { userId: user.id },
        update: { avatarUrl },
        create: { userId: user.id, displayName: user.fullName, avatarUrl },
      });
      return NextResponse.json({ ok: true, url: avatarUrl, file: saved });
    }

    if (scope === "material") {
      if (!isStaff(user.role)) return NextResponse.json({ error: "Không có quyền tải tài liệu học tập." }, { status: 403 });
      const allowed: AttachmentKind[] = ["DOCUMENT", "IMAGE", "AUDIO", "VIDEO"];
      const saved = await validateAndSave(file, "materials", allowed);
      return NextResponse.json({ ok: true, file: saved, url: `/api/files/${saved.storageKey}` });
    }

    if (scope === "chat") {
      const classId = String(formData.get("classId") ?? "");
      const ok = await canAccessClassChat(user, classId);
      if (!ok) {
        return NextResponse.json({ error: "Bạn không thuộc phòng chat của lớp này." }, { status: 403 });
      }
      const cls = await prisma.class.findUnique({ where: { id: classId }, select: { chatMuted: true } });
      if (cls?.chatMuted && user.role === "STUDENT") {
        return NextResponse.json({ error: "Giáo viên đang tạm khóa chat lớp." }, { status: 403 });
      }
      const allowed: AttachmentKind[] = ["IMAGE", "DOCUMENT"];
      const saved = await validateAndSave(file, "chat", allowed);
      return NextResponse.json({ ok: true, file: saved, url: `/api/files/${saved.storageKey}` });
    }

    if (scope === "submission") {
      const submissionId = String(formData.get("submissionId") ?? "");
      if (!submissionId) return NextResponse.json({ error: "Thiếu mã tác phẩm." }, { status: 400 });

      const submission = await prisma.writingSubmission.findUnique({
        where: { id: submissionId },
        include: { attachments: true },
      });
      if (!submission) return NextResponse.json({ error: "Không tìm thấy tác phẩm." }, { status: 404 });
      if (submission.authorId !== user.id && user.role !== "ADMIN") {
        return NextResponse.json({ error: "Bạn chỉ có thể đính kèm tệp cho bài của mình." }, { status: 403 });
      }
      if (user.role === "STUDENT" && !EDITABLE_STATUSES.includes(submission.status as SubmissionStatus)) {
        return NextResponse.json({ error: "Tác phẩm đang chờ duyệt hoặc đã duyệt, không thể thêm tệp." }, { status: 400 });
      }
      if (submission.attachments.length >= 6) {
        return NextResponse.json({ error: "Mỗi tác phẩm chỉ được đính kèm tối đa 6 tệp." }, { status: 400 });
      }

      const saved = await validateAndSave(file, "submissions");
      const attachment = await prisma.writingAttachment.create({
        data: {
          submissionId: submission.id,
          kind: saved.kind,
          fileName: saved.fileName,
          storageKey: saved.storageKey,
          mimeType: saved.mimeType,
          size: saved.size,
        },
      });
      return NextResponse.json({
        ok: true,
        attachment: {
          id: attachment.id,
          kind: attachment.kind,
          fileName: attachment.fileName,
          mimeType: attachment.mimeType,
          size: attachment.size,
          url: `/api/files/${attachment.storageKey}`,
        },
      });
    }

    return NextResponse.json({ error: "Phạm vi tải tệp không hợp lệ." }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Tải tệp thất bại.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
