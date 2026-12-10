import { AuthShell } from "@/components/auth/AuthShell";
import { RegisterForm } from "@/components/auth/RegisterForm";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string | string[]; verify?: string | string[] }>;
}) {
  const params = await searchParams;
  const email = Array.isArray(params.email) ? params.email[0] : params.email;
  const verify = (Array.isArray(params.verify) ? params.verify[0] : params.verify) === "1";

  return (
    <AuthShell
      title={verify ? "Verifikasi email" : "Daftar"}
      description={verify ? "Masukkan kode verifikasi yang dikirim ke email Anda." : "Buat akun dengan nama lengkap dan email aktif. Kami akan mengirim kode verifikasi 6 digit."}
    >
      <RegisterForm initialEmail={email} initialStep={verify ? 2 : 1} />
    </AuthShell>
  );
}
