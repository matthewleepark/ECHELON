"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { ActionResult } from "@/app/actions/types";

type Action = (prev: ActionResult, form: FormData) => Promise<ActionResult>;

function Submit({ label, className }: { label: string; className: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending}>
      {pending ? "…" : label}
    </button>
  );
}

// A form bound to a server action, with a pending state and the action's message underneath.
export function ActionForm({
  action,
  label,
  buttonClass = "btn-gold",
  children,
  hidden,
  className = "",
  messageClass = "",
}: {
  action: Action;
  label: string;
  buttonClass?: string;
  children?: React.ReactNode;
  hidden?: Record<string, string | number>;
  className?: string;
  messageClass?: string;
}) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className={className}>
      {hidden &&
        Object.entries(hidden).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      {children}
      <Submit label={label} className={buttonClass} />
      {state?.error && (
        <p role="alert" className={`mt-2 text-sm text-danger ${messageClass}`}>
          {state.error}
        </p>
      )}
      {state?.ok && (
        <p role="status" className={`mt-2 text-sm text-ok ${messageClass}`}>
          {state.ok}
        </p>
      )}
    </form>
  );
}
