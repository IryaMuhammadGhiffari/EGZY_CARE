"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";

type State = { ok: boolean; error?: string };

export function ReplyForm({ action }: { action: (prev: State, formData: FormData) => Promise<State> }) {
  const [state, formAction] = useActionState(action, { ok: false });
  return (
    <form action={formAction} className="mt-4 space-y-3">
      <label htmlFor="message" className="block text-sm font-medium text-foreground">Balas tiket</label>
      <textarea
        id="message"
        name="message"
        required
        minLength={1}
        maxLength={2000}
        rows={4}
        placeholder="Tulis balasan untuk tim EGZY..."
        className="w-full rounded-xl border border-input bg-background px-4 py-3 text-sm outline-none placeholder:text-muted-foreground focus:border-primary"
      />
      {state.error ? <p className="text-sm text-red-400">{state.error}</p> : null}
      {state.ok ? <p className="text-sm text-primary">Balasan terkirim.</p> : null}
      <Submit />
    </form>
  );
}

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
    >
      {pending ? "Mengirim..." : "Kirim balasan"}
    </button>
  );
}
