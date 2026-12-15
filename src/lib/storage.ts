import "server-only";
import { mkdir, writeFile, readFile, unlink, stat } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { getSettings } from "./services";
import type { AttachmentKind } from "./constants";

/**
 * Local file storage. Files live OUTSIDE /public and are served through
 * /api/files/... which enforces access control. The interface (saveFile /
 * readStoredFile / deleteStoredFile) can be swapped for Cloudinary/S3.
 */
const ROOT = path.resolve(process.env.STORAGE_DIR || "./storage");

export const FILE_RULES: Record<AttachmentKind, { mimes: Record<string, string>; settingKey: "maxImageMB" | "maxVideoMB" | "maxAudioMB" | "maxDocumentMB"; label: string }> = {
  IMAGE: {
    mimes: { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" },
    settingKey: "maxImageMB",
    label: "Ảnh (JPG, PNG, WEBP, GIF)",
  },
  VIDEO: {
    mimes: { "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov" },
    settingKey: "maxVideoMB",
    label: "Video (MP4, WEBM, MOV)",
  },
  AUDIO: {
    mimes: { "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/wav": "wav", "audio/x-wav": "wav", "audio/ogg": "ogg", "audio/webm": "weba" },
    settingKey: "maxAudioMB",
    label: "Âm thanh (MP3, M4A, WAV, OGG)",
  },
  DOCUMENT: {
    mimes: {
      "application/pdf": "pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
      "application/msword": "doc",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation": "pptx",
      "text/plain": "txt",
    },
    settingKey: "maxDocumentMB",
    label: "Tài liệu (PDF, DOCX, DOC, PPTX, TXT)",
  },
};

export function kindFromMime(mime: string): AttachmentKind | null {
  for (const [kind, rule] of Object.entries(FILE_RULES)) if (mime in rule.mimes) return kind as AttachmentKind;
  return null;
}

/** Light magic-byte sniffing to reject files whose content doesn't match the declared type */
function signatureMatches(buf: Buffer, mime: string): boolean {
  const hex = buf.subarray(0, 12).toString("hex");
  const ascii = buf.subarray(0, 12).toString("latin1");
  switch (mime) {
    case "image/jpeg":
      return hex.startsWith("ffd8ff");
    case "image/png":
      return hex.startsWith("89504e47");
    case "image/gif":
      return ascii.startsWith("GIF8");
    case "image/webp":
      return ascii.startsWith("RIFF") && ascii.slice(8, 12) === "WEBP";
    case "application/pdf":
      return ascii.startsWith("%PDF");
    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    case "application/vnd.openxmlformats-officedocument.presentationml.presentation":
      return hex.startsWith("504b0304");
    case "application/msword":
      return hex.startsWith("d0cf11e0");
    case "video/mp4":
    case "video/quicktime":
    case "audio/mp4":
    case "audio/x-m4a":
      return ascii.slice(4, 8) === "ftyp";
    case "video/webm":
    case "audio/webm":
      return hex.startsWith("1a45dfa3");
    case "audio/mpeg":
      return ascii.startsWith("ID3") || hex.startsWith("fff") || hex.startsWith("ffe");
    case "audio/wav":
    case "audio/x-wav":
      return ascii.startsWith("RIFF");
    case "audio/ogg":
      return ascii.startsWith("OggS");
    case "text/plain":
      return !buf.subarray(0, 512).includes(0);
    default:
      return false;
  }
}

export type SavedFile = { storageKey: string; fileName: string; mimeType: string; size: number; kind: AttachmentKind };

export async function validateAndSave(file: File, folder: "submissions" | "materials" | "avatars" | "outlines" | "chat", allowed?: AttachmentKind[]): Promise<SavedFile> {
  const kind = kindFromMime(file.type);
  if (!kind || (allowed && !allowed.includes(kind))) {
    const list = (allowed ?? (Object.keys(FILE_RULES) as AttachmentKind[])).map((k) => FILE_RULES[k].label).join("; ");
    throw new Error(`Định dạng tệp không được hỗ trợ. Cho phép: ${list}.`);
  }
  const settings = await getSettings();
  const maxMB = Number(settings[FILE_RULES[kind].settingKey]) || 5;
  if (file.size > maxMB * 1024 * 1024) throw new Error(`Tệp vượt quá dung lượng cho phép (${maxMB} MB).`);
  if (file.size === 0) throw new Error("Tệp rỗng.");

  const buf = Buffer.from(await file.arrayBuffer());
  if (!signatureMatches(buf, file.type)) throw new Error("Nội dung tệp không khớp với định dạng khai báo.");

  const ext = FILE_RULES[kind].mimes[file.type];
  const now = new Date();
  const rel = path.posix.join(folder, `${now.getFullYear()}`, `${String(now.getMonth() + 1).padStart(2, "0")}`, `${randomBytes(16).toString("hex")}.${ext}`);
  const abs = path.join(ROOT, rel);
  await mkdir(path.dirname(abs), { recursive: true });
  await writeFile(abs, buf);

  const safeName = file.name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").slice(0, 150) || `tep.${ext}`;
  return { storageKey: rel, fileName: safeName, mimeType: file.type, size: file.size, kind };
}

function resolveKey(key: string) {
  const abs = path.resolve(ROOT, key);
  if (!abs.startsWith(ROOT + path.sep)) throw new Error("Invalid storage key");
  return abs;
}

export async function readStoredFile(key: string) {
  const abs = resolveKey(key);
  const [data, info] = await Promise.all([readFile(abs), stat(abs)]);
  return { data, size: info.size };
}

export async function deleteStoredFile(key: string | null | undefined) {
  if (!key) return;
  try {
    await unlink(resolveKey(key));
  } catch {
    /* ignore missing files */
  }
}

export function mimeFromKey(key: string) {
  const ext = key.split(".").pop()?.toLowerCase() ?? "";
  for (const rule of Object.values(FILE_RULES)) {
    for (const [mime, e] of Object.entries(rule.mimes)) if (e === ext) return mime;
  }
  return "application/octet-stream";
}
