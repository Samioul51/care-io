import { getAdminDashboard } from "@/actions/server/marketplace";
import AdminDashboard from "@/Components/Admin/AdminDashboard";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Operations" };

export default async function AdminPage() {
  await requireRole("admin");
  const data = await getAdminDashboard();
  return <AdminDashboard initialData={data} />;
}
