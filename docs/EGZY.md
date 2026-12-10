# EGZY Care: paket lengkap untuk opencode (satu file)

Simpan file ini sebagai `docs/EGZY.md` di folder proyek yang KOSONG, lalu jalankan
`opencode` dari folder itu.

- **Bagian A**: aturan umum dan 7 prompt bertahap (tempel satu per satu).
- **Bagian B**: spesifikasi produk (teks, form, dashboard, tampilan, email).
- **Bagian C**: skema SQL untuk Neon.

Tidak ada file lain yang dibutuhkan.

---

# BAGIAN A: PROMPT DAN ATURAN

## Stack

| Bagian | Pilihan | Alasan |
|---|---|---|
| Kerangka | Next.js (App Router) + TypeScript | Satu proyek untuk halaman dan API. Cocok dengan Vercel. |
| Tampilan | Tailwind CSS + shadcn/ui + lucide-react | Sama dengan web lama. |
| Database | Neon Postgres + `@neondatabase/serverless` | Database Anda. |
| ORM | Drizzle (skema diambil dari database dengan `drizzle-kit pull`) | Tipe data terjamin tanpa menulis skema dua kali. |
| Akun | Better Auth (email + kata sandi, verifikasi kode OTP lewat email) | Membuat tabel akun dan sesi sendiri. |
| Validasi | Zod | Semua input server divalidasi. |
| File lampiran | Penyimpanan objek S3-compatible (Cloudflare R2), tautan sementara | Neon tidak menyimpan file. Mode `local` untuk pengembangan. |
| Email | Resend | Konsol saja saat pengembangan. |
| Peta | react-leaflet + OpenStreetMap | Gratis. |
| Grafik | Recharts | |
| Tes | Vitest | |

Neon tidak punya RLS berbasis login, jadi hak akses dijaga di kode server. Tes otorisasi di tiap tahap wajib ada.

## Struktur database (ringkas; lengkapnya di Bagian C)

| Tabel | Isi | Catatan |
|---|---|---|
| `tickets` | Tiket: pengadu, lokasi, jenis layanan, kendala, prioritas, status, SLA, GPS (`lat`, `lng`, `akurasi_m`) | Database mengisi `ticket_code`, `subject`, `sla_due_at`, `resolved_at`, `closed_at` lewat trigger. |
| `ticket_comments` | Percakapan tiket | `user_role`: requester, agent, admin, system. `is_internal_note` disembunyikan dari pengadu. |
| `ticket_attachments` | Metadata lampiran | `file_key` menunjuk file di penyimpanan objek. Maksimal 6 per tiket. |
| `kiosk_assets` | Inventaris kiosk | Dipakai datalist lokasi di form. |
| `kb_articles` | Panduan | Hanya `is_published` yang tampil ke pengadu. |
| `ticket_counters` | Penghitung kode tiket per tahun | Dipakai fungsi `next_ticket_code()`. |
| `user`, `session`, `account`, `verification` | Akun | Dibuat Better Auth, bukan file SQL. |

Kolom pemilik (`created_by`, `assigned_agent_id`, `user_id`) bertipe teks berisi id pengguna Better Auth, tanpa foreign key.

---

## Aturan umum (tempel di awal tiap prompt, atau simpan di AGENTS.md)

```
KONTEKS: Folder ini adalah proyek BARU dan mandiri bernama "EGZY Care". Abaikan
konteks proyek lain (Laravel EGZY, Base44, Supabase). Jangan membaca file di luar
folder ini. Jangan menunggu dokumen dari pihak lain. Bangun sendiri dari awal.

Sumber kebenaran: docs/EGZY.md (Bagian B = spesifikasi, Bagian C = skema SQL). Cari
bagian lewat judulnya, jangan baca file utuh. Baca hanya bagian yang disebut di prompt. Jangan mengarang teks, label, urutan, atau warna; salin dari
Bagian B. Jika Bagian B diam, tanya saya.

Koneksi Neon sudah tersedia: periksa DATABASE_URL di .env.local atau konfigurasi
MCP Neon di opencode. Jangan minta string koneksi sebelum memeriksa itu. Jangan
pernah mencetak atau mengirim nilai rahasia. Kerjakan di branch Neon "dev".

Hak akses dijaga di kode server (requireUser, requireAdmin), karena Neon tidak
punya RLS berbasis login. Tidak ada rahasia di kode klien.

Commit kecil per bagian. Jalankan tes dan build. Laporkan hasilnya, lalu berhenti.
```

---

## Tahap 1: fondasi

```
Tahap 1: fondasi proyek. Sumber: docs/EGZY.md, Bagian B seksi 2, 3, 8, dan Bagian C.

1. Scaffold Next.js (App Router, TypeScript, Tailwind) di folder ini. Pasang
   shadcn/ui, lucide-react, date-fns (locale id), recharts, zod, vitest,
   @neondatabase/serverless, drizzle-orm, drizzle-kit.
2. Tema: token warna dan font dari Bagian B seksi 8 (selalu gelap). Font Space
   Grotesk, Inter, JetBrains Mono. Meta, lang="id", theme-color.
3. Database: periksa koneksi Neon. Salin blok SQL dari Bagian C ke db/schema.sql, lalu jalankan pada
   branch "dev" (psql atau skrip Node). Lalu `drizzle-kit pull` untuk menghasilkan skema TypeScript.
   Buat src/server/db.ts: Pool dari @neondatabase/serverless (dipakai untuk
   transaksi) dan helper query.
4. src/lib/ticketConfig.ts: salin PERSIS dari Bagian B seksi 3 (5 jenis layanan,
   kendala, prioritas + SLA, status + warna + ikon).
5. src/lib/format.ts: formatRelative, slaState ("Tanpa SLA", "SLA selesai",
   "Lewat {jarak}", "Tersisa {jarak}"), plainText.
6. Komponen PortalLayout: header dan footer sesuai Bagian B seksi 4 (tombol
   Dashboard hanya muncul untuk admin; sementara tampilkan semua, karena akun
   belum ada).
7. Tes: ticketConfig (jumlah kendala per layanan 7, 6, 6, 6, 6), format.ts,
   dan tes yang memastikan trigger database mengisi ticket_code, subject, dan
   sla_due_at saat insert tiket uji (hapus baris uji setelahnya).
```

## Tahap 2: akun

```
Tahap 2: akun. Sumber: docs/EGZY.md, Bagian B seksi 1, 2 (rute akun), 4 (Akun).

1. Better Auth dengan adapter Drizzle. Email + kata sandi. Verifikasi email lewat
   kode OTP 6 digit. Lupa dan atur ulang kata sandi. Tambahkan field `role`
   ('user' | 'admin', default 'user') pada pengguna. Ikuti dokumentasi resmi
   Better Auth untuk nama plugin dan CLI. Jalankan migrasi tabelnya di branch "dev".
2. Pengiriman email lewat src/server/mailer.ts: mode konsol (cetak ke terminal)
   untuk pengembangan, Resend bila RESEND_API_KEY ada.
3. Halaman /login, /register (nama lengkap, email, kata sandi, konfirmasi, lalu
   kode OTP dengan "Kirim ulang kode"), /forgot-password, /reset-password.
   Teks Indonesia singkat. Tema sama dengan portal.
4. src/server/auth.ts: requireUser() dan requireAdmin() (melempar galat 401/403).
   middleware.ts: arahkan pengunjung tanpa sesi ke /login; /dashboard hanya admin.
5. Skrip `npm run make-admin -- email@contoh.id` yang mengubah role menjadi admin.
6. Tes: requireUser dan requireAdmin menolak pengguna yang tidak berhak.
```

