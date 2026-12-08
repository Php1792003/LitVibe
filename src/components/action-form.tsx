"use client";

import * as React from "react";
import { useActionState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { ActionState } from "@/lib/action-utils";
import { FormPendingContext } from "@/components/ui/client";

type Action = (prev: ActionState, formData: FormData) => Promise<ActionState>;
type ClientValidator = (formData: FormData, submitter: HTMLElement | null) => Record<string, string> | null | undefined;

const FormStateContext = React.createContext<ActionState>({ ok: false });

export function FormFieldError({ name }: { name: string }) {
  const state = React.useContext(FormStateContext);
  const msg = state.errors?.[name];
  if (!msg) return null;
  return (
    <p role="alert" className="mt-1 text-xs font-medium text-rose">
      {msg}
    </p>
  );
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Built-in Vietnamese HTML5 constraint validation for every named input/textarea/select */
function validateHtmlConstraints(form: HTMLFormElement): Record<string, string> {
  const errors: Record<string, string> = {};
  const checkedRadioGroups = new Set<string>();
  const controls = Array.from(form.elements) as HTMLElement[];

  for (const el of controls) {
    if (
      !(
        el instanceof HTMLInputElement ||
        el instanceof HTMLTextAreaElement ||
        el instanceof HTMLSelectElement
      )
    ) {
      continue;
    }
    if (el.disabled || !el.name) continue;
    if (el instanceof HTMLInputElement && (el.type === "hidden" || el.type === "submit" || el.type === "button" || el.type === "file")) {
      continue;
    }
    const name = el.name;
    if (errors[name]) continue;

    // Radio groups
    if (el instanceof HTMLInputElement && el.type === "radio") {
      if (checkedRadioGroups.has(name)) continue;
      checkedRadioGroups.add(name);
      const group = Array.from(form.querySelectorAll<HTMLInputElement>(`input[type="radio"][name="${CSS.escape(name)}"]`));
      const isReq = group.some((r) => r.required);
      if (isReq && !group.some((r) => r.checked)) {
        errors[name] = el.dataset.requiredMsg || "Vui lòng chọn một phương án.";
      }
      continue;
    }

    // Checkboxes
    if (el instanceof HTMLInputElement && el.type === "checkbox") {
      if (el.required && !el.checked) {
        errors[name] = el.dataset.requiredMsg || "Vui lòng đánh dấu xác nhận mục này.";
      }
      continue;
    }

    const val = el.value.trim();

    if (el.required && !val) {
      errors[name] =
        el.dataset.requiredMsg ||
        (el instanceof HTMLSelectElement ? "Vui lòng chọn một giá trị." : "Trường này không được để trống.");
      continue;
    }

    if (!val) continue;

    if (el instanceof HTMLInputElement && el.type === "email" && !EMAIL_RE.test(val)) {
      errors[name] = "Email không đúng định dạng (ví dụ: ten@truong.edu.vn).";
      continue;
    }

    if (el instanceof HTMLInputElement && el.type === "url") {
      try {
        const u = new URL(val);
        if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error("proto");
      } catch {
        errors[name] = "Đường dẫn phải bắt đầu bằng https:// hoặc http://.";
        continue;
      }
    }

    if (el instanceof HTMLInputElement && el.type === "number") {
      const num = Number(val);
      if (Number.isNaN(num)) {
        errors[name] = "Vui lòng nhập một số hợp lệ.";
        continue;
      }
      const hasMin = el.min !== "";
      const hasMax = el.max !== "";
      const minVal = Number(el.min);
      const maxVal = Number(el.max);
      if (hasMin && num < minVal) {
        errors[name] = hasMax ? `Giá trị phải từ ${minVal} đến ${maxVal}.` : `Giá trị tối thiểu là ${minVal}.`;
        continue;
      }
      if (hasMax && num > maxVal) {
        errors[name] = hasMin ? `Giá trị phải từ ${minVal} đến ${maxVal}.` : `Giá trị tối đa là ${maxVal}.`;
        continue;
      }
    }

    if ((el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) && el.minLength > 0 && val.length < el.minLength) {
      errors[name] = `Cần nhập tối thiểu ${el.minLength} ký tự (hiện có ${val.length}).`;
      continue;
    }

    if ((el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) && el.maxLength > 0 && val.length > el.maxLength) {
      errors[name] = `Không được vượt quá ${el.maxLength} ký tự.`;
      continue;
    }

    if (el instanceof HTMLInputElement && el.pattern) {
      try {
        const re = new RegExp(`^(?:${el.pattern})$`);
        if (!re.test(val)) {
          errors[name] = el.dataset.patternMsg || el.title || "Định dạng nhập vào chưa hợp lệ.";
        }
      } catch {
        /* ignore invalid regex */
      }
    }
  }

  return errors;
}

/**
 * Form wrapper around a server action:
 * - Instant client-side Vietnamese validation (HTML5 constraints + optional custom validator)
 * - Automatic aria-invalid="true" highlighting + focus/scroll to first invalid field
 * - Clears field errors immediately when the user edits that field
 * - Merges server-side Zod/business errors seamlessly & displays crisp toasts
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
  validate,
  skipHtmlValidation,
}: {
  action: Action;
  children: React.ReactNode | ((state: ActionState, pending: boolean) => React.ReactNode);
  className?: string;
  resetOnSuccess?: boolean;
  redirectTo?: string;
  onSuccess?: (state: ActionState) => void;
  silent?: boolean;
  id?: string;
  validate?: ClientValidator;
  skipHtmlValidation?: boolean;
}) {
  const [serverState, formAction] = useActionState(action, { ok: false } as ActionState);
  const [clientErrors, setClientErrors] = React.useState<Record<string, string> | null>(null);
  const [dismissedFields, setDismissedFields] = React.useState<Set<string>>(() => new Set());
  const [pending, startTransition] = useTransition();
  const formRef = React.useRef<HTMLFormElement>(null);
  const router = useRouter();
  const lastState = React.useRef<ActionState | null>(null);
  const onSuccessRef = React.useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  const focusFirstError = React.useCallback((errors: Record<string, string>) => {
    const form = formRef.current;
    if (!form) return;
    const keys = Object.keys(errors);
    for (const key of keys) {
      const target =
        form.querySelector<HTMLElement>(`[name="${CSS.escape(key)}"]:not([type="hidden"])`) ||
        form.querySelector<HTMLElement>(`[data-field="${CSS.escape(key)}"]`);
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "center" });
        if (typeof target.focus === "function") target.focus({ preventScroll: true });
        break;
      }
    }
  }, []);

  React.useEffect(() => {
    if (serverState === lastState.current || (!serverState.ok && !serverState.message)) return;
    lastState.current = serverState;
    setDismissedFields(new Set());
    if (serverState.ok) {
      setClientErrors(null);
      if (serverState.message && !silent) toast.success(serverState.message);
      if (resetOnSuccess) formRef.current?.reset();
      onSuccessRef.current?.(serverState);
      if (redirectTo) router.push(redirectTo);
      else router.refresh();
    } else {
      if (serverState.message) toast.error(serverState.message);
      if (serverState.errors && Object.keys(serverState.errors).length > 0) {
        focusFirstError(serverState.errors);
      }
    }
  }, [serverState, resetOnSuccess, redirectTo, router, silent, focusFirstError]);

  // Compute merged active errors (client errors take precedence; editing a field clears its error)
  const mergedErrors = React.useMemo(() => {
    const base = clientErrors ?? serverState.errors;
    if (!base) return undefined;
    const filtered: Record<string, string> = {};
    for (const [k, v] of Object.entries(base)) {
      if (!dismissedFields.has(k) && v) filtered[k] = v;
    }
    return Object.keys(filtered).length > 0 ? filtered : undefined;
  }, [clientErrors, serverState.errors, dismissedFields]);

  const effectiveState = React.useMemo<ActionState>(
    () => ({ ...serverState, errors: mergedErrors }),
    [serverState, mergedErrors],
  );

  // Sync aria-invalid="true" directly onto matching form controls for instant red outline
  React.useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    const controls = Array.from(form.elements);
    for (const el of controls) {
      if (
        el instanceof HTMLInputElement ||
        el instanceof HTMLTextAreaElement ||
        el instanceof HTMLSelectElement
      ) {
        if (!el.name) continue;
        if (mergedErrors && mergedErrors[el.name]) {
          el.setAttribute("aria-invalid", "true");
        } else {
          el.removeAttribute("aria-invalid");
        }
      }
    }
  }, [mergedErrors]);

  function clearFieldError(e: React.FormEvent<HTMLFormElement>) {
    const target = e.target as HTMLElement | null;
    const name = target?.getAttribute("name");
    if (!name) return;
    if ((clientErrors && clientErrors[name]) || (serverState.errors && serverState.errors[name])) {
      setDismissedFields((prev) => {
        if (prev.has(name)) return prev;
        const next = new Set(prev);
        next.add(name);
        return next;
      });
    }
  }

  return (
    <FormStateContext.Provider value={effectiveState}>
      <FormPendingContext.Provider value={pending}>
        <form
          id={id}
          ref={formRef}
          className={className}
          noValidate
          onInput={clearFieldError}
          onChange={clearFieldError}
          onSubmit={(e) => {
            e.preventDefault();
            const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
            const fd = new FormData(e.currentTarget, submitter);
            const skipForSubmitter = submitter?.getAttribute("formnovalidate") !== null;

            const errs: Record<string, string> = {};
            if (!skipHtmlValidation && !skipForSubmitter) {
              Object.assign(errs, validateHtmlConstraints(e.currentTarget));
            }
            if (validate) {
              const custom = validate(fd, submitter);
              if (custom) Object.assign(errs, custom);
            }

            if (Object.keys(errs).length > 0) {
              setDismissedFields(new Set());
              setClientErrors(errs);
              const firstMsg = Object.values(errs)[0];
              toast.error(Object.keys(errs).length === 1 ? firstMsg : `Vui lòng kiểm tra lại ${Object.keys(errs).length} trường thông tin.`);
              requestAnimationFrame(() => focusFirstError(errs));
              return;
            }

            setClientErrors(null);
            setDismissedFields(new Set());
            startTransition(() => formAction(fd));
          }}
        >
          {typeof children === "function" ? children(effectiveState, pending) : children}
        </form>
      </FormPendingContext.Provider>
    </FormStateContext.Provider>
  );
}
