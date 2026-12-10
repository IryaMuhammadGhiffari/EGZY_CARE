import { query } from "@/server/db";

export type KioskOption = {
  kiosk_code: string;
  location_name: string;
};

export async function listKioskOptions(): Promise<KioskOption[]> {
  return query<KioskOption>(
    `select kiosk_code, location_name
     from kiosk_assets
     order by location_name asc
     limit 200`,
  );
}
