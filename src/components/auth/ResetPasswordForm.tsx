"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";

const resetSchema = z
  .object({
    email: z.string().email("Format email tidak valid."),
    otp: z.string().length(6, "Kode harus 6 digit."),
    password: z.string().min(8, "Kata sandi minimal 8 karakter."),
    confirm: z.string(),
  })
  .refine((data) => data.password === data.confirm, {
    message: "Konfirmasi kata sandi tidak sama.",
    path: ["confirm"],
  });

export function ResetPasswordForm({ initialEmail = "" }: { initialEmail?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const parsed = resetSchema.safeParse({ email, otp, password, confirm });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Periksa data Anda.");
      return;
    }

    setPending(true);
    const { error: resetError } = await authClient.emailOtp.resetPassword({
      email: parsed.data.email,
      otp: parsed.data.otp,
      password: parsed.data.password,
    });
    setPending(false);
    if (resetError) {
      setError(resetError.message || "Kode salah atau sudah kedaluwarsa.");
      return;
    }
    router.push("/login");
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
      <div>
        <label htmlFor="otp" className="text-sm font-medium">
          Kode verifikasi
        </label>
        <Input
          id="otp"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          required
          value={otp}
          onChange={(event) =>
            setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))
          }
          className="mt-1.5 font-mono tracking-[0.4em]"
        />
      </div>
      <div>
        <label htmlFor="password" className="text-sm font-medium">
          Kata sandi baru
        </label>
        <Input
          id="password"
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="mt-1.5"
        />
      </div>
      <div>
        <label htmlFor="confirm" className="text-sm font-medium">
          Konfirmasi kata sandi baru
        </label>
        <Input
          id="confirm"
          type="password"
          autoComplete="new-password"
          required
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          className="mt-1.5"
        />
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <Button type="submit" disabled={pending} className="w-full rounded-full">
        {pending ? "Menyimpan…" : "Simpan kata sandi"}
      </Button>
      <p className="text-sm text-muted-foreground">
        <Link href="/login" className="hover:text-foreground">
          Kembali ke masuk
        </Link>
      </p>
    </form>
  );
}