## Tahap 3: Beranda dan Panduan

```
Tahap 3: Beranda dan Panduan. Sumber: docs/EGZY.md, Bagian B seksi 4 (Beranda, Panduan,
Footer), 8.

1. / : seluruh isi Beranda sesuai Bagian B seksi 4. Ambil 12 artikel
   (is_published) lewat fungsi server. Pencarian hero memfilter di sisi klien.
   Kartu layanan membuka /submit?service=<label>.
2. /knowledge: pencarian, filter kategori, daftar kiri, panel baca kanan. Maksimal
   100 artikel urut judul. Teks loading, kosong, dan panel kosong persis Bagian B.
3. Responsif sampai 360px. Tes untuk pencarian dan filter.
```

## Tahap 4: buat tiket

```
Tahap 4: form Buat Tiket. Sumber: docs/EGZY.md, Bagian B seksi 5 (seluruhnya), 3.

1. /submit dengan stepper 3 langkah, validasi, dan semua teks persis Bagian B seksi 5.
   Prefill nama dan email dari akun. Kartu layanan dari ?service= terpilih otomatis.
2. Lampiran: src/server/storage.ts dengan antarmuka (createUploadUrl,
   createDownloadUrl, delete) dan dua driver: `local` (folder ./.uploads, hanya
   pengembangan) dan `r2` (S3 API, tautan bertanda tangan 1 jam). Pilih lewat
   STORAGE_DRIVER. Kunci objek: <userId>/<ticketId>/<timestamp>-<nama-aman>.
   Aturan: maks 6 berkas, 10 MB, tipe JPG, PNG, PDF, atau LOG/TXT. Validasi
   ulang di server.
3. Server action createTicket (requireUser, validasi Zod): TIDAK menerima ticket_code,
   status, sla_due_at, assigned_*. Simpan tiket dan baris lampiran dalam satu
   transaksi. Kembalikan id, ticket_code, subject, priority, sla_due_at.
4. Tombol "Gunakan lokasi saya" (GPS): hanya saat ditekan, lat dan lng 5 desimal,
   akurasi_m, boleh dilewati.
5. Layar sukses sesuai Bagian B. Tes: validasi tiap langkah, validasi lampiran,
   pembuatan kunci objek, dan createTicket menolak field terlarang.
```

## Tahap 5: cek status dan detail

```
Tahap 5: Cek Status dan Detail Tiket pengadu. Sumber: docs/EGZY.md, Bagian B seksi 4
(Cek status, Detail, Komunikasi dan lampiran), 6.

1. /track sesuai Bagian B seksi 6. Fungsi server listMyTickets(term): requireUser,
   SELALU membatasi created_by = pengguna, kecuali admin.
2. /tickets/[id]: getTicket(id) menolak tiket milik orang lain (404). Komentar
   yang dikirim ke pengadu tidak pernah memuat is_internal_note = true. Lampiran
   lewat tautan bertanda tangan. Deskripsi tampil sebagai teks biasa.
3. Balasan pengadu: addComment menyimpan user_role = 'requester',
   is_internal_note = false, dan menolak jika tiket bukan milik pengguna.
4. Tes otorisasi: pengguna A tidak bisa membaca tiket, komentar, atau lampiran
   pengguna B; catatan internal tidak pernah terkirim ke pengadu.
```

## Tahap 6: dashboard admin

```
Tahap 6: dashboard admin. Sumber: docs/EGZY.md, Bagian B seksi 7, 3, 8.

1. /dashboard (hanya admin): semua blok sesuai Bagian B seksi 7: kartu, filter,
   angka analisis, tiga grafik, peta sebaran, tabel tiket, panel detail.
   Fungsi analitik (ringkasan, perJenis, topKendala, trenBulanan, titikLokasi)
   ditulis sebagai fungsi murni di src/lib/analytics.ts dan diuji.
2. Peta: dynamic import tanpa SSR, ubin OpenStreetMap dengan atribusi, tampilan
   gelap lewat CSS filter, lingkaran sesuai Bagian B.
3. Server action updateTicket: requireAdmin, satu transaksi dengan FOR UPDATE,
   logika persis Bagian B seksi 7 ("Logika simpan perubahan tiket"). Tombol
   "Selesaikan" memanggil fungsi yang sama dengan status 'Resolved'.
4. Daftar agen = pengguna ber-role admin.
5. Ekspor CSV (bulan terpilih) dan Cetak (CSS print).
6. /dashboard/aset: CRUD kiosk_assets, termasuk Tanggal Servis Terakhir.
7. Tes: analitik (bulan kosong, tiket belum selesai tidak masuk rata-rata, titik
   berdekatan satu kelompok), updateTicket menolak non-admin dan menulis komentar
   sistem yang benar.
```

## Tahap 7: email dan deploy

```
Tahap 7: email dan deploy. Sumber: docs/EGZY.md, Bagian B seksi 9.

1. Template email A (tiket diterima) dan B (pembaruan) persis Bagian B seksi 9,
   lewat src/server/mailer.ts. Kirim A setelah createTicket dan B setelah
   updateTicket. Gagal kirim tidak boleh membatalkan aksi utama.
2. docs/DEPLOY.md: langkah deploy ke Vercel. Daftar variabel lingkungan
   (DATABASE_URL, BETTER_AUTH_SECRET, BETTER_AUTH_URL, RESEND_API_KEY,
   STORAGE_DRIVER, R2_*), cara membuat branch Neon produksi, cara menjalankan
   db/schema.sql dan migrasi Better Auth di produksi, dan cara membuat admin pertama.
3. docs/CUTOVER.md: daftar periksa UAT (daftar akun, OTP, buat tiket dengan
   lampiran dan GPS, cek status, balasan, admin ubah status dan agen, aset kiosk,
   peta, ekspor CSV, email).
4. Pindai kode: pastikan tidak ada rahasia di sisi klien dan tidak ada query yang
   melewati requireUser atau requireAdmin.
```

---

# BAGIAN B: SPESIFIKASI PRODUK

## 0. Ringkasan

Portal dukungan teknis untuk kiosk layanan publik.

- **Pengadu (role `user`)** mendaftar sendiri, mengajukan tiket lewat form 3 langkah, dan memantau statusnya.
- **Agen support (role `admin`)** mengelola semua tiket di dashboard.
- Bahasa antarmuka: Indonesia. Tema: gelap saja.
- Tujuan tim: menyelesaikan masalah dan menganalisis (misalnya jumlah kerusakan per bulan, lokasi paling bermasalah).

## 1. Peran dan aturan akses

