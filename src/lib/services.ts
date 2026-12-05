import "server-only";
import { prisma } from "./db";
import { DEFAULT_SETTINGS, type SettingKey } from "./constants";

export { DEFAULT_SETTINGS, type SettingKey };

export async function getSettings(): Promise<Record<SettingKey, string>> {
  const rows = await prisma.systemSetting.findMany();
  const map = { ...DEFAULT_SETTINGS } as Record<SettingKey, string>;
  for (const r of rows) if (r.key in map) map[r.key as SettingKey] = r.value;
  return map;
}

export async function getSetting(key: SettingKey) {
  const row = await prisma.systemSetting.findUnique({ where: { key } });
  return row?.value ?? DEFAULT_SETTINGS[key];
}

// ───────── Notifications, activity & moderation logs ─────────
export async function notify(
  userId: string,
  data: { type: string; title: string; message: string; link?: string },
) {
  return prisma.notification.create({ data: { userId, ...data } });
}

export async function notifyMany(
  userIds: string[],
  data: { type: string; title: string; message: string; link?: string },
) {
  if (!userIds.length) return;
  await prisma.notification.createMany({ data: userIds.map((userId) => ({ userId, ...data })) });
}

export async function logActivity(userId: string, type: string, message: string, link?: string) {
  return prisma.activity.create({ data: { userId, type, message, link } });
}

export async function logModeration(actorId: string, action: string, targetType: string, targetId: string, note?: string) {
  return prisma.moderationLog.create({ data: { actorId, action, targetType, targetId, note } });
}

// ───────── Content filter (văn hóa ứng xử) ─────────
export async function checkContent(text: string): Promise<{ flagged: boolean; words: string[] }> {
  const banned = (await getSetting("bannedWords"))
    .split(",")
    .map((w) => w.trim().toLowerCase())
    .filter(Boolean);
  const lower = ` ${text.toLowerCase()} `;
  const words = banned.filter((w) => new RegExp(`(^|[^\\p{L}])${escapeRegExp(w)}([^\\p{L}]|$)`, "u").test(lower));
  return { flagged: words.length > 0, words };
}

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// ───────── Simple in-memory rate limiter (per process) ─────────
const buckets = new Map<string, { count: number; reset: number }>();
export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    return true;
  }
  if (b.count >= limit) return false;
  b.count++;
  return true;
}
