type Mail = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

const FROM = process.env.RESEND_FROM || "EGZY Support Center <support@egzy.id>";

/**
 * Mode konsol saat pengembangan (tanpa RESEND_API_KEY),
 * Resend bila kuncinya tersedia.
 */
export async function sendMail({ to, subject, text, html }: Mail): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    console.log(
      [
        "---------- EMAIL (mode konsol) ----------",
        `Kepada : ${to}`,
        `Subjek : ${subject}`,
        "",
        text,
        "------------------------------------------",
      ].join("\n"),
    );
    return;
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from: FROM, to, subject, text, ...(html ? { html } : {}) }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Resend gagal: ${response.status}${body ? ` - ${body}` : ""}`);
  }
}

export async function sendOtpMail(
  email: string,
  otp: string,
  type: string,
): Promise<void> {
  const purpose =
    type === "forget-password"
      ? "atur ulang kata sandi"
      : type === "sign-in"
        ? "masuk"
        : "verifikasi email";

  await sendMail({
    to: email,
    subject: "Kode verifikasi EGZY Support Center",
    text: `Kode verifikasi untuk ${purpose} Anda: ${otp}\n\nKode berlaku 5 menit. Abaikan email ini bila Anda tidak meminta kode.`,
  });
}
