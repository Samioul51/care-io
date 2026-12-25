import { redirect } from "next/navigation";
import { getProviderDashboard } from "@/actions/server/marketplace";
import ProviderDashboard from "@/Components/Provider/ProviderDashboard";
import { ForbiddenError, requireRole } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Provider Space" };

export default async function ProviderPage() {
  try {
    await requireRole("provider");
  } catch (error) {
    if (error instanceof ForbiddenError) redirect("/provider/apply");
    throw error;
  }
  const data = await getProviderDashboard();
  if (!data.profile) redirect("/provider/apply");
  return <ProviderDashboard initialData={data} />;
}
