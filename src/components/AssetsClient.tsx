"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { KioskAsset } from "@/server/assets";
import { deleteKioskAssetAction, upsertKioskAssetAction } from "@/app/dashboard/actions";

const STATUSES = ["Active", "Maintenance", "Inactive", "Retired"] as const;

const empty = { kiosk_code: "", location_name: "", region: "", install_date: "", last_service_date: "", status: "Active", notes: "" };

export function AssetsClient({ initialAssets }: { initialAssets: KioskAsset[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<KioskAsset | null>(null);
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function startAdd() {
    setEditing(null); setForm(empty); setError(null); setOpen(true);
  }
  function startEdit(a: KioskAsset) {
    setEditing(a);
    setForm({
      kiosk_code: a.kiosk_code,
      location_name: a.location_name,
      region: a.region ?? "",
      install_date: a.install_date ?? "",
      last_service_date: a.last_service_date ?? "",
      status: a.status,
      notes: a.notes ?? "",
    });
    setError(null); setOpen(true);
  }

  async function save() {
    setSaving(true); setError(null);
    const res = await upsertKioskAssetAction({ id: editing?.id, ...form });
    setSaving(false);
    if (!res.ok) { setError(res.error); return; }
    setOpen(false); router.refresh();
  }

  async function remove(a: KioskAsset) {
    if (!confirm(`Hapus aset ${a.kiosk_code}?`)) return;
    const res = await deleteKioskAssetAction(a.id);
    if (!res.ok) { alert(res.error); return; }
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <p className="eyebrow">Inventaris</p>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold sm:text-3xl">Aset Kiosk</h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">Daftar unit kiosk terpasang beserta status dan jadwal pemeliharaannya.</p>
        </div>
        <button onClick={startAdd} className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground">Tambah aset</button>
      </div>

      <div className="mt-8 overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th className="px-4 py-3">Kode Kiosk</th>
              <th className="px-4 py-3">Lokasi</th>
              <th className="px-4 py-3">Wilayah</th>
              <th className="px-4 py-3">Instalasi</th>
              <th className="px-4 py-3">Servis Terakhir</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {initialAssets.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">Belum ada aset kiosk terdaftar.</td></tr>
            ) : initialAssets.map((a) => (
              <tr key={a.id} className="border-b border-border/60">
                <td className="px-4 py-3 font-mono text-xs">{a.kiosk_code}</td>
                <td className="px-4 py-3">{a.location_name}</td>
                <td className="px-4 py-3 text-muted-foreground">{a.region || "-"}</td>
                <td className="px-4 py-3 text-muted-foreground">{a.install_date || "-"}</td>
                <td className="px-4 py-3 text-muted-foreground">{a.last_service_date || "-"}</td>
                <td className="px-4 py-3 text-muted-foreground">{a.status}</td>
                <td className="px-4 py-3">
                  <div className="flex gap-2">
                    <button onClick={() => startEdit(a)} className="rounded-full border border-border px-3 py-1.5 text-xs hover:border-primary/50">Ubah</button>
                    <button onClick={() => remove(a)} className="rounded-full border border-border px-3 py-1.5 text-xs text-red-300 hover:border-red-400/50">Hapus</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-border bg-background p-6">
            <h2 className="font-display text-xl font-semibold">{editing ? "Ubah aset kiosk" : "Tambah aset kiosk"}</h2>
            <div className="mt-5 space-y-3">
              <Field label="Kode Kiosk"><input value={form.kiosk_code} onChange={(e) => setForm({ ...form, kiosk_code: e.target.value })} className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm" /></Field>
              <Field label="Status">
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm">
                  {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="Nama Instansi / Lokasi"><input value={form.location_name} onChange={(e) => setForm({ ...form, location_name: e.target.value })} className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm" /></Field>
              <Field label="Wilayah"><input value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm" /></Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Tanggal Instalasi"><input type="date" value={form.install_date} onChange={(e) => setForm({ ...form, install_date: e.target.value })} className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm" /></Field>
                <Field label="Tanggal Servis Terakhir"><input type="date" value={form.last_service_date} onChange={(e) => setForm({ ...form, last_service_date: e.target.value })} className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm" /></Field>
              </div>
              <Field label="Catatan"><textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={3} className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm" /></Field>
              {error ? <p className="text-sm text-red-400">{error}</p> : null}
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button onClick={() => setOpen(false)} className="rounded-full border border-border px-4 py-2 text-sm">Batal</button>
              <button onClick={save} disabled={saving} className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">{saving ? "Menyimpan..." : "Simpan"}</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
