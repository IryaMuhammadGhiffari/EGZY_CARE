import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";

export default function LoginPage() {
  return (
    <AuthShell
      title="Login Admin"
      description="Masuk untuk mengelola dashboard EGZY Care. Pengadu tidak perlu login untuk mengirim atau melacak tiket."
    >
      <LoginForm />
    </AuthShell>
  );
}
