import { AuthShell } from "@/components/auth/AuthShell";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Lupa kata sandi"
      description="Masukkan email akun Anda. Kami akan mengirim kode 6 digit untuk mengatur ulang kata sandi."
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