| Aksi | user | admin |
|---|---|---|
| Daftar dan masuk | ya | ya |
| Membuat tiket | ya | ya |
| Melihat tiket | hanya miliknya | semua |
| Membalas komentar | hanya tiket miliknya, bukan catatan internal | semua, termasuk catatan internal |
| Mengubah status, prioritas, agen | tidak | ya |
| Melihat catatan internal | tidak | ya |
| Mengelola aset kiosk | tidak (hanya membaca daftar untuk datalist) | ya |
| Membuka /dashboard | tidak | ya |

Aturan ini dijaga di KODE SERVER. Neon tidak punya RLS berbasis login. Setiap fungsi server memanggil `requireUser()` atau `requireAdmin()` dan memfilter data berdasarkan id pengguna.

## 2. Rute

| Rute | Halaman | Akses |
|---|---|---|
| /login | Masuk | publik |
| /register | Daftar + verifikasi kode OTP | publik |
| /forgot-password | Minta tautan reset | publik |
| /reset-password | Kata sandi baru (?token=) | publik |
| / | Beranda | login |
| /submit | Form pengajuan tiket 3 langkah | login |
| /track | Cek status | login |
| /tickets/[id] | Detail tiket pengadu | login, pemilik |
| /knowledge | Basis pengetahuan | login |
| /dashboard | Dashboard admin satu halaman | admin |
| /dashboard/aset | Inventaris aset kiosk | admin |
| (lainnya) | 404 | publik |

Halaman portal memakai PortalLayout (header + footer). Halaman dashboard memakai DashboardLayout.

## 3. Data referensi (salin PERSIS ke `src/lib/ticketConfig.ts`)

### 3.1 Jenis layanan

Nilai yang disimpan di database = kolom "Label".

| Label | Short | Deskripsi | Ikon (lucide) |
|---|---|---|---|
| Kiosk Hardware | Perangkat keras | Layar sentuh, printer, scanner, cash acceptor, chassis. | Monitor |
| Kiosk Software / Aplikasi | Aplikasi | Aplikasi SIPD, error antarmuka, freeze sistem operasi. | Cpu |
| Integrasi & Payment Gateway | Pembayaran | SAMSAT, QRIS, EDC, Kartu SAM, API transaksi. | CreditCard |
| Jaringan & Konektivitas | Jaringan | Offline, modem / SIM card, LAN, timeout jaringan. | Wifi |
| Permintaan Layanan / Bimtek | Layanan | Bimbingan teknis, katalog layanan, pemeliharaan rutin. | GraduationCap |

Warna ikon per jenis: Perangkat keras #38BDF8, Aplikasi #818CF8, Pembayaran #34D399, Jaringan #FBBF24, Layanan #A78BFA.

### 3.2 Kendala spesifik per jenis

**Kiosk Hardware:** Printer Macet / Kertas Habis; Layar Sentuh Tidak Responsif; Gagal Daya / UPS; Cash Acceptor Bermasalah; Scanner Tidak Terdeteksi; Chassis / Komponen Fisik Rusak; Kipas / Overheat Perangkat

**Kiosk Software / Aplikasi:** Aplikasi SIPD Error / Tidak Terbuka; Aplikasi Freeze / Not Responding; Error Antarmuka / Tampilan Rusak; Pembaruan Sistem Gagal; Lisensi / Aktivasi Aplikasi; Data Tidak Tersimpan

**Integrasi & Payment Gateway:** QRIS Gagal / Timeout; Error API Payment Gateway; EDC Tidak Terhubung; Kartu SAM Tidak Terbaca; Integrasi SAMSAT Gagal Sinkron; Transaksi Terpotong Tanpa Bukti

**Jaringan & Konektivitas:** Kiosk Offline / Tanpa Internet; Modem / SIM Card Bermasalah; Koneksi LAN Terputus; Timeout Saat Transaksi; IP / Konfigurasi Jaringan Salah; Sinyal Lemah di Lokasi

**Permintaan Layanan / Bimtek:** Bimbingan Teknis Operator; Modifikasi Katalog Layanan; Pemeliharaan Rutin / Preventif; Instalasi Kiosk Baru; Relokasi Perangkat; Permintaan Laporan / Data

### 3.3 Tingkat gangguan (prioritas) dan SLA

| Nilai | SLA (menit) | slaLabel | Hint |
|---|---|---|---|
| Low | 1440 | 24 jam | Tidak menghambat layanan |
| Medium | 60 | 30–60 menit | Mengganggu sebagian layanan |
| High | 30 | 15–30 menit | Layanan terhenti sebagian |
| Critical | 10 | 5–10 menit | Kiosk tidak dapat digunakan |

Default: Medium. Database mengisi `sla_due_at` = waktu dibuat + SLA menit.

Warna prioritas: Low #94A3B8, Medium #2EF08A, High #FBBF24, Critical #F87171.

### 3.4 Status tiket

Urutan: `Open` → `In Progress` → `Pending Vendor` → `Resolved` → `Closed`. OPEN_STATUSES = Open, In Progress, Pending Vendor.

| Status | Arti di UI |
|---|---|
| Open | Baru masuk |
| In Progress | Dikerjakan |
| Pending Vendor | Menunggu pihak ketiga |
| Resolved | Menunggu konfirmasi |
| Closed | (tanpa keterangan) |

Warna status: Open #38BDF8, In Progress #FBBF24, Pending Vendor #A78BFA, Resolved #2EF08A, Closed #94A3B8.

Label SLA (fungsi `slaState`): "Tanpa SLA", "SLA selesai", "Lewat {jarak waktu}", "Tersisa {jarak waktu}".

## 4. Teks halaman (salin persis)

### Header portal
Logo kotak huruf "E", teks **EGZY**, di bawahnya "● SUPPORT CENTER". Menu: Beranda (/), Panduan (/knowledge), Cek Status (/track). Tombol: Dashboard (hanya admin), "+ Buat Tiket" (hijau, pil), Keluar. Menu mobile berlabel "Menu".

### Footer
- Deskripsi: "Pusat dukungan teknis kiosk layanan publik: perangkat keras, perangkat lunak, integrasi pembayaran, dan jaringan."
- Kolom Navigasi: Beranda, Basis Pengetahuan, Cek Status Tiket, Pengajuan Tiket.
- Kolom Layanan: Kiosk Hardware, Kiosk Software / Aplikasi, Integrasi & Payment Gateway, Jaringan & Konektivitas.
- Kolom Kontak Support: support@egzy.id, 021 5000 1234, Jakarta, Indonesia.
- Hak cipta: "© {tahun} EGZY Ticketing Management System. Seluruh hak dilindungi."

