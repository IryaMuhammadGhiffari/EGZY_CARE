# Deploy EGZY Care (Vercel + Neon)

Dokumen ini untuk deploy proyek `C:\App\egzy-care` (Next.js) ke Vercel dengan database Neon Postgres.

## Ringkasan arsitektur

- Aplikasi: Next.js (App Router) di Vercel.
- Database: Neon Postgres (project yang sama boleh, **database/branch dipisah** dari web lain).
- Auth: Better Auth (email + password + OTP) dengan tabel `user`, `session`, `account`, `verification`.
- Email: Resend (opsional saat dev; wajib diisi jika ingin email nyata).
- Storage lampiran: `local` untuk dev; `r2` untuk produksi (S3-compatible).

> Penting: Jika satu project Neon dipakai bersama aplikasi lain, **jangan pakai database yang sama** bila skema bentrok. EGZY Care memakai tabel seperti `tickets`, `ticket_comments`, `ticket_attachments`, `kiosk_assets`, `kb_articles`, `ticket_counters` dan tabel auth Better Auth. Contoh aman: project sama, DB terpisah (`egzy_care`) / branch terpisah.

## 1. Siapkan database Neon produksi

1. Buka Neon Console → project yang dipakai (mis. `egzy-tms`).
2. Buat **branch** produksi (atau gunakan branch production yang memang kosong untuk EGZY Care).
3. Buat **database** baru untuk EGZY Care (mis. `egzy_care`) pada branch tersebut, owner role yang sama (mis. `neondb_owner`).
4. Ambil **connection string Postgres** untuk database `egzy_care` (bukan Data API/REST URL).
   - Format: `postgresql://USER:PASSWORD@HOST/egzy_care?sslmode=require&channel_binding=require`

Simpan connection string sebagai `DATABASE_URL`.

## 2. Jalankan skema EGZY + migrasi Better Auth (produksi)

Dari mesin lokal yang punya akses ke DB produksi (gunakan env produksi sementara, jangan commit):

```powershell
# contoh (PowerShell) - isi env hanya di sesi ini
$env:DATABASE_URL="postgresql://..."
node scripts/apply-schema.mjs
```

`db/schema.sql` membuat tabel/fungsi/triggers EGZY Care dan seed `kb_articles`/`kiosk_assets` (idempotent untuk seed dengan `ON CONFLICT ... DO NOTHING`).

Lalu buat tabel auth Better Auth (`user`, `session`, `account`, `verification`) sesuai `db/schema.ts`:

```powershell
$env:DATABASE_URL="postgresql://..."
npx drizzle-kit push --config=drizzle.config.ts --force
```

Catatan: `drizzle-kit push` bisa meminta prompt di terminal non-interaktif; jalankan di terminal interaktif lokal. Alternatif: jalankan SQL pembuatan tabel auth yang setara (lihat `db/schema.ts`).

## 3. Siapkan environment variables di Vercel

Di Vercel Project → **Settings → Environment Variables**, set:

| Variable | Wajib | Keterangan |
|---|---:|---|
| `DATABASE_URL` | Ya | Connection string Neon ke DB EGZY Care (mis. `/egzy_care`). |
| `BETTER_AUTH_SECRET` | Ya | Secret acak panjang untuk Better Auth. Jangan pakai nilai contoh. |
| `BETTER_AUTH_URL` | Ya | URL publik aplikasi, mis. `https://<domain>.vercel.app` (produksi). |
| `RESEND_API_KEY` | Opsional* | API key Resend. Jika kosong, email dicatat ke log (mode konsol). |
| `STORAGE_DRIVER` | Ya | `local` (dev), `r2`, atau `vercel-blob` (produksi, disarankan di Vercel). |
| `BLOB_READ_WRITE_TOKEN` | Jika `vercel-blob` | Otomatis saat Blob store di-connect ke project Vercel. |
| `R2_ENDPOINT` | Jika `r2` | Endpoint S3-compatible Cloudflare R2. |
| `R2_BUCKET` | Jika `r2` | Nama bucket. |
| `R2_ACCESS_KEY_ID` | Jika `r2` | Access key R2. |
| `R2_SECRET_ACCESS_KEY` | Jika `r2` | Secret key R2. |
| `R2_REGION` | Opsional | Default `auto`. |

\*Untuk UAT/produksi yang butuh email nyata (OTP, tiket diterima, pembaruan tiket), isi `RESEND_API_KEY` dan verifikasi domain pengirim.

Jangan commit `.env.local` / secret ke git.

## 4. Hubungkan repo ke Vercel

1. Push kode ke repo GitHub yang dipakai Vercel.
2. Vercel → Project → **Settings → Git**: pastikan repo/branch benar.
3. Root Directory: `.` (root proyek ini).
4. Framework preset: Next.js (auto).
5. Build command default (`next build`) / install default (`npm install`) boleh dipakai.

Setelah env diset, klik **Redeploy**.

## 5. Buat admin pertama

Setelah user mendaftar/ada di tabel `user`:

```powershell
$env:DATABASE_URL="postgresql://..."
$env:ADMIN_EMAIL="admin@contoh.com"
node scripts/make-admin.mjs
```

Script ini mengubah `role` user menjadi `admin`.

## 6. Checklist pasca deploy

- Buka URL Vercel: halaman beranda tampil.
- Register/login/OTP berfungsi.
- Buat tiket (lampiran + lokasi) berhasil.
- Cek status tiket (`/track`) dan detail tiket.
- Admin bisa buka `/dashboard` dan `/dashboard/aset`.
- Ubah status/agen/catatan tiket mengirim email (jika Resend aktif).
- Ekspor CSV dan peta berfungsi.

## Catatan keamanan

- Jangan pernah menaruh `DATABASE_URL`, `BETTER_AUTH_SECRET`, `RESEND_API_KEY`, atau key R2 di kode/client bundle.
- Semua query data tiket berjalan lewat server (`src/server/*`) dengan guard `requireUser()` / `requireAdmin()`.
- Jika connection string sempat terekspos, rotasi password DB di Neon lalu update env.


