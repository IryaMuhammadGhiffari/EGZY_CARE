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
