import { redirect } from "next/navigation";
import { getSession } from "@/server/auth";
import { listKioskAssets } from "@/server/assets";
import { AssetsClient } from "@/components/AssetsClient";

export const dynamic = "force-dynamic";

export default async function AssetsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.user.role !== "admin") redirect("/");

  const assets = await listKioskAssets();
  return <AssetsClient initialAssets={assets} />;
}
