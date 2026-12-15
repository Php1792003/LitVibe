"use client";

import * as React from "react";
import { createPortal, useFormStatus } from "react-dom";
import { AlertCircle, AlertTriangle, FileText, Info, Loader2, Trash2, Undo2, X } from "lucide-react";
import { Button, type ButtonProps } from "./button";
import { cn } from "@/lib/utils";

/** Pending state shared by <ActionForm> (which submits via transitions) */
export const FormPendingContext = React.createContext(false);

function usePending() {
  const { pending } = useFormStatus();
  const ctx = React.useContext(FormPendingContext);
  return pending || ctx;
}

/** Submit button that shows a spinner while its parent <form> action is pending */
export function SubmitButton({ children, pendingText, ...props }: ButtonProps & { pendingText?: string }) {
  const pending = usePending();
  return (
    <Button type="submit" disabled={pending || props.disabled} aria-busy={pending} {...props}>
      {pending ? <Loader2 className="animate-spin" /> : null}
      {pending && pendingText ? pendingText : children}
    </Button>
  );
}

/** Accessible modal dialog (portaled to document.body so parent overflow never clips it) */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-navy-900/60 backdrop-blur-[6px] animate-fade-in" onClick={onClose} />
      <div
        className={cn(
          "relative max-h-[90vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] ring-1 ring-navy/10 shadow-[0_24px_64px_-12px_rgba(15,31,54,0.38)] animate-fade-up sm:max-w-lg sm:rounded-2xl sm:p-6",
          className,
        )}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="font-sans text-[18px] font-semibold tracking-[-0.015em] text-navy">{title}</h2>
            {description && <p className="mt-1 text-sm leading-relaxed text-muted">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="-mr-1 -mt-1 rounded-lg p-1.5 text-muted transition hover:bg-cream hover:text-navy"
            aria-label="Đóng"
          >
            <X className="size-4" />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** Button that opens a refined confirmation modal before submitting its parent form */
export function ConfirmSubmit({
  message,
  confirmTitle,
  confirmText,
  cancelText = "Hủy bỏ",
  targetLabel,
  targetMeta,
  note,
  tone,
  children,
  name,
  value,
  disabled,
  onClick,
  ...props
}: ButtonProps & {
  message: string;
  confirmTitle?: string;
  confirmText?: string;
  cancelText?: string;
  targetLabel?: string;
  targetMeta?: string;
  note?: string;
  tone?: "danger" | "warning";
}) {
  const pending = usePending();
  const [open, setOpen] = React.useState(false);
  const submitRef = React.useRef<HTMLButtonElement>(null);
  const wasPendingRef = React.useRef(false);

  const isRecall = tone === "warning" || (!tone && /thu hồi/i.test(message));
  const resolvedTone = tone ?? (isRecall ? "warning" : "danger");
  const resolvedTitle = confirmTitle ?? (isRecall ? "Thu hồi bài tập đã giao" : "Xác nhận xóa");
  const resolvedConfirmText = confirmText ?? (isRecall ? "Xác nhận thu hồi" : "Xác nhận xóa");
  const resolvedNote =
    note ??
    (resolvedTone === "danger"
      ? "Thao tác này không thể hoàn tác sau khi thực hiện."
      : undefined);

  // Auto-close modal once the triggered form submission finishes
  React.useEffect(() => {
    if (wasPendingRef.current && !pending) {
      setOpen(false);
    }
    wasPendingRef.current = pending;
  }, [pending]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !pending) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, pending]);

  function handleConfirm() {
    const btn = submitRef.current;
    const form = btn?.form ?? btn?.closest("form");
    if (form && btn) {
      form.requestSubmit(btn);
    } else {
      setOpen(false);
    }
  }

  return (
    <>
      <button
        ref={submitRef}
        type="submit"
        name={name}
        value={value}
        tabIndex={-1}
        aria-hidden="true"
        className="hidden"
      />
      <Button
        type="button"
        disabled={pending || disabled}
        onClick={(e) => {
          onClick?.(e);
          if (!e.defaultPrevented) setOpen(true);
        }}
        {...props}
      >
        {pending ? <Loader2 className="animate-spin" /> : null}
        {children}
      </Button>

      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              className="fixed inset-0 z-[80] flex items-end justify-center p-0 sm:items-center sm:p-4"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="confirm-dialog-title"
              aria-describedby="confirm-dialog-desc"
            >
              {/* Frosted backdrop */}
              <div
                className="absolute inset-0 bg-navy-900/60 backdrop-blur-[6px] animate-fade-in"
                onClick={() => !pending && setOpen(false)}
              />

              {/* Modal surface */}
              <div className="relative w-full overflow-hidden rounded-t-2xl bg-white ring-1 ring-navy/10 shadow-[0_24px_64px_-12px_rgba(15,31,54,0.42)] animate-fade-up sm:max-w-[460px] sm:rounded-2xl">
                <div className="p-5 sm:p-6">
                  {/* Top icon & close row */}
                  <div className="flex items-start justify-between gap-4">
                    <div
                      className={cn(
                        "flex size-11 items-center justify-center rounded-xl border",
                        resolvedTone === "warning"
                          ? "border-orange-200 bg-orange-50/90 text-orange-700"
                          : "border-rose/20 bg-rose/[0.07] text-[#C53B3B]",
                      )}
                    >
                      {resolvedTone === "warning" ? <Undo2 className="size-5" /> : <AlertTriangle className="size-5" />}
                    </div>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => setOpen(false)}
                      className="-mr-1 -mt-1 rounded-lg p-1.5 text-muted transition hover:bg-cream hover:text-navy disabled:opacity-40"
                      aria-label="Đóng"
                    >
                      <X className="size-4" />
                    </button>
                  </div>

                  {/* Crisp heading & description */}
                  <div className="mt-4">
                    <h2
                      id="confirm-dialog-title"
                      className="font-sans text-[18px] font-semibold tracking-[-0.015em] text-navy"
                    >
                      {resolvedTitle}
                    </h2>
                    <p id="confirm-dialog-desc" className="mt-1.5 text-[14px] leading-relaxed text-muted">
                      {message}
                    </p>
                  </div>

                  {/* Highlighted target subject card */}
                  {targetLabel && (
                    <div className="mt-4 flex items-start gap-3 rounded-xl border border-line bg-cream/65 px-3.5 py-3">
                      <FileText className="mt-0.5 size-4 shrink-0 text-navy-500" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[13.5px] font-semibold leading-snug text-navy">{targetLabel}</p>
                        {targetMeta && <p className="mt-0.5 text-xs text-muted">{targetMeta}</p>}
                      </div>
                    </div>
                  )}

                  {/* Impact / consequence callout */}
                  {resolvedNote && (
                    <div
                      className={cn(
                        "mt-3.5 flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-[12.5px] leading-relaxed",
                        resolvedTone === "warning"
                          ? "border-orange-100 bg-orange-50/70 text-navy-700"
                          : "border-rose/15 bg-rose/[0.05] text-[#9E2A2A]",
                      )}
                    >
                      {resolvedTone === "warning" ? (
                        <Info className="mt-0.5 size-4 shrink-0 text-orange-700" />
                      ) : (
                        <AlertCircle className="mt-0.5 size-4 shrink-0 text-[#C53B3B]" />
                      )}
                      <span>{resolvedNote}</span>
                    </div>
                  )}
                </div>

                {/* Executive footer */}
                <div className="flex flex-col-reverse gap-2.5 border-t border-line bg-paper/90 px-5 py-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-4">
                  <span className="hidden text-[11px] text-muted/75 sm:inline">
                    Nhấn <kbd className="rounded border border-line bg-white px-1.5 py-0.5 font-mono text-[10px] text-navy">Esc</kbd> để hủy
                  </span>
                  <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row">
                    <Button
                      type="button"
                      variant="outline"
                      size="md"
                      disabled={pending}
                      onClick={() => setOpen(false)}
                      className="min-h-10 w-full px-4 sm:w-auto"
                    >
                      {cancelText}
                    </Button>
                    <Button
                      type="button"
                      size="md"
                      disabled={pending}
                      onClick={handleConfirm}
                      className={cn(
                        "min-h-10 w-full px-4 text-white shadow-sm sm:w-auto",
                        resolvedTone === "warning"
                          ? "bg-navy hover:bg-navy-700"
                          : "bg-[#C53B3B] hover:bg-[#A92E2E]",
                      )}
                    >
                      {pending ? (
                        <Loader2 className="animate-spin" />
                      ) : resolvedTone === "warning" ? (
                        <Undo2 className="text-orange" />
                      ) : (
                        <Trash2 />
                      )}
                      {pending ? "Đang xử lý..." : resolvedConfirmText}
                    </Button>
                  </div>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
