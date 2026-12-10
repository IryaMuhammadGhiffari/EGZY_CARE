# UAT / Cutover Checklist (EGZY Care)

Gunakan checklist ini sebelum cutover/Go-Live. Tandai setiap item: PASS/FAIL + catatan.

## A. Persiapan

- [ ] `DATABASE_URL` menunjuk ke DB EGZY Care yang benar (bukan DB web lama).
- [ ] `db/schema.sql` sudah dijalankan di DB target.
- [ ] Tabel auth Better Auth ada: `user`, `session`, `account`, `verification`.
- [ ] `BETTER_AUTH_URL` sesuai domain environment yang diuji.
- [ ] `RESEND_API_KEY` aktif (jika ingin uji email nyata).
- [ ] `STORAGE_DRIVER` dan konfigurasi storage sesuai (local/R2).
- [ ] Akun admin pertama sudah diset (`scripts/make-admin.mjs`).

## B. Akun & Auth

- [ ] Daftar akun baru (email + password) berhasil.
- [ ] OTP verifikasi email diterima dan valid.
- [ ] Login berhasil setelah verifikasi.
- [ ] Logout/login ulang berhasil.
- [ ] Lupa password / reset password berhasil (OTP/reset flow).
- [ ] User biasa tidak bisa akses `/dashboard`.

## C. Tiket (Pengadu)

- [ ] Buat tiket baru dari `/submit` berhasil.
- [ ] Validasi field wajib berjalan (nama, kontak, lokasi, kategori, deskripsi, persetujuan).
- [ ] Upload lampiran berhasil (tipe/ukuran valid) dan lampiran tampil.
- [ ] GPS/lokasi (lat/lng/akurasi) tersimpan bila diisi/diizinkan.
- [ ] Nomor tiket (`EGZ-YYYY-XXXX`) terbentuk.
- [ ] Email "Tiket diterima" terkirim (atau tercatat mode konsol jika tanpa Resend).

## D. Cek Status & Detail

- [ ] `/track` menampilkan daftar tiket milik user yang login.
- [ ] Pencarian kode tiket (contoh `EGZ-2026-0001`) berhasil.
- [ ] Pencarian email sendiri berhasil; email orang lain tidak membocorkan tiket.
- [ ] `/tickets/[id]` hanya bisa dibuka oleh pemilik (atau admin).
- [ ] User A tidak bisa membaca tiket/komentar/lampiran user B (coba langsung URL).
- [ ] Komentar internal admin tidak tampil ke pengadu.
- [ ] Balasan pengadu tersimpan dan tampil di riwayat.

## E. Dashboard Admin

- [ ] Admin bisa buka `/dashboard`.
- [ ] Kartu ringkasan/status/SLA tampil benar.
- [ ] Filter bulan/status/prioritas/layanan/lokasi/pencarian berfungsi.
- [ ] Grafik tampil (per jenis layanan, kendala terbanyak, tren 6 bulan).
- [ ] Peta sebaran tampil (marker, popup, filter lokasi teratas).
- [ ] Tabel tiket tampil dan pagination "Muat lebih banyak" berfungsi.
- [ ] Admin dapat ubah status, prioritas, agen, dan simpan.
- [ ] Aksi "Selesaikan" mengubah status ke Resolved.
- [ ] Komentar sistem tercatat saat perubahan status/prioritas/agen.
- [ ] Catatan admin tersimpan (publik/internal sesuai pilihan).
- [ ] Email pembaruan tiket terkirim ke pengadu (gagal kirim tidak membatalkan simpan).
- [ ] Ekspor CSV berfungsi.
- [ ] Cetak (print view) berfungsi.

## F. Aset Kiosk

- [ ] Admin bisa buka `/dashboard/aset`.
- [ ] Tambah aset kiosk berhasil.
- [ ] Ubah aset (termasuk Tanggal Servis Terakhir) berhasil.
- [ ] Hapus aset berhasil.

## G. Keamanan & Data

- [ ] Tidak ada secret di client bundle / halaman publik.
- [ ] Endpoint/aksi server menolak akses tanpa sesi (401/redirect) dan non-admin (403/redirect).
- [ ] Data tiket user lain tidak bisa diakses via manipulasi ID.
- [ ] Lampiran hanya bisa diakses sesuai aturan yang berlaku.

## H. Cutover

- [ ] Backup/snapshot DB sebelum cutover.
- [ ] Konfirmasi domain produksi (`BETTER_AUTH_URL`, DNS/Vercel).
- [ ] Jalankan smoke test pasca deploy.
- [ ] Siapkan rollback (redeploy versi sebelumnya + restore DB snapshot jika perlu).
