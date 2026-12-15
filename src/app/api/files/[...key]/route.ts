import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser, isStaff } from "@/lib/auth";
import { canAccessClassChat } from "@/lib/chat-access";
import { mimeFromKey, readStoredFile } from "@/lib/storage";

export async function GET(req: Request, context: { params: Promise<{ key: string[] }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { key } = await context.params;
    const storageKey = key.join("/");
    if (!storageKey || storageKey.includes("..")) {
      return NextResponse.json({ error: "Invalid key" }, { status: 400 });
    }

    let fileName = key[key.length - 1] || "file";
    let mimeType = mimeFromKey(storageKey);

    // Enforce access control per folder
    if (storageKey.startsWith("avatars/")) {
      // Any logged-in user can see user avatars
    } else if (storageKey.startsWith("materials/")) {
      const mat = await prisma.learningMaterial.findFirst({
        where: { fileKey: storageKey },
        select: { status: true, fileName: true },
      });
      if (mat && mat.status !== "PUBLISHED" && !isStaff(user.role)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      if (mat?.fileName) fileName = mat.fileName;
    } else if (storageKey.startsWith("outlines/")) {
      const outline = await prisma.studyOutline.findFirst({
        where: { sourceFileKey: storageKey },
        select: { createdById: true, classId: true, sourceFileName: true },
      });
      if (outline && !isStaff(user.role) && outline.createdById !== user.id && outline.classId !== user.classId) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      if (outline?.sourceFileName) fileName = outline.sourceFileName;
    } else if (storageKey.startsWith("chat/")) {
      const msg = await prisma.classChatMessage.findFirst({
        where: { attachmentKey: storageKey },
        select: { classId: true, attachmentName: true, isDeleted: true },
      });
      if (msg) {
        if (msg.isDeleted) return NextResponse.json({ error: "Not found" }, { status: 404 });
        const ok = await canAccessClassChat(user, msg.classId);
        if (!ok) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        if (msg.attachmentName) fileName = msg.attachmentName;
      } else if (!isStaff(user.role) && !user.classId) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    } else if (storageKey.startsWith("submissions/")) {
      const att = await prisma.writingAttachment.findUnique({
        where: { storageKey },
        select: {
          fileName: true,
          mimeType: true,
          submission: {
            select: {
              status: true,
              authorId: true,
              publishedWork: { select: { status: true } },
            },
          },
        },
      });
      if (!att) return NextResponse.json({ error: "Not found" }, { status: 404 });
      const isPubliclyPublished = att.submission.status === "APPROVED" && att.submission.publishedWork?.status === "VISIBLE";
      const isOwner = att.submission.authorId === user.id;
      if (!isPubliclyPublished && !isOwner && !isStaff(user.role)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      fileName = att.fileName;
      mimeType = att.mimeType;
    } else {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { data, size } = await readStoredFile(storageKey);
    const url = new URL(req.url);
    const download = url.searchParams.get("download") === "1";

    const headers = new Headers();
    headers.set("Content-Type", mimeType);
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Cache-Control", "private, max-age=86400, immutable");
    headers.set("Accept-Ranges", "bytes");
    if (download) {
      headers.set("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`);
    } else {
      headers.set("Content-Disposition", `inline; filename*=UTF-8''${encodeURIComponent(fileName)}`);
    }

    // Support HTTP Range for audio/video streaming
    const range = req.headers.get("range");
    if (range && !download) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (match) {
        const start = match[1] ? parseInt(match[1], 10) : 0;
        const end = match[2] ? Math.min(parseInt(match[2], 10), size - 1) : size - 1;
        if (start <= end && start < size) {
          const chunk = data.subarray(start, end + 1);
          headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
          headers.set("Content-Length", String(chunk.length));
          return new NextResponse(new Uint8Array(chunk), { status: 206, headers });
        }
      }
    }

    headers.set("Content-Length", String(size));
    return new NextResponse(new Uint8Array(data), { status: 200, headers });
  } catch {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }
}
