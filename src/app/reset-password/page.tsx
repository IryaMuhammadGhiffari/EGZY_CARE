import { AuthShell } from "@/components/auth/AuthShell";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string | string[] }>;
}) {
  const params = await searchParams;
  const email = Array.isArray(params.email) ? params.email[0] : params.email;

  return (
    <AuthShell
      title="Atur ulang kata sandi"
      description="Masukkan kode yang dikirim ke email Anda, lalu tentukan kata sandi baru."
    >
      <ResetPasswordForm initialEmail={email ?? ""} />
    </AuthShell>
  );
}