### Beranda (/)
- Badge hero: "System online · EGZY Support"
- H1: "Hi, ada yang bisa kami bantu?"
- Subjudul: "Cari panduan pemecahan masalah kiosk, atau ajukan tiket dukungan. Tim teknis EGZY menangani kendala perangkat keras, aplikasi, integrasi pembayaran, dan jaringan."
- Pencarian: placeholder "Cari kendala, contoh: printer macet, QRIS gagal…". Label "Populer:" dengan istilah Printer macet, QRIS gagal, Kiosk offline, Layar tidak responsif. Tautan bawah hasil: "Lihat semua hasil di basis pengetahuan". Pencarian memfilter 12 artikel di sisi klien.
- Blok kepercayaan: "Respons cepat / 5 mnt – 24 jam"; "Tim teknis EGZY / Senin–Sabtu"; "Verifikasi aman / Berbasis izin".
- Seksi layanan: eyebrow "Jenis Layanan"; judul "Pilih kategori kendala Anda"; deskripsi "Setiap kategori memiliki alur pertanyaan spesifik agar tim teknis langsung memahami akar masalah."; kartu berlabel "Ajukan tiket" (klik membuka /submit dengan layanan terpilih).
- Band pelacakan: eyebrow "Pelacakan Tiket"; judul "Sudah punya tiket? Pantau progresnya."; deskripsi "Masukkan ID tiket (contoh: EGZ-2026-0001) atau email pengadu untuk melihat status penanganan terbaru."; placeholder "ID tiket atau email"; tombol "Lacak" (menuju /track?code=).
- Pratinjau pengetahuan: eyebrow "Basis Pengetahuan"; judul "Selesaikan sendiri lebih cepat"; deskripsi "Sebagian besar kendala kiosk dapat diselesaikan dalam hitungan menit dengan panduan yang tepat. Telusuri panduan sebelum mengajukan tiket."; tombol "Jelajahi semua panduan".

### Panduan (/knowledge)
- Eyebrow "Basis Pengetahuan"; judul "Panduan pemecahan masalah kiosk"; deskripsi "Telusuri panduan singkat yang disusun tim teknis EGZY sebelum mengajukan tiket dukungan."
- Placeholder pencarian: "Cari panduan, contoh: printer, QRIS, offline…". Filter kategori: "Semua kategori" + kategori unik.
- Loading: "Memuat panduan…". Kosong: "Tidak ada panduan yang cocok. Coba kata kunci lain atau ajukan tiket dukungan." Panel kosong: "Pilih panduan untuk membaca detailnya."
- Tata letak: daftar di kiri, panel baca di kanan. Maksimal 100 artikel, urut judul. Hanya `is_published = true`.

### Cek status (/track)
- Eyebrow "Pelacakan"; judul "Cek status tiket"; deskripsi "Masukkan kode tiket (contoh: EGZ-2026-0001) atau email yang Anda gunakan saat mengajukan laporan."
- Placeholder "Kode tiket atau email"; tombol "Cari tiket"; loading "Memuat tiket…".
- Kosong, hasil pencarian: judul "Tiket tidak ditemukan"; teks "Periksa kembali kode tiket atau email Anda. Pastikan Anda masuk dengan akun yang sama saat mengajukan tiket."
- Kosong, tanpa tiket: judul "Belum ada tiket"; teks "Anda belum pernah mengajukan tiket. Mulai dengan membuat laporan kendala baru."; tombol "Buat tiket baru".
- Footer daftar: "Menampilkan tiket yang dapat Anda akses. Total alur status: Open → In Progress → Pending Vendor → Resolved → Closed."

### Detail tiket pengadu (/tickets/[id])
- Loading "Memuat detail tiket…". Tidak ditemukan: judul "Tiket tidak ditemukan", teks "Tiket ini tidak tersedia untuk akun Anda atau sudah dihapus.", tombol "Kembali ke pelacakan".
- Tautan "Semua tiket". Label: Pengadu, Lokasi, Target respons, Kategori. Panel: "Deskripsi kendala", "Lampiran", "Agen penanggung jawab" (kosong: "Belum ditugaskan"), "Riwayat & komunikasi". Teks "Dibuat {tanggal}". Tautan "Tautan pendukung".

### Komunikasi dan lampiran
- Kosong: "Belum ada percakapan pada tiket ini."
- Placeholder pengadu: "Tulis balasan…". Placeholder admin untuk catatan internal: "Tulis catatan internal (tidak terlihat oleh pengadu)…".
- Checkbox admin: "Jadikan catatan internal". Teks pengadu: "Balasan terlihat oleh tim support EGZY." Tombol "Kirim". Badge "Catatan internal". Role sistem tampil sebagai "Sistem".
- Lampiran: "Menyiapkan lampiran…", tombol "Buka", nama cadangan "Lampiran / berkas".

### Akun (teks bebas, bahasa Indonesia singkat)
Login, Daftar (nama lengkap, email, kata sandi, konfirmasi, lalu kode OTP 6 digit dengan "Kirim ulang kode"), Lupa kata sandi, Atur ulang kata sandi.

## 5. Form Buat Tiket (/submit)

Teks atas: eyebrow "Pengajuan Tiket"; judul "Laporkan kendala kiosk Anda"; deskripsi "Isi tiga langkah di bawah. Nama dan email sudah terisi dari akun Anda, jadi Anda hanya perlu menambahkan detail kendala."

Stepper: **1** "Jenis kendala" / "Pilih layanan"; **2** "Detail masalah" / "Lokasi & foto"; **3** "Kontak & kirim" / "Periksa laporan". Dengan progress bar. Tombol: "Kembali" (nonaktif di langkah 1), "Lanjut", "Kirim laporan" / "Mengirim tiket…".

### Langkah 1: Jenis kendala
- `service_category`: 5 kartu tombol (grid 2 kolom di ponsel, 5 di desktop) dengan ikon dan label short. Wajib. Galat: "Pilih jenis layanan." Memilih layanan mengosongkan `sub_category`. Teks bantu: "Pilih kategori yang paling dekat dengan masalah yang Anda temui." Deskripsi layanan aktif: "{label} — {description}".
- `sub_category`: chip pil dari daftar kendala layanan terpilih. Wajib. Galat: "Pilih kendala spesifik." Sebelum layanan dipilih: "Pilih jenis layanan di atas untuk melihat daftar kendala." Teks bantu: "Pilih satu kendala yang paling sesuai. Kalau tidak ada yang persis sama, pilih yang paling dekat — detailnya bisa Anda tulis di langkah berikutnya."
- `priority`: 4 kartu dengan hint dan "Respons {slaLabel}". Default Medium. Judul seksi "Seberapa besar gangguannya?"; hint "Ini menentukan target respons tim support. Bila ragu, biarkan Medium."

