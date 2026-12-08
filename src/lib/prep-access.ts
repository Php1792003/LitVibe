import "server-only";
import { prisma } from "./db";
import type { CurrentUser } from "./auth";

export type PrepAccessResult = {
  canView: boolean;
  canReviewAsPeer: boolean;
  canManageAsTeacher: boolean;
  reason: "OWNER" | "TEACHER" | "PEER_GRANTED" | "CLASS_SHARED" | "DENIED";
};

/**
 * Single source of truth for PrepSubmission privacy & sharing rules:
 * - Default PRIVATE: visible only to the student author and teachers/admins.
 * - Individual peer review: visible/reviewable only to students explicitly granted
 *   a PrepPeerPermission by a teacher (and only once submitted, never DRAFT).
 * - Class shared: visible (and optionally reviewable) to ALL students of the SAME class
 *   (`outline.classId`), never to students of other classes.
 */
export async function checkPrepAccess(
  user: CurrentUser,
  submission: {
    id: string;
    studentId: string;
    status: string;
    visibility: string;
    allowClassReview: boolean;
    outline: { classId: string; assignedTeacherId: string; status?: string };
  },
): Promise<PrepAccessResult> {
  if (user.role === "ADMIN" || user.role === "TEACHER") {
    return { canView: true, canReviewAsPeer: false, canManageAsTeacher: true, reason: "TEACHER" };
  }

  if (user.id === submission.studentId) {
    return { canView: true, canReviewAsPeer: false, canManageAsTeacher: false, reason: "OWNER" };
  }

  // Unsubmitted drafts or recalled outlines are never visible to classmates
  if (submission.status === "DRAFT" || (submission.outline.status && submission.outline.status !== "OPEN")) {
    return { canView: false, canReviewAsPeer: false, canManageAsTeacher: false, reason: "DENIED" };
  }

  const peerPerm = await prisma.prepPeerPermission.findUnique({
    where: { submissionId_reviewerId: { submissionId: submission.id, reviewerId: user.id } },
  });
  if (peerPerm) {
    return {
      canView: true,
      canReviewAsPeer: peerPerm.canReview,
      canManageAsTeacher: false,
      reason: "PEER_GRANTED",
    };
  }

  if (submission.visibility === "CLASS_SHARED" && user.classId && user.classId === submission.outline.classId) {
    return {
      canView: true,
      canReviewAsPeer: submission.allowClassReview,
      canManageAsTeacher: false,
      reason: "CLASS_SHARED",
    };
  }

  return { canView: false, canReviewAsPeer: false, canManageAsTeacher: false, reason: "DENIED" };
}
