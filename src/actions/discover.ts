"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { assertUser } from "@/lib/auth";
import { evaluateAchievements } from "@/lib/achievements";
import { getSetting, rateLimit } from "@/lib/services";
import { generateIdeaSpark, RANDOM_PROMPTS, type IdeaSparkResult } from "@/lib/idea-engine";
import { fail, handleActionError, success, type ActionState } from "@/lib/action-utils";
import { IDEA_COLORS, SUBMISSION_GENRES, type SubmissionGenre } from "@/lib/constants";
import { countWords, pickRandom } from "@/lib/utils";

const sparkSchema = z.object({
  topic: z.string().trim().min(2, "Nhập chủ đề hoặc từ khóa ít nhất 2 ký tự").max(160),
  genre: z.enum(SUBMISSION_GENRES),
  mood: z.string().trim().max(80).optional().default(""),
});

export async function sparkIdeaAction(input: { topic: string; genre: string; mood?: string }): Promise<{ ok: boolean; error?: string; result?: IdeaSparkResult }> {
  try {
    const user = await assertUser();
    if (!rateLimit(`idea:${user.id}`, 30, 10 * 60 * 1000)) {
      return { ok: false, error: "Bạn đang gợi ý quá nhanh, hãy nghỉ vài phút để suy ngẫm nhé." };
    }
    const parsed = sparkSchema.parse(input);
    const allowAi = (await getSetting("aiEnabled")) === "true";
    const result = await generateIdeaSpark({ topic: parsed.topic, genre: parsed.genre, mood: parsed.mood, allowAi });
    return { ok: true, result };
  } catch (err) {
    if (err instanceof z.ZodError) return { ok: false, error: err.issues[0]?.message ?? "Dữ liệu chưa hợp lệ." };
    return { ok: false, error: "Không thể tạo gợi ý lúc này." };
  }
}

export async function randomPromptAction(excludeTitle?: string) {
  await assertUser();
  const pool = RANDOM_PROMPTS.filter((p) => p.title !== excludeTitle);
  return pickRandom(pool.length ? pool : RANDOM_PROMPTS);
}

const ideaSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(2, "Nhập tiêu đề ý tưởng").max(160),
  content: z.string().trim().min(5, "Nội dung ý tưởng tối thiểu 5 ký tự").max(6000),
  tags: z.string().trim().max(200).optional().default(""),
  color: z.enum(IDEA_COLORS).optional().default("cream"),
  source: z.enum(["MANUAL", "GENERATOR", "AI", "CHALLENGE"]).optional().default("MANUAL"),
});

export async function saveIdeaAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const user = await assertUser();
    const data = ideaSchema.parse(Object.fromEntries(formData));

    if (data.id) {
      const existing = await prisma.idea.findUnique({ where: { id: data.id } });
      if (!existing || existing.userId !== user.id) return fail("Không tìm thấy ý tưởng.");
      await prisma.idea.update({
        where: { id: data.id },
        data: { title: data.title, content: data.content, tags: data.tags || null, color: data.color },
      });
      revalidatePath("/discover");
      revalidatePath("/discover/notebook");
      return success("Đã cập nhật ý tưởng trong sổ tay!");
    }

    await prisma.idea.create({
      data: {
        userId: user.id,
        title: data.title,
        content: data.content,
        tags: data.tags || null,
        color: data.color,
        source: data.source,
      },
    });
    await evaluateAchievements(user.id);
    revalidatePath("/discover");
    revalidatePath("/discover/notebook");
    revalidatePath("/dashboard");
    return success("Đã lưu vào Sổ tay ý tưởng cá nhân!");
  } catch (err) {
    return handleActionError(err);
  }
}

export async function togglePinIdeaAction(id: string) {
  const user = await assertUser();
  const idea = await prisma.idea.findUnique({ where: { id } });
  if (!idea || idea.userId !== user.id) return { ok: false };
  await prisma.idea.update({ where: { id }, data: { pinned: !idea.pinned } });
  revalidatePath("/discover/notebook");
  revalidatePath("/discover");
  return { ok: true };
}

export async function deleteIdeaAction(formData: FormData) {
  const user = await assertUser();
  const id = String(formData.get("id") ?? "");
  await prisma.idea.deleteMany({ where: { id, userId: user.id } });
  revalidatePath("/discover/notebook");
  revalidatePath("/discover");
  revalidatePath("/dashboard");
}

export async function turnIdeaIntoDraftAction(formData: FormData) {
  const user = await assertUser();
  const ideaId = String(formData.get("id") ?? "");
  const idea = await prisma.idea.findUnique({ where: { id: ideaId } });
  if (!idea || idea.userId !== user.id) redirect("/studio/new");

  const genre: SubmissionGenre = "TAN_VAN";
  const draft = await prisma.writingSubmission.create({
    data: {
      authorId: user.id,
      title: idea.title,
      description: `Khởi tạo từ Sổ tay ý tưởng`,
      genre,
      topic: idea.tags?.split(",")[0]?.trim() || "Tự chọn",
      content: `> Ghi chú ý tưởng:\n> ${idea.content.replace(/\n/g, "\n> ")}\n\n`,
      wordCount: countWords(idea.content),
      status: "DRAFT",
    },
  });
  await evaluateAchievements(user.id);
  revalidatePath("/studio");
  redirect(`/studio/${draft.id}/edit`);
}
