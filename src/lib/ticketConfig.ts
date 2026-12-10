// Data referensi — disalin dari docs/EGZY.md Bagian B seksi 3.

export const SERVICE_CATEGORIES = [
  {
    label: "Kiosk Hardware",
    short: "Perangkat keras",
    description:
      "Layar sentuh, printer, scanner, cash acceptor, chassis.",
    icon: "Monitor",
    color: "#38BDF8",
  },
  {
    label: "Kiosk Software / Aplikasi",
    short: "Aplikasi",
    description:
      "Aplikasi SIPD, error antarmuka, freeze sistem operasi.",
    icon: "Cpu",
    color: "#818CF8",
  },
  {
    label: "Integrasi & Payment Gateway",
    short: "Pembayaran",
    description: "SAMSAT, QRIS, EDC, Kartu SAM, API transaksi.",
    icon: "CreditCard",
    color: "#34D399",
  },
  {
    label: "Jaringan & Konektivitas",
    short: "Jaringan",
    description: "Offline, modem / SIM card, LAN, timeout jaringan.",
    icon: "Wifi",
    color: "#FBBF24",
  },
  {
    label: "Permintaan Layanan / Bimtek",
    short: "Layanan",
    description: "Bimbingan teknis, katalog layanan, pemeliharaan rutin.",
    icon: "GraduationCap",
    color: "#A78BFA",
  },
] as const;

export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number]["label"];

export const SUB_CATEGORIES: Record<ServiceCategory, readonly string[]> = {
  "Kiosk Hardware": [
    "Printer Macet / Kertas Habis",
    "Layar Sentuh Tidak Responsif",
    "Gagal Daya / UPS",
    "Cash Acceptor Bermasalah",
    "Scanner Tidak Terdeteksi",
    "Chassis / Komponen Fisik Rusak",
    "Kipas / Overheat Perangkat",
  ],
  "Kiosk Software / Aplikasi": [
    "Aplikasi SIPD Error / Tidak Terbuka",
    "Aplikasi Freeze / Not Responding",
    "Error Antarmuka / Tampilan Rusak",
    "Pembaruan Sistem Gagal",
    "Lisensi / Aktivasi Aplikasi",
    "Data Tidak Tersimpan",
  ],
  "Integrasi & Payment Gateway": [
    "QRIS Gagal / Timeout",
    "Error API Payment Gateway",
    "EDC Tidak Terhubung",
    "Kartu SAM Tidak Terbaca",
    "Integrasi SAMSAT Gagal Sinkron",
    "Transaksi Terpotong Tanpa Bukti",
  ],
  "Jaringan & Konektivitas": [
    "Kiosk Offline / Tanpa Internet",
    "Modem / SIM Card Bermasalah",
    "Koneksi LAN Terputus",
    "Timeout Saat Transaksi",
    "IP / Konfigurasi Jaringan Salah",
    "Sinyal Lemah di Lokasi",
  ],
  "Permintaan Layanan / Bimtek": [
    "Bimbingan Teknis Operator",
    "Modifikasi Katalog Layanan",
    "Pemeliharaan Rutin / Preventif",
    "Instalasi Kiosk Baru",
    "Relokasi Perangkat",
    "Permintaan Laporan / Data",
  ],
};

export const PRIORITIES = [
  {
    value: "Low",
    slaMinutes: 1440,
    slaLabel: "24 jam",
    hint: "Tidak menghambat layanan",
    color: "#94A3B8",
  },
  {
    value: "Medium",
    slaMinutes: 60,
    slaLabel: "30–60 menit",
    hint: "Mengganggu sebagian layanan",
    color: "#2EF08A",
  },
  {
    value: "High",
    slaMinutes: 30,
    slaLabel: "15–30 menit",
    hint: "Layanan terhenti sebagian",
    color: "#FBBF24",
  },
  {
    value: "Critical",
    slaMinutes: 10,
    slaLabel: "5–10 menit",
    hint: "Kiosk tidak dapat digunakan",
    color: "#F87171",
  },
] as const;

export type Priority = (typeof PRIORITIES)[number]["value"];

export const DEFAULT_PRIORITY: Priority = "Medium";

export const TICKET_STATUSES = [
  { value: "Open", meaning: "Baru masuk", color: "#38BDF8", icon: "CircleDot" },
  {
    value: "In Progress",
    meaning: "Dikerjakan",
    color: "#FBBF24",
    icon: "Loader2",
  },
  {
    value: "Pending Vendor",
    meaning: "Menunggu pihak ketiga",
    color: "#A78BFA",
    icon: "Hourglass",
  },
  {
    value: "Resolved",
    meaning: "Menunggu konfirmasi",
    color: "#2EF08A",
    icon: "CircleCheck",
  },
  { value: "Closed", meaning: "", color: "#94A3B8", icon: "Archive" },
] as const;

export type TicketStatus = (typeof TICKET_STATUSES)[number]["value"];

export const OPEN_STATUSES: readonly TicketStatus[] = [
  "Open",
  "In Progress",
  "Pending Vendor",
];

export function findService(label: string | null | undefined) {
  return SERVICE_CATEGORIES.find((service) => service.label === label);
}

export function findPriority(value: string | null | undefined) {
  return PRIORITIES.find((priority) => priority.value === value);
}

export function findStatus(value: string | null | undefined) {
  return TICKET_STATUSES.find((status) => status.value === value);
}
