import { ZodError } from "zod";
import { AuthError } from "./auth";

/** Standard return shape for server actions consumed by forms (useActionState) */
export type ActionState = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string>;
  data?: Record<string, unknown>;
};

export const initialActionState: ActionState = { ok: false };

export function fail(message: string, errors?: Record<string, string>): ActionState {
  return { ok: false, message, errors };
}
export function success(message?: string, data?: Record<string, unknown>): ActionState {
  return { ok: true, message, data };
}

/** Convert thrown errors into a friendly ActionState */
export function handleActionError(err: unknown): ActionState {
  // Let Next.js redirects/notFound propagate
  if (err && typeof err === "object" && "digest" in err && String((err as { digest: unknown }).digest).startsWith("NEXT_")) {
    throw err;
  }
  if (err instanceof ZodError) {
    const errors: Record<string, string> = {};
    for (const issue of err.issues) {
      const key = issue.path.join(".") || "form";
      if (!errors[key]) errors[key] = issue.message;
    }
    return { ok: false, message: "Vui lòng kiểm tra lại thông tin.", errors };
  }
  if (err instanceof AuthError) return { ok: false, message: err.message };
  if (err instanceof Error && err.name === "UserFacingError") return { ok: false, message: err.message };
  console.error("[action-error]", err);
  return { ok: false, message: "Đã có lỗi xảy ra. Vui lòng thử lại sau." };
}

export class UserFacingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UserFacingError";
  }
}
