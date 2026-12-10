
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/server/auth";
import { query } from "@/server/db";

export type KioskAsset = {
  id: string;
  kiosk_code: string;
  location_name: string;
  region: string | null;
  install_date: string | null;
  last_service_date: string | null;
  status: string;
  notes: string | null;
  created_at: string;
};

export async function listKioskAssets(): Promise<KioskAsset[]> {
  await requireAdmin();
  return query<KioskAsset>(
    `select id, kiosk_code, location_name, region, install_date, last_service_date, status, notes, created_at
     from kiosk_assets
     order by kiosk_code asc`,
  );
}

export type AssetInput = {
  id?: string;
  kiosk_code: string;
  location_name: string;
  region?: string | null;
  install_date?: string | null;
  last_service_date?: string | null;
  status: string;
  notes?: string | null;
};

const ALLOWED_ASSET_STATUS = new Set(["Active", "Maintenance", "Inactive", "Retired"]);

function clean(v: unknown): string {
  return String(v ?? "").trim();
}

export async function upsertKioskAsset(input: AssetInput): Promise<{ ok: true } | { ok: false; error: string }> {
  await requireAdmin();
  const kiosk_code = clean(input.kiosk_code);
  const location_name = clean(input.location_name);
  const region = clean(input.region) || null;
  const install_date = clean(input.install_date) || null;
  const last_service_date = clean(input.last_service_date) || null;
  const status = clean(input.status) || "Active";
  const notes = clean(input.notes) || null;

  if (!kiosk_code) return { ok: false, error: "Kode kiosk wajib diisi." };
  if (!location_name) return { ok: false, error: "Nama instansi / lokasi wajib diisi." };
  if (!ALLOWED_ASSET_STATUS.has(status)) return { ok: false, error: "Status tidak valid." };

  try {
    if (input.id) {
      await query(
        `update kiosk_assets
         set kiosk_code=$2, location_name=$3, region=$4, install_date=$5, last_service_date=$6, status=$7, notes=$8, updated_at=now()
         where id=$1`,
        [input.id, kiosk_code, location_name, region, install_date, last_service_date, status, notes],
      );
    } else {
      await query(
        `insert into kiosk_assets (kiosk_code, location_name, region, install_date, last_service_date, status, notes)
         values ($1,$2,$3,$4,$5,$6,$7)`,
        [kiosk_code, location_name, region, install_date, last_service_date, status, notes],
      );
    }
    revalidatePath("/dashboard/aset");
    return { ok: true };
  } catch (error) {
    console.error("upsertKioskAsset gagal:", error);
    return { ok: false, error: "Gagal menyimpan aset." };
  }
}

export async function deleteKioskAsset(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  await requireAdmin();
  try {
    await query(`delete from kiosk_assets where id = $1`, [id]);
    revalidatePath("/dashboard/aset");
    return { ok: true };
  } catch (error) {
    console.error("deleteKioskAsset gagal:", error);
    return { ok: false, error: "Gagal menghapus aset." };
  }
}

