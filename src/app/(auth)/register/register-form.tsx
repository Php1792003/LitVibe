"use client";

import { UserPlus } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { Checkbox, Field, FieldError, Input } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/client";
import { registerAction } from "@/actions/auth";

export function RegisterForm() {
  return (
    <ActionForm
      action={registerAction}
      validate={(fd) => {
        const errs: Record<string, string> = {};
        const pw = String(fd.get("password") ?? "");
        const cf = String(fd.get("confirm") ?? "");
        if (pw && cf && pw !== cf) errs.confirm = "Mật khẩu nhập lại không khớp.";
        if (fd.get("agree") !== "on") errs.agree = "Bạn cần đồng ý với Quy tắc cộng đồng LitVibe.";
        return errs;
      }}
      className="mt-8 space-y-4"
    >
      {(s) => (
        <>
          <Field label="Họ và tên" htmlFor="fullName" required error={s.errors?.fullName}>
            <Input
              id="fullName"
              name="fullName"
              autoComplete="name"
              placeholder="Nguyễn Văn A"
              required
              minLength={2}
              maxLength={80}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Tên đăng nhập" htmlFor="username" required error={s.errors?.username}>
              <Input
                id="username"
                name="username"
                autoComplete="username"
                placeholder="vananh"
                required
                minLength={3}
                maxLength={24}
                pattern="[a-z0-9_.]{3,24}"
                data-pattern-msg="3–24 ký tự: chữ thường không dấu, số, dấu chấm hoặc gạch dưới."
              />
            </Field>
            <Field label="Mã lớp" htmlFor="classCode" required error={s.errors?.classCode} hint="Ví dụ: VAN8A1">
              <Input
                id="classCode"
                name="classCode"
                className="uppercase"
                placeholder="VAN8A1"
                required
                minLength={4}
                maxLength={16}
                pattern="[A-Za-z0-9]{4,16}"
                data-pattern-msg="Mã lớp gồm 4–16 chữ cái hoặc số."
              />
            </Field>
          </div>
          <Field label="Email" htmlFor="email" required error={s.errors?.email}>
            <Input id="email" name="email" type="email" autoComplete="email" placeholder="ban@truong.edu.vn" required />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Mật khẩu" htmlFor="password" required error={s.errors?.password} hint="Tối thiểu 8 ký tự">
              <Input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} />
            </Field>
            <Field label="Nhập lại mật khẩu" htmlFor="confirm" required error={s.errors?.confirm}>
              <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required minLength={8} maxLength={72} />
            </Field>
          </div>
          <div>
            <Checkbox
              name="agree"
              required
              data-required-msg="Bạn cần đồng ý với Quy tắc cộng đồng LitVibe."
              label={<span>Mình đồng ý ứng xử văn minh theo Quy tắc cộng đồng LitVibe.</span>}
            />
            <FieldError message={s.errors?.agree} />
          </div>
          <SubmitButton className="w-full" size="lg" pendingText="Đang tạo tài khoản...">
            <UserPlus /> Tạo tài khoản
          </SubmitButton>
        </>
      )}
    </ActionForm>
  );
}
