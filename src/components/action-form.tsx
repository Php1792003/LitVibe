"use client";

import * as React from "react";
import { useActionState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { ActionState } from "@/lib/action-utils";
import { FormPendingContext } from "@/components/ui/client";

type Action = (prev: ActionState, formData: FormData) => Promise<ActionState>;

const FormStateContext = React.createContext<ActionState>({ ok: false });

export function FormFieldError({ name }: { name: string }) {
  const state = React.useContext(FormStateContext);
  const msg = state.errors?.[name];
  if (!msg) return null;
  return <p className="mt-1 text-xs font-medium text-rose">{msg}</p>;
}

/**
 * Form wrapper around a server action: shows toasts, exposes field errors via context
 * (for Server Component children via <FormFieldError />) or render-prop (for Client Components),
 * optionally resets / redirects / refreshes on success.
 */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess,
  redirectTo,
  onSuccess,
  silent,
  id,
}: {
  action: Action;
  children: React.ReactNode | ((state: ActionState, pending: boolean) => React.ReactNode);
  className?: string;
  resetOnSuccess?: boolean;
  redirectTo?: string;
  onSuccess?: (state: ActionState) => void;
  silent?: boolean;
  id?: string;
}) {
  const [state, formAction] = useActionState(action, { ok: false } as ActionState);
  const [pending, startTransition] = useTransition();
  const formRef = React.useRef<HTMLFormElement>(null);
  const router = useRouter();
  const lastState = React.useRef<ActionState | null>(null);
  const onSuccessRef = React.useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  React.useEffect(() => {
    if (state === lastState.current || (!state.ok && !state.message)) return;
    lastState.current = state;
    if (state.ok) {
      if (state.message && !silent) toast.success(state.message);
      if (resetOnSuccess) formRef.current?.reset();
      onSuccessRef.current?.(state);
      if (redirectTo) router.push(redirectTo);
      else router.refresh();
    } else if (state.message) {
      toast.error(state.message);
    }
  }, [state, resetOnSuccess, redirectTo, router, silent]);

  return (
    <FormStateContext.Provider value={state}>
      <FormPendingContext.Provider value={pending}>
        <form
          id={id}
          ref={formRef}
          className={className}
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
            const fd = new FormData(e.currentTarget, submitter);
            startTransition(() => formAction(fd));
          }}
        >
          {typeof children === "function" ? children(state, pending) : children}
        </form>
      </FormPendingContext.Provider>
    </FormStateContext.Provider>
  );
}