### Langkah 2: Detail masalah
- `description`: textarea 5 baris, maksimal 1200 karakter, minimal 10 karakter. Galat: "Tuliskan kendala minimal 10 karakter." Hint: "Tulis apa yang terlihat: pesan error, kapan mulai terjadi, dan apa yang sudah dicoba. Dua sampai tiga kalimat sudah cukup." Placeholder: "Contoh: printer tidak mengeluarkan struk setelah pembayaran QRIS, layar menampilkan pesan error."
- `location`: input + datalist dari `kiosk_assets.location_name` (maks 200, urut nama). Wajib. Galat: "Lokasi kiosk wajib diisi." Hint: "Ketik nama instansi, lalu pilih dari daftar yang muncul." Placeholder: "Contoh: Bapenda Sumatera Barat". Memilih dari daftar mengisi `kiosk_id` dengan `kiosk_code`.
- `kiosk_id`: input, opsional. Hint: "Terisi otomatis bila lokasi dipilih dari daftar. Boleh dikosongkan." Placeholder: "EGZ-KSK-0101".
- Lampiran: tombol "Tambahkan foto". Judul "Foto atau bukti pendukung (opsional)". Bantuan: "Foto layar error atau struk sangat membantu mempercepat perbaikan. Maksimal 10MB per berkas, format JPG, PNG, PDF, atau LOG." Aturan: maksimal 6 berkas, 10 MB per berkas, tipe image/jpeg, image/png, application/pdf, text/plain, application/octet-stream; ekstensi .log dan .txt boleh walau tipe MIME tidak cocok. Galat: `"{nama}" melebihi 10MB.`, `Format "{nama}" tidak didukung. Gunakan JPG, PNG, PDF, atau file LOG.`, `Gagal mengunggah "{nama}". Coba lagi.`
- Tombol "Gunakan lokasi saya" (GPS): `navigator.geolocation.getCurrentPosition` dengan `enableHighAccuracy: true`, timeout 10 detik, hanya saat tombol ditekan. Simpan `lat` dan `lng` (5 desimal) dan `akurasi_m`. Boleh dilewati. Jika ditolak atau habis waktu, tampilkan pesan singkat dan biarkan pengiriman tetap berjalan. Teks bantu: "Lokasi hanya dipakai untuk memetakan kendala."

### Langkah 3: Kontak dan kirim
- `requester_name`: wajib. Galat "Nama wajib diisi."
- `requester_phone`: type tel, wajib. Galat "Nomor WhatsApp wajib diisi." Hint "Tim support memakai nomor ini untuk konfirmasi cepat." Placeholder "08xx xxxx xxxx".
- `requester_email`: type email, wajib, regex `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`. Galat "Masukkan email yang valid." Hint "Setiap perubahan status tiket dikirim ke alamat ini." Placeholder "nama@instansi.go.id".
- Satu checkbox persetujuan yang mengisi `consent_data_accuracy` dan `consent_remote_access` sekaligus. Wajib. Teks: "Data yang saya kirim sudah benar, dan saya mengizinkan tim EGZY menghubungi saya serta memeriksa perangkat dari jarak jauh bila diperlukan." Galat: "Centang persetujuan di atas sebelum mengirim tiket."
- Panel ringkasan: judul "Ringkasan laporan Anda", sub "Periksa sebentar. Kalau ada yang keliru, klik Kembali untuk mengubahnya." Baris: Jenis layanan, Kendala, Lokasi (+ " · {kiosk_id}"), Prioritas (+ " · respons {slaLabel}"), Lampiran ("{n} berkas"), isi deskripsi (teks biasa).
- Galat umum: "Gagal mengirim tiket."

### Perilaku kirim
- Prefill `requester_name` dan `requester_email` dari akun.
- `subject`: kosongkan saja; database membuat "{sub_category} — {location}" (maks 140 karakter).
- Status awal `Open`. Kode tiket `EGZ-{tahun}-{4 digit}` dan `sla_due_at` dibuat database. Server TIDAK menerima nilai itu dari klien.
- Urutan: buat id tiket di server, unggah lampiran, simpan tiket, simpan baris lampiran. Jika lampiran gagal setelah tiket tersimpan, tampilkan pesan dan tetap tunjukkan kode tiket.

### Layar sukses (menggantikan seluruh form)
Judul "Laporan Anda sudah masuk". Teks "Tim support EGZY akan memeriksa laporan ini dan menghubungi Anda lewat WhatsApp atau email. Simpan kode tiket di bawah untuk memantau perkembangannya." Lalu: "Kode tiket Anda" (tombol salin, pesan "Kode tersalin"), "Judul", "Prioritas", "Target respons", tombol "Lihat detail tiket" (/tickets/{id}) dan "Buat tiket lain".

## 6. Cek status dan detail: perilaku

- Pencarian: input tunggal. Kode (huruf besar) atau email (huruf kecil). Kosong = 20 tiket terbaru milik pengguna (admin: semua). Dukung `?code=`. Urut terbaru, maksimal 20. Pengguna biasa hanya mendapat tiketnya sendiri, jadi mencari email orang lain tidak mengembalikan apa pun.
- Setiap tiket di daftar: kode, badge status, badge prioritas, waktu relatif, subject, "{layanan} · {lokasi}", garis progres, "Diperbarui {tanggal jam}", label SLA bila masih terbuka.
- Garis progres: Open → In Progress → Resolved → Closed. Pending Vendor jatuh di posisi In Progress.
- Detail: kode, status, prioritas, label SLA, judul, pengadu + email, lokasi + ID kiosk, target respons, kategori + sub-kategori, deskripsi (teks biasa), tautan pendukung, lampiran (tautan sementara 1 jam), agen, tanggal dibuat, riwayat komentar non-internal dengan kolom balasan.

## 7. Dashboard admin

### /dashboard (satu halaman)

Eyebrow "Support Operations"; judul "Ringkasan tiket"; deskripsi "Pantau beban kerja, SLA respons, dan progres kendala kiosk. Klik satu tiket untuk membalas, mengubah status, dan menugaskan agen."

Urutan blok:

