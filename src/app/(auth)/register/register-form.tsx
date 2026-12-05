"use client";

import { UserPlus } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { Checkbox, Field, FieldError, Input } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/client";
import { registerAction } from "@/actions/auth";

export function RegisterForm() {
  return (
    <ActionForm action={registerAction} className="mt-8 space-y-4">
      {(s) => (
        <>
          <Field label="Họ và tên" htmlFor="fullName" error={s.errors?.fullName}>
            <Input id="fullName" name="fullName" autoComplete="name" placeholder="Nguyễn Văn A" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Tên đăng nhập" htmlFor="username" error={s.errors?.username}>
              <Input id="username" name="username" autoComplete="username" placeholder="vananh" />
            </Field>
            <Field label="Mã lớp" htmlFor="classCode" error={s.errors?.classCode} hint="Ví dụ: VAN8A1">
              <Input id="classCode" name="classCode" className="uppercase" placeholder="VAN8A1" />
            </Field>
          </div>
          <Field label="Email" htmlFor="email" error={s.errors?.email}>
            <Input id="email" name="email" type="email" autoComplete="email" placeholder="ban@truong.edu.vn" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Mật khẩu" htmlFor="password" error={s.errors?.password}>
              <Input id="password" name="password" type="password" autoComplete="new-password" />
            </Field>
            <Field label="Nhập lại mật khẩu" htmlFor="confirm" error={s.errors?.confirm}>
              <Input id="confirm" name="confirm" type="password" autoComplete="new-password" />
            </Field>
          </div>
          <div>
            <Checkbox name="agree" label={<span>Mình đồng ý ứng xử văn minh theo Quy tắc cộng đồng LitVibe.</span>} />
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
