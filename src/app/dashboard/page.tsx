import { redirect } from "next/navigation";
import { getSession } from "@/server/auth";
import { listAdminTickets, listAgents } from "@/server/dashboard";
import { DashboardClient } from "@/components/DashboardClient";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.user.role !== "admin") redirect("/");

  const [tickets, agents] = await Promise.all([
    listAdminTickets({ limit: 1000 }),
    listAgents(),
  ]);

  return <DashboardClient initialTickets={tickets} agents={agents} />;
}