1. **Kartu**: Open ("Baru masuk"), In Progress ("Dikerjakan"), Pending Vendor ("Menunggu pihak ketiga"), Resolved ("Menunggu konfirmasi"), "SLA terlampaui" ("Perlu perhatian"). Jumlah SLA terlampaui = tiket status terbuka dengan `sla_due_at` < sekarang.
2. **Filter**: bulan (default bulan berjalan), status ("Semua status"), prioritas ("Semua prioritas"), layanan ("Semua layanan"), lokasi. Pencarian: "Cari kode tiket, judul, pengadu, atau lokasi…".
3. **Angka analisis** (mengikuti filter): Total tiket, Belum selesai, Selesai (Resolved + Closed), Rata-rata waktu selesai (`resolved_at − created_at`, tiket yang belum selesai tidak dihitung).
4. **Grafik**: "Per jenis layanan" (bar, warna per jenis), "Kendala terbanyak" (5 teratas), "Tren 6 bulan" (garis/area hijau). Tooltip "{n} tiket".
5. **Peta sebaran**: titik dikelompokkan dengan membulatkan `lat`/`lng` ke 3 desimal. Lingkaran: radius = 8 + sqrt(jumlah) × 6 px; warna hijau (#2EF08A) untuk jumlah rendah, amber (#FBBF24) untuk ≥ persentil 75, merah (#F87171) untuk tertinggi. Popup: lokasi, jumlah tiket, jenis terbanyak, tombol "Lihat tiket". Daftar "LOKASI TERATAS" 5 titik di samping peta; klik baris menerbangkan peta ke titik itu dan memfilter tabel. Di bawah peta: "N tiket tanpa koordinat" dan legenda "Makin besar dan merah, makin banyak tiket". Ubin OpenStreetMap dengan atribusi; tampilan gelap lewat CSS filter `invert(1) hue-rotate(180deg) brightness(.9) contrast(.9)` pada tile pane. Muat peta hanya di klien (dynamic import, tanpa SSR).
6. **Tabel tiket**, urut terbaru. Kolom: Tiket, Pengadu, Kategori, Prioritas, Status, Respons (label SLA), Agen, Aksi. Tombol "Selesaikan" (status → Resolved). Tombol "Ekspor CSV" (bulan terpilih) dan "Cetak" (CSS print: sembunyikan header dan filter). Loading "Memuat tiket…". Kosong "Tidak ada tiket pada filter ini.". Tombol "Muat lebih banyak" / "Memuat…" (paginasi 25).
7. **Panel detail** (muncul dari kanan, 480 px, saat baris diklik):
   - "Laporan pengadu", "Data pengadu", "Waktu & target respons", lampiran (tautan sementara).
   - Peta kecil/tautan "Buka di Google Maps" jika ada `lat`/`lng`: `https://www.google.com/maps?q={lat},{lng}`, dengan `rel="noopener noreferrer"`.
   - Form: "Status tiket" (4 kartu pilih atau dropdown), "Prioritas", "Agen penanggung jawab" (daftar admin; opsi "Lepas penugasan"), "Catatan untuk pengadu" (placeholder "Contoh: Masalah sudah selesai. Perangkat hanya perlu di-restart dan saat ini sudah normal kembali."; catatan "Catatan ini muncul di email pengadu dan tersimpan di riwayat tiket.").
   - Riwayat tanggapan, kolom balasan, checkbox "Jadikan catatan internal". Petunjuk: "Balas pengadu lewat kolom di bawah, atau centang “catatan internal” bila hanya untuk tim."
   - Tombol "Simpan & kirim email" / "Menyimpan…". Sukses: "Perubahan tersimpan, notifikasi email dikirim." Gagal: "Gagal menyimpan perubahan. Coba lagi."

### Logika simpan perubahan tiket (server, dalam satu transaksi)

1. `requireAdmin()`. Ambil tiket dengan `FOR UPDATE`.
2. Bandingkan status, prioritas, agen. Susun daftar perubahan:
   - "Status diubah dari {lama} menjadi {baru}"
   - "Prioritas diubah dari {lama} menjadi {baru}"
   - "Tiket ditugaskan kepada {nama agen}" atau "Penugasan agen dilepas"
3. Perbarui tiket. Database mengisi `resolved_at` dan `closed_at`.
4. Jika ada perubahan: tambah komentar `user_role = 'system'`, `user_name = 'Sistem'`, pesan = perubahan digabung dengan " · ".
5. Jika ada catatan (maks 1200 karakter): tambah komentar `user_role = 'agent'`, nama = nama admin.
6. Setelah transaksi: kirim email pembaruan (gagal kirim tidak membatalkan).
7. Agen harus berupa pengguna ber-role `admin`.

### /dashboard/aset

Eyebrow "Inventaris"; judul "Aset Kiosk"; deskripsi "Daftar unit kiosk terpasang beserta status dan jadwal pemeliharaannya."; tombol "Tambah aset". Kolom: Kode Kiosk, Lokasi, Wilayah, Instalasi, Status, Aksi. Loading "Memuat aset…". Kosong "Belum ada aset kiosk terdaftar."

Dialog "Tambah aset kiosk" / "Ubah aset kiosk": Kode Kiosk, Status (Active, Maintenance, Inactive, Retired), Nama Instansi / Lokasi, Wilayah, Tanggal Instalasi, **Tanggal Servis Terakhir**, Catatan. Tombol "Batal", "Simpan". Hapus: "Hapus aset {kode}?".

## 8. Tampilan

### Warna (token, selalu gelap)

| Token | Hex | Fungsi |
|---|---|---|
| background | #0A0A0A | latar halaman |
| foreground | #F5F5F5 | teks utama |
| card | #111111 | kartu dan panel |
| popover | #121212 | dropdown dan dialog |
| primary | #31F68D | aksi utama, aksen, cincin fokus |
| primary-foreground | #0D0D0D | teks di atas primary |
| secondary / muted | #1A1A1A | latar sekunder, chip, hover |
| muted-foreground | #9E9E9E | teks sekunder |
| accent | #0F291C | latar ikon aksen |
| accent-foreground | #76F9B3 | teks aksen |
| destructive | #DD3C3C | galat |
| border / input | #262626 | garis |
| chart-1..5 | #31F68D, #2CD7F2, #FBCA37, #AE7EF1, #ED5E5E | grafik |
| sidebar-background | #080808 | sidebar dashboard (jika dipakai) |

### Tipografi
- Judul: Space Grotesk 500/600/700. Isi: Inter 400/500/600. Mono: JetBrains Mono 400/500/600 (label teknis, kode tiket, angka).
- Hero H1: 2.1rem (ponsel), 2.9rem (sm), 3.25rem (lg); bagian kedua judul berwarna primary.
- Judul halaman text-2xl/3xl. Isi 13–15px. Label teknis 10–11px, huruf besar, letter-spacing 0.18–0.22em, warna #8A8A8A.

### Bentuk
- Kontainer max-w-6xl (portal, dashboard), max-w-4xl (form, detail). Padding horizontal 20px.
- Radius: tombol utama pil (rounded-full), kartu rounded-2xl (20px), input rounded-xl.
- Header sticky 72px, backdrop-blur, border bawah #1F1F1F.
- Ikon: lucide-react. Responsif sampai 360px.

### Meta
`lang="id"`; title "EGZY Support Center — Ticketing Management System"; description "EGZY Support Center — pusat bantuan dan manajemen tiket kendala kiosk: perangkat keras, perangkat lunak, integrasi pembayaran, jaringan, dan layanan teknis."; theme-color #0A0A0A; apple-mobile-web-app-title "EGZY Care".

## 9. Email (dikirim lewat Resend; pengirim "EGZY Support Center")

Kerangka HTML: latar #f1f5f9; kartu putih radius 16px, border #e2e8f0; header kecil "EGZY SUPPORT CENTER" (letter-spacing 0.22em, #64748b); judul #0f172a 22px; intro #475569 14px; tabel dengan label #64748b dan nilai #0f172a tebal; footer #64748b 12px. Kotak catatan (jika ada catatan): latar #f0fdf4, garis kiri 3px #16a34a, judul "Catatan tim support" (#15803d), isi #14532d. Baris bernilai kosong tidak dirender. Jika pengadu tidak punya email, email tidak dikirim.

**A. Tiket diterima.** Subjek: `[{kode}] Tiket dukungan EGZY diterima`
- Judul: "Tiket dukungan Anda telah kami terima"
- Intro: "Halo {requester_name}, laporan kendala Anda sudah masuk ke antrean tim Support EGZY. Simpan kode tiket berikut untuk memantau progres penanganan."
- Baris: Kode tiket; Lokasi / Instansi; Jenis layanan = "{service_category} — {sub_category}"; Prioritas; Target respons (format id-ID, zona Asia/Jakarta); Judul kendala.
- Footer: "Anda dapat memantau status tiket kapan saja melalui halaman Cek Status Tiket di EGZY Support Center. Mohon jangan membalas email ini."

**B. Pembaruan tiket.** Subjek: `[{kode}] {status} — EGZY Support`
- Judul: "Pembaruan tiket {kode}: {status}"
- Intro: "Halo {requester_name}, ada pembaruan pada tiket dukungan Anda. Berikut ringkasan status terbaru."
- Baris: Kode tiket; Judul kendala; Status; Prioritas; Agen penanggung jawab ("Belum ditugaskan" bila kosong).
- Kotak hijau: isi catatan agen bila ada.
- Footer: "Buka EGZY Support Center dan masuk ke halaman Cek Status Tiket untuk melihat riwayat penanganan lengkap."

## 10. Di luar cakupan (jangan dibuat)

Login Google, MFA, PWA, sinkronisasi dengan sistem lain, webhook keluar, halaman analitik terpisah, halaman detail tiket admin terpisah, notifikasi WhatsApp, SLA berhenti-mulai, audit trail.

---

# BAGIAN C: SKEMA SQL (NEON)

Simpan blok di bawah ke `db/schema.sql` pada Tahap 1.

```sql
-- =====================================================================
-- EGZY Care: skema Postgres untuk Neon
-- Simpan sebagai db/schema.sql. Jalankan di Neon SQL Editor atau lewat psql
-- pada branch "dev" lebih dulu.
--
-- Catatan desain:
-- * Tabel akun (user, session, account, verification) dibuat oleh pustaka
--   autentikasi (Better Auth), bukan oleh file ini.
-- * Karena itu kolom pemilik (created_by, assigned_agent_id, user_id) bertipe
--   text tanpa foreign key ke tabel akun. Isinya id pengguna dari pustaka itu.
-- * Neon tidak punya RLS berbasis login. Hak akses dijaga di kode server
--   (requireUser / requireAdmin), bukan di database.
-- * Database yang mengisi: kode tiket, subject bawaan, sla_due_at,
--   resolved_at, closed_at, updated_at.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. FUNGSI UMUM
-- ---------------------------------------------------------------------
create or replace function set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- 2. KODE TIKET: EGZ-{TAHUN}-{4 digit}, aman dari tabrakan
-- ---------------------------------------------------------------------
create table if not exists ticket_counters (
  year        int primary key,
  last_number int not null default 0
);

create or replace function next_ticket_code() returns text
language plpgsql as $$
declare
  y int := extract(year from (now() at time zone 'Asia/Jakarta'))::int;
  n int;
begin
  insert into ticket_counters (year, last_number) values (y, 1)
  on conflict (year) do update set last_number = ticket_counters.last_number + 1
  returning last_number into n;
  return 'EGZ-' || y || '-' || lpad(n::text, 4, '0');
end $$;

-- ---------------------------------------------------------------------
-- 3. TIKET
-- ---------------------------------------------------------------------
create table if not exists tickets (
  id                     uuid primary key default gen_random_uuid(),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  created_by             text,                         -- id pengguna pengadu
  ticket_code            text unique,
  source                 text not null default 'Portal'
                           check (source in ('Portal','Impor')),
  requester_name         text not null,
  requester_email        text,
  requester_phone        text,
  location               text not null,
  kiosk_id               text,
  service_category       text not null check (service_category in (
                           'Kiosk Hardware',
                           'Kiosk Software / Aplikasi',
                           'Integrasi & Payment Gateway',
                           'Jaringan & Konektivitas',
                           'Permintaan Layanan / Bimtek')),
  sub_category           text not null,
  subject                text not null,
  description            text not null,
  supporting_link        text,
  priority               text not null default 'Medium'
                           check (priority in ('Low','Medium','High','Critical')),
  status                 text not null default 'Open'
                           check (status in ('Open','In Progress','Pending Vendor','Resolved','Closed')),
  assigned_agent_id      text,
  assigned_agent_name    text,
  sla_due_at             timestamptz,
  resolved_at            timestamptz,
  closed_at              timestamptz,
  consent_data_accuracy  boolean not null default false,
  consent_remote_access  boolean not null default false,
  -- titik GPS (opsional, untuk peta sebaran)
  lat                    double precision check (lat between -90 and 90),
  lng                    double precision check (lng between -180 and 180),
  akurasi_m              real
);

create index if not exists tickets_status_idx  on tickets (status);
create index if not exists tickets_created_idx on tickets (created_at desc);
create index if not exists tickets_owner_idx   on tickets (created_by);
create index if not exists tickets_email_idx   on tickets (lower(requester_email));

create or replace function tickets_before_insert() returns trigger
language plpgsql as $$
begin
  if new.ticket_code is null then
    new.ticket_code := next_ticket_code();
  end if;

  if new.subject is null or btrim(new.subject) = '' then
    new.subject := left(
      coalesce(nullif(btrim(new.sub_category), '') || ' — ' || nullif(btrim(new.location), ''),
               'Laporan kendala kiosk'), 140);
  else
    new.subject := left(new.subject, 140);
  end if;

  -- SLA (menit): Low 1440, Medium 60, High 30, Critical 10.
  if new.sla_due_at is null then
    new.sla_due_at := new.created_at + make_interval(mins =>
      case new.priority when 'Low' then 1440 when 'Medium' then 60 when 'High' then 30 else 10 end);
  end if;
  return new;
end $$;

drop trigger if exists tickets_bi on tickets;
create trigger tickets_bi before insert on tickets
  for each row execute function tickets_before_insert();

create or replace function tickets_before_update() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  if new.status is distinct from old.status then
    if new.status = 'Resolved' then
      new.resolved_at := now();
      new.closed_at := null;
    elsif new.status = 'Closed' then
      new.closed_at := now();
      new.resolved_at := coalesce(new.resolved_at, now());
    else
      new.resolved_at := null;
      new.closed_at := null;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists tickets_bu on tickets;
create trigger tickets_bu before update on tickets
  for each row execute function tickets_before_update();

-- ---------------------------------------------------------------------
-- 4. KOMENTAR
-- ---------------------------------------------------------------------
create table if not exists ticket_comments (
  id                uuid primary key default gen_random_uuid(),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  ticket_id         uuid not null references tickets(id) on delete cascade,
  user_id           text,
  user_name         text,
  user_role         text not null default 'requester'
                      check (user_role in ('requester','agent','admin','system')),
  message           text not null,
  is_internal_note  boolean not null default false
);
create index if not exists comments_ticket_idx on ticket_comments (ticket_id, created_at);

drop trigger if exists comments_updated on ticket_comments;
create trigger comments_updated before update on ticket_comments
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------
-- 5. LAMPIRAN (file disimpan di penyimpanan objek; file_key = kuncinya)
-- Format kunci: <user_id>/<ticket_id>/<timestamp>-<nama-aman>
-- ---------------------------------------------------------------------
create table if not exists ticket_attachments (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  created_by   text,
  ticket_id    uuid not null references tickets(id) on delete cascade,
  ticket_code  text,
  file_key     text not null,
  file_name    text,
  file_type    text,
  file_size    numeric
);
create index if not exists attachments_ticket_idx on ticket_attachments (ticket_id);

create or replace function attachments_limit() returns trigger
language plpgsql as $$
begin
  if (select count(*) from ticket_attachments where ticket_id = new.ticket_id) >= 6 then
    raise exception 'Maksimal 6 lampiran per tiket.' using errcode = '23514';
  end if;
  return new;
end $$;

drop trigger if exists attachments_bi on ticket_attachments;
create trigger attachments_bi before insert on ticket_attachments
  for each row execute function attachments_limit();

-- ---------------------------------------------------------------------
-- 6. ASET KIOSK
-- ---------------------------------------------------------------------
create table if not exists kiosk_assets (
  id                 uuid primary key default gen_random_uuid(),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  kiosk_code         text not null unique,
  location_name      text not null,
  region             text,
  installation_date  date,
  last_service_date  date,
  status             text not null default 'Active'
                       check (status in ('Active','Maintenance','Inactive','Retired')),
  notes              text
);

drop trigger if exists kiosk_assets_updated on kiosk_assets;
create trigger kiosk_assets_updated before update on kiosk_assets
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------
-- 7. BASIS PENGETAHUAN
-- ---------------------------------------------------------------------
create table if not exists kb_articles (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  title         text not null,
  summary       text,
  body          text not null,
  category      text,
  tags          text[] not null default '{}',
  is_published  boolean not null default true
);
create unique index if not exists kb_articles_title_uidx on kb_articles (title);

drop trigger if exists kb_articles_updated on kb_articles;
create trigger kb_articles_updated before update on kb_articles
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------
-- 8. DATA AWAL
-- ---------------------------------------------------------------------
insert into kiosk_assets (kiosk_code, location_name, region, status) values
  ('EGZ-KSK-0145', 'Bapenda Kabupaten Sleman',        'DI Yogyakarta',    'Active'),
  ('EGZ-KSK-0117', 'Bapenda Kota Sukabumi',           'Jawa Barat',       'Active'),
  ('EGZ-KSK-0101', 'Bapenda Sumatera Barat',          'Sumatera Barat',   'Active'),
  ('EGZ-KSK-0132', 'Dinas Pendapatan Kota Surabaya',  'Jawa Timur',       'Active'),
  ('EGZ-KSK-0153', 'SAMSAT Kota Makassar',            'Sulawesi Selatan', 'Inactive'),
  ('EGZ-KSK-0124', 'UPTD SAMSAT Kota Bandung',        'Jawa Barat',       'Maintenance')
on conflict (kiosk_code) do nothing;

insert into kb_articles (title, category, summary, tags, body, is_published) values
($t$Aplikasi SIPD error atau berhenti merespons$t$,
 $t$Kiosk Software / Aplikasi$t$,
 $t$Prosedur aman memuat ulang aplikasi tanpa kehilangan data antrean.$t$,
 array['sipd','aplikasi','error','freeze'],
 $t$Catat nomor antrean yang sedang berjalan, lalu tutup paksa aplikasi melalui pengaturan sistem dan buka kembali. Jangan mematikan kiosk saat proses penyimpanan berlangsung. Bila error berulang pada waktu yang sama, laporkan beserta tangkapan layar pesan kesalahan.$t$,
 true),
($t$Cash acceptor menolak uang kertas$t$,
 $t$Kiosk Hardware$t$,
 $t$Pemeriksaan awal pada cash acceptor sebelum penggantian komponen.$t$,
 array['cash','acceptor','uang','setoran'],
 $t$Buka panel cash acceptor dan pastikan tidak ada kertas atau benda asing pada jalur masuk uang. Bersihkan sensor dengan kain kering yang lembut. Lakukan uji setoran dengan uang yang berbeda pecahannya. Bila penolakan terjadi berulang, ajukan tiket dengan bukti video singkat proses setoran.$t$,
 true),
($t$Kartu SAM tidak terbaca saat transaksi$t$,
 $t$Integrasi & Payment Gateway$t$,
 $t$Langkah verifikasi kartu SAM dan modul pembaca kartu.$t$,
 array['kartu sam','edc','samsat','chip'],
 $t$Matikan kiosk, lepaskan modul kartu SAM dengan hati-hati, bersihkan chip dengan kain kering, lalu pasang kembali hingga terkunci. Nyalakan kiosk ulang dan lakukan uji baca kartu. Jika tetap gagal, laporkan nomor seri kartu SAM pada tiket untuk pemeriksaan vendor.$t$,
 true),
($t$Kiosk offline dan tidak dapat terhubung ke server$t$,
 $t$Jaringan & Konektivitas$t$,
 $t$Diagnosa cepat koneksi modem, LAN, dan SIM card kiosk.$t$,
 array['offline','internet','modem','lan','jaringan'],
 $t$Cek indikator lampu pada modem dan pastikan kartu SIM masih memiliki kuota serta masa aktif. Lepas dan pasang kembali kabel LAN, lalu uji koneksi dari menu jaringan kiosk. Bila sinyal lemah, pindahkan antena ke posisi lebih tinggi dan laporkan lokasi kiosk pada tiket.$t$,
 true),
($t$Layar sentuh tidak responsif$t$,
 $t$Kiosk Hardware$t$,
 $t$Kalibrasi ulang dan bersihkan panel sebelum mengajukan penggantian.$t$,
 array['layar','touchscreen','sentuh','kalibrasi'],
 $t$Bersihkan permukaan layar dari debu dan cairan, lalu jalankan kalibrasi ulang dari menu pengaturan perangkat. Hindari menekan layar dengan benda keras. Bila area tertentu tetap tidak merespons, lampirkan foto kondisi layar pada tiket agar tim teknis menyiapkan unit pengganti.$t$,
 true),
($t$Mengajukan bimbingan teknis untuk operator baru$t$,
 $t$Permintaan Layanan / Bimtek$t$,
 $t$Ketentuan dan informasi yang perlu disiapkan sebelum bimtek.$t$,
 array['bimtek','pelatihan','operator','layanan'],
 $t$Pengajuan bimtek dapat dilakukan melalui formulir tiket dengan jenis layanan Permintaan Layanan / Bimtek. Sertakan jumlah peserta, lokasi, dan rentang tanggal yang diinginkan. Tim EGZY akan menghubungi penanggung jawab untuk konfirmasi jadwal.$t$,
 true),
($t$Printer thermal macet atau kertas habis di tengah transaksi$t$,
 $t$Kiosk Hardware$t$,
 $t$Langkah cepat memulihkan printer thermal kiosk tanpa menutup layanan.$t$,
 array['printer','macet','kertas','thermal'],
 $t$Periksa gulungan kertas dan posisi penutup printer. Buka penutup, keluarkan sisa kertas yang tersangkut, lalu tutup hingga berbunyi klik. Lakukan cetak uji dari menu pengaturan perangkat. Jika printer masih tidak merespons, matikan kiosk 30 detik lalu nyalakan kembali dan laporkan melalui tiket dukungan.$t$,
 true),
($t$QRIS gagal atau transaksi timeout$t$,
 $t$Integrasi & Payment Gateway$t$,
 $t$Penyebab umum kegagalan QRIS dan cara memastikan transaksi tetap tercatat.$t$,
 array['qris','timeout','pembayaran','gateway'],
 $t$Pastikan koneksi internet stabil dan waktu perangkat sudah tersinkron otomatis. Periksa status transaksi pada menu riwayat sebelum mengulang pembayaran agar tidak terjadi pembayaran ganda. Bila status tetap menggantung lebih dari 10 menit, ajukan tiket dengan nomor referensi transaksi.$t$,
 true)
on conflict (title) do nothing;
```
