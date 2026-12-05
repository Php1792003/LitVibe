import "server-only";
import { prisma } from "./db";
import { notify } from "./services";
import { ACHIEVEMENTS, type AchievementKey } from "./constants";

export { ACHIEVEMENTS, type AchievementKey };

async function award(userId: string, key: AchievementKey) {
  const achievement = await prisma.achievement.findUnique({ where: { key } });
  if (!achievement) return;
  const existing = await prisma.userAchievement.findUnique({
    where: { userId_achievementId: { userId, achievementId: achievement.id } },
  });
  if (existing) return;
  await prisma.userAchievement.create({ data: { userId, achievementId: achievement.id } });
  await notify(userId, {
    type: "ACHIEVEMENT",
    title: `Huy hiệu mới: ${achievement.name}`,
    message: achievement.description,
    link: "/profile",
  });
}

/** Evaluate all achievement rules for a user. Cheap enough to call after key events. */
export async function evaluateAchievements(userId: string) {
  const [drafts, submitted, published, likes, comments, ideas, completed, challenge] = await Promise.all([
    prisma.writingSubmission.count({ where: { authorId: userId } }),
    prisma.writingSubmission.count({ where: { authorId: userId, submittedAt: { not: null } } }),
    prisma.publishedWork.count({ where: { authorId: userId } }),
    prisma.publishedWork.aggregate({ where: { authorId: userId }, _sum: { likeCount: true } }),
    prisma.comment.count({ where: { authorId: userId } }),
    prisma.idea.count({ where: { userId } }),
    prisma.studentProgress.count({ where: { userId, status: "COMPLETED" } }),
    prisma.writingSubmission.count({ where: { authorId: userId, challengeId: { not: null } } }),
  ]);
  const rules: [boolean, AchievementKey][] = [
    [drafts >= 1, "FIRST_DRAFT"],
    [submitted >= 1, "FIRST_SUBMIT"],
    [published >= 1, "FIRST_PUBLISH"],
    [published >= 5, "FIVE_PUBLISH"],
    [(likes._sum.likeCount ?? 0) >= 10, "TEN_LIKES"],
    [comments >= 1, "FIRST_COMMENT"],
    [ideas >= 5, "IDEA_COLLECTOR"],
    [completed >= 5, "STUDIOUS"],
    [challenge >= 1, "CHALLENGER"],
  ];
  for (const [ok, key] of rules) if (ok) await award(userId, key);
}
