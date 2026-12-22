"use client";
import { startTransition, useActionState, useEffect, useRef } from "react";
import type { ActionState } from "@/lib/types";

type Action = (state: ActionState, form: FormData) => Promise<ActionState>;

/**
 * A form bound to a server action. Submits through onSubmit rather than the
 * action prop, because React clears the fields after an action, and a person
 * whose save failed should not lose what they typed.
 */
export function ActionForm({
  action, submit, children, confirm, resetOnSuccess, buttonClass = "btn btn-main", className = "grid gap-5", label,
}: {
  action: Action;
  submit: React.ReactNode;
  children?: React.ReactNode;
  confirm?: string;
  resetOnSuccess?: boolean;
  buttonClass?: string;
  className?: string;
  label?: string;
}) {
  const [state, dispatch, pending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);
  return (
    <form
      ref={ref}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        if (confirm && !window.confirm(confirm)) return;
        const data = new FormData(e.currentTarget);
        startTransition(() => dispatch(data));
      }}
    >
      {children}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button className={buttonClass} disabled={pending} aria-busy={pending} aria-label={label} title={label}>
          {submit}
        </button>
        <p role="status" className={state?.ok ? "text-good" : "text-bad"}>{pending ? "" : state?.message}</p>
      </div>
    </form>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="grid cursor-auto content-start gap-1.5">
      <span className="font-medium">{label}</span>
      {children}
      {hint && <span className="text-[.9375rem] text-ash">{hint}</span>}
    </label>
  );
}

export function Check({ name, label, defaultChecked }: { name: string; label: string; defaultChecked?: boolean }) {
  return (
    <label className="flex min-h-10 items-center gap-2.5">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="check" />
      {label}
    </label>
  );
}
