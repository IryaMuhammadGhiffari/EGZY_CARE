"use client";

import { useState } from "react";
import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";

export function LoginForm({ next, emailHint }: { next?: string; emailHint?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState(emailHint ?? "");

  useEffect(() => {
    if (emailHint) setEmail(emailHint);
  }, [emailHint]);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setPending(true);
    const { error: signInError } = await authClient.signIn.email({
      email,
      password,
    });
    setPending(false);

    if (signInError) {
      const msg = signInError.message || "";
      if (signInError.status === 403 && /verif/i.test(msg)) {
        setError("Email belum diverifikasi. Cek email Anda untuk kode OTP, atau hubungi admin.");
        return;
      }
      setError(msg || "Email atau kata sandi salah.");
      return;
    }
    router.push(next && next.startsWith("/") ? next : "/");
    router.refresh();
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
        <label htmlFor="password" className="text-sm font-medium">
          Kata sandi
        </label>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="mt-1.5"
        />
      </div>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <Button type="submit" disabled={pending} className="w-full rounded-full">
        {pending ? "Memeriksa..." : "Masuk"}
      </Button>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <Link href="/register" className="hover:text-foreground">
          Belum punya akun? Daftar
        </Link>
        <Link href="/forgot-password" className="hover:text-foreground">
          Lupa kata sandi?
        </Link>
      </div>
    </form>
  );
}




