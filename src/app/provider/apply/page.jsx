import { redirect } from "next/navigation";
import PageHeading from "@/Components/ui/PageHeading";
import ProviderApplicationForm from "@/Components/Provider/ProviderApplicationForm";
import { getServices } from "@/actions/server/service";
import { getMyProviderProfile } from "@/actions/server/marketplace";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Become a Caregiver" };
export const dynamic = "force-dynamic";

export default async function ProviderApplyPage() {
  await requireUser();
  const [services, profile] = await Promise.all([getServices(), getMyProviderProfile()]);
  if (profile?.verificationStatus === "verified") redirect("/provider");

  return (
    <div className="care-container py-10 sm:py-14">
      <PageHeading eyebrow="Care.IO providers" title="Bring your care experience to families." description="Create a caregiver profile with the services you provide, the areas you cover, and the times you’re available. Operations reviews every application before approval." />
      <ProviderApplicationForm services={services} initialProfile={profile} />
    </div>
  );
}
