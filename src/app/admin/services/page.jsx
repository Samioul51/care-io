import { getServices } from "@/actions/server/service";
import ServiceCatalog from "@/Components/Admin/ServiceCatalog";
import { requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Service Catalog" };

export default async function AdminServicesPage() {
  await requireRole("admin");
  const services = await getServices();
  return <ServiceCatalog initialServices={services} />;
}
