"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { assertUser } from "@/lib/auth";
import { evaluateAchievements } from "@/lib/achievements";
import { logActivity } from "@/lib/services";
import { fail, handleActionError, success, type ActionState } from "@/lib/action-utils";

export async function toggleBookmarkAction(materialId: string, kind: "FAVORITE" | "SAVED") {
  const user = await assertUser();
  const mat = await prisma.learningMaterial.findUnique({ where: { id: materialId } });
  if (!mat) return { ok: false, active: false };

  const existing = await prisma.materialBookmark.findUnique({
    where: { userId_materialId_kind: { userId: user.id, materialId, kind } },
  });
  if (existing) {
    await prisma.materialBookmark.delete({ where: { id: existing.id } });
    revalidatePath("/library");
    revalidatePath("/library/saved");
    revalidatePath(`/library/${mat.slug}`);
    return { ok: true, active: false };
  }
  await prisma.materialBookmark.create({ data: { userId: user.id, materialId, kind } });
  revalidatePath("/library");
  revalidatePath("/library/saved");
  revalidatePath(`/library/${mat.slug}`);
  return { ok: true, active: true };
}

export async function toggleProgressAction(materialId: string, completed: boolean) {
  const user = await assertUser();
  const mat = await prisma.learningMaterial.findUnique({ where: { id: materialId } });
  if (!mat) return { ok: false };

  await prisma.studentProgress.upsert({
    where: { userId_materialId: { userId: user.id, materialId } },
    update: {
      status: completed ? "COMPLETED" : "IN_PROGRESS",
      percent: completed ? 100 : 50,
      lastViewedAt: new Date(),
      completedAt: completed ? new Date() : null,
    },
    create: {
      userId: user.id,
      materialId,
      status: completed ? "COMPLETED" : "IN_PROGRESS",
      percent: completed ? 100 : 50,
      completedAt: completed ? new Date() : null,
    },
  });

  if (completed) {
    await logActivity(user.id, "COMPLETE_MATERIAL", `đã hoàn thành học liệu "${mat.title}"`, `/library/${mat.slug}`);
    await evaluateAchievements(user.id);
  }
  revalidatePath("/library");
  revalidatePath("/library/saved");
  revalidatePath("/dashboard");
  revalidatePath(`/library/${mat.slug}`);
  return { ok: true, completed };
}

type QuizQuestion = { question: string; options: string[]; answer: number; explain?: string };

export async function submitQuizAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const user = await assertUser();
    const exerciseId = String(formData.get("exerciseId") ?? "");
    const exercise = await prisma.exercise.findUnique({
      where: { id: exerciseId },
      include: { material: true },
    });
    if (!exercise || exercise.kind !== "QUIZ") return fail("Không tìm thấy bài trắc nghiệm.");

    const questions: QuizQuestion[] = JSON.parse(exercise.questions || "[]");
    if (questions.length === 0) return fail("Bài trắc nghiệm chưa có câu hỏi.");

    const answers: number[] = [];
    const missing: Record<string, string> = {};
    let correct = 0;
    for (let i = 0; i < questions.length; i++) {
      const raw = formData.get(`q_${i}`);
      if (raw === null || String(raw).trim() === "") {
        missing[`q_${i}`] = `Vui lòng chọn đáp án cho Câu ${i + 1}.`;
        answers.push(-1);
        continue;
      }
      const chosen = Number(raw);
      answers.push(chosen);
      if (chosen === questions[i].answer) correct++;
    }
    if (Object.keys(missing).length > 0) {
      return fail(`Bạn còn ${Object.keys(missing).length} câu hỏi chưa chọn đáp án.`, missing);
    }
    const score = Math.round((correct / questions.length) * 100) / 10; // scale 0-10

    await prisma.exerciseAttempt.create({
      data: {
        exerciseId: exercise.id,
        userId: user.id,
        answers: JSON.stringify(answers),
        score,
      },
    });

    if (exercise.materialId) {
      await prisma.studentProgress.upsert({
        where: { userId_materialId: { userId: user.id, materialId: exercise.materialId } },
        update: { status: "COMPLETED", percent: 100, completedAt: new Date(), lastViewedAt: new Date() },
        create: { userId: user.id, materialId: exercise.materialId, status: "COMPLETED", percent: 100, completedAt: new Date() },
      });
      await evaluateAchievements(user.id);
      if (exercise.material) revalidatePath(`/library/${exercise.material.slug}`);
    }
    revalidatePath("/dashboard");
    return success(`Bạn đạt ${score}/10 điểm (${correct}/${questions.length} câu đúng)!`, { score, correct, total: questions.length, answers });
  } catch (err) {
    return handleActionError(err);
  }
}

const essaySchema = z.object({
  exerciseId: z.string().min(1),
  essayAnswer: z.string().trim().min(30, "Đoạn viết cần tối thiểu 30 ký tự để lưu kết quả.").max(8000),
});

export async function submitEssayExerciseAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const user = await assertUser();
    const data = essaySchema.parse(Object.fromEntries(formData));
    const exercise = await prisma.exercise.findUnique({ where: { id: data.exerciseId }, include: { material: true } });
    if (!exercise || exercise.kind !== "ESSAY") return fail("Không tìm thấy bài luyện viết.");

    await prisma.exerciseAttempt.create({
      data: {
        exerciseId: exercise.id,
        userId: user.id,
        essayAnswer: data.essayAnswer,
      },
    });

    if (exercise.materialId) {
      await prisma.studentProgress.upsert({
        where: { userId_materialId: { userId: user.id, materialId: exercise.materialId } },
        update: { status: "COMPLETED", percent: 100, completedAt: new Date(), lastViewedAt: new Date() },
        create: { userId: user.id, materialId: exercise.materialId, status: "COMPLETED", percent: 100, completedAt: new Date() },
      });
      await evaluateAchievements(user.id);
      if (exercise.material) revalidatePath(`/library/${exercise.material.slug}`);
    }
    return success("Đã lưu bài luyện viết của bạn!");
  } catch (err) {
    return handleActionError(err);
  }
}
