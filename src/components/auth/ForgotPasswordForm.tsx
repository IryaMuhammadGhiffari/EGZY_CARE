"use client";

import { useState } from "react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setPending(true);
    const { error: requestError } =
      await authClient.emailOtp.requestPasswordReset({ email });
    setPending(false);
    if (requestError) {
      setError("Gagal mengirim kode. Coba lagi.");
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Kode 6 digit sudah dikirim ke <strong>{email}</strong> bila email
          terdaftar. Kode berlaku 5 menit.
        </p>
        <Button asChild className="w-full rounded-full">
          <Link href={`/reset-password?email=${encodeURIComponent(email)}`}>
            Atur ulang kata sandi
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label htmlFor="email" className="text-sm font-medium">
          Email
        </label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="mt-1.5"
        />
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <Button type="submit" disabled={pending} className="w-full rounded-full">
        {pending ? "Mengirim…" : "Kirim kode"}
      </Button>
      <p className="text-sm text-muted-foreground">
        Ingat kata sandi?{" "}
        <Link href="/login" className="text-foreground hover:text-primary">
          Masuk
        </Link>
      </p>
    </form>
  );
}
