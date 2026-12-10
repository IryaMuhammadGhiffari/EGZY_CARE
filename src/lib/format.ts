import { formatDistance, formatDistanceStrict } from "date-fns";
import { id as localeId } from "date-fns/locale";

function toDate(value: Date | string | number): Date {
  return value instanceof Date ? value : new Date(value);
}

/** Jarak waktu relatif berbahasa Indonesia, mis. "3 jam lalu". */
export function formatRelative(
  value: Date | string | number | null | undefined,
  now: Date = new Date(),
): string {
  if (value === null || value === undefined) return "";
  const date = toDate(value);
  if (Number.isNaN(date.getTime())) return "";
  return formatDistance(date, now, {
    addSuffix: true,
    locale: localeId,
  });
}

/** Jarak waktu tanpa akhiran, mis. "2 jam 5 menit". */
export function formatDuration(
  value: Date | string | number,
  now: Date = new Date(),
): string {
  return formatDistanceStrict(toDate(value), now, {
    locale: localeId,
    roundingMethod: "round",
  });
}

/**
 * Label SLA sesuai Bagian B seksi 3.4:
 * "Tanpa SLA", "SLA selesai", "Lewat {jarak}", "Tersisa {jarak}".
 */
export function slaState(
  slaDueAt: Date | string | null | undefined,
  status?: string | null,
  now: Date = new Date(),
): string {
  if (status === "Resolved" || status === "Closed") return "SLA selesai";
  if (slaDueAt === null || slaDueAt === undefined) return "Tanpa SLA";

  const due = toDate(slaDueAt);
  if (Number.isNaN(due.getTime())) return "Tanpa SLA";

  const distance = formatDuration(due, now);
  if (due.getTime() < now.getTime()) return `Lewat ${distance}`;
  return `Tersisa ${distance}`;
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

/** Ubah HTML/teks kaya menjadi teks biasa yang aman ditampilkan. */
export function plainText(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .replace(/<\s*(br|\/p|\/div|\/li|\/h[1-6])\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&#(\d+);/g, (_, code: string) =>
      String.fromCodePoint(Number(code)),
    )
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) =>
      String.fromCodePoint(parseInt(code, 16)),
    )
    .replace(/&([a-z]+);/gi, (match, name: string) => {
      const replacement = NAMED_ENTITIES[name.toLowerCase()];
      return replacement ?? match;
    })
    .replace(/[ \t]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim();
}
