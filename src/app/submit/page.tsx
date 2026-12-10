import { SubmitTicketForm } from "@/components/submit/SubmitTicketForm";
import { listKioskOptions } from "@/server/kiosks";

export const dynamic = "force-dynamic";

type SearchParams = Record<string, string | string[] | undefined>;
function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function SubmitPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const kiosks = await listKioskOptions().catch(() => []);

  return (
    <div className="mx-auto max-w-4xl px-5 py-12">
      <header className="mx-auto max-w-2xl text-center">
        <p className="eyebrow">Pengajuan Tiket</p>
        <h1 className="mt-3 font-display text-2xl font-semibold sm:text-3xl">
          Laporkan kendala kiosk Anda
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Isi tiga langkah di bawah. Lengkapi data kontak agar tim EGZY bisa menindaklanjuti laporan Anda.
        </p>
      </header>

      <div className="mt-8">
        <SubmitTicketForm
          defaultName=""
          defaultEmail=""
          defaultService={first(params.service)}
          kiosks={kiosks}
        />
      </div>
    </div>
  );
}

