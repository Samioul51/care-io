import { redirect } from "next/navigation";
import { getCustomerProfile } from "@/actions/server/marketplace";
import AccountSettings from "@/Components/Account/AccountSettings";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Account" };

export default async function AccountPage() {
  await requireUser();
  const profile = await getCustomerProfile();
  if (!profile) redirect("/login");
  return <AccountSettings initialProfile={profile} />;
}
