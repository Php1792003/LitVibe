"use client";

import { useState } from "react";
import { Eye, EyeOff, LogIn } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { Field, Input } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/client";
import { loginAction } from "@/actions/auth";

export function LoginForm({ next }: { next?: string }) {
  const [show, setShow] = useState(false);
  return (
    <ActionForm action={loginAction} className="mt-8 space-y-4">
      {(s) => (
        <>
          <input type="hidden" name="next" value={next ?? ""} />
          <Field label="Email hoặc tên đăng nhập" htmlFor="identifier" required error={s.errors?.identifier}>
            <Input
              id="identifier"
              name="identifier"
              autoComplete="username"
              placeholder="vd: minhanh"
              required
              data-required-msg="Vui lòng nhập email hoặc tên đăng nhập."
              autoFocus
            />
          </Field>
          <Field label="Mật khẩu" htmlFor="password" required error={s.errors?.password}>
            <div className="relative">
              <Input
                id="password"
                name="password"
                type={show ? "text" : "password"}
                autoComplete="current-password"
                required
                data-required-msg="Vui lòng nhập mật khẩu."
                className="pr-10"
              />
              <button type="button" onClick={() => setShow(!show)} className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-muted hover:text-navy" aria-label={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"}>
                {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </Field>
          <SubmitButton className="w-full" size="lg" pendingText="Đang đăng nhập...">
            <LogIn /> Đăng nhập
          </SubmitButton>
        </>
      )}
    </ActionForm>
  );
}
