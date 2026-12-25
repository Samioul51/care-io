import Link from "next/link";
import { ArrowLeft, BadgeCheck, MapPin, ShieldCheck } from "lucide-react";
import { notFound } from "next/navigation";
import { getProviderPublicProfile } from "@/actions/server/marketplace";
import { getSingleService } from "@/actions/server/service";
import PageHeading from "@/Components/ui/PageHeading";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const { id } = await params;
  const profile = await getProviderPublicProfile(id);
  return profile ? { title: `${profile.name} | Caregiver`, description: profile.headline } : { title: "Caregiver not found" };
}

export default async function ProviderProfilePage({ params }) {
  const { id } = await params;
  const profile = await getProviderPublicProfile(id);
  if (!profile) notFound();
  const services = (await Promise.all(profile.serviceIds.map((serviceId) => getSingleService(serviceId)))).filter(Boolean);
  return (
    <div className="care-container py-10 sm:py-14">
      <Link href="/services" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-blue-700"><ArrowLeft size={16} aria-hidden="true" />Explore care services</Link>
      <PageHeading eyebrow="Care.IO verified caregiver" title={profile.name} description={profile.headline} action={<span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-800"><BadgeCheck size={17} aria-hidden="true" /> Verified profile</span>} />
      <div className="grid gap-6 lg:grid-cols-[1.15fr_.85fr]">
        <section className="care-card p-6 sm:p-8"><div className="flex items-center gap-4"><span className="grid h-16 w-16 place-items-center rounded-2xl bg-[#f7f2e8] text-2xl font-semibold text-[#315547]">{profile.name.slice(0, 1).toUpperCase()}</span><div><p className="text-sm text-slate-500">Care experience</p><p className="text-xl font-semibold text-slate-900">{profile.experienceYears} years</p></div></div><h2 className="mt-7 text-xl font-semibold text-slate-900">About {profile.name}</h2><p className="mt-3 whitespace-pre-line text-sm leading-7 text-slate-600">{profile.bio}</p><div className="mt-6 flex gap-3 rounded-2xl bg-[#e8f0e7] p-4 text-sm leading-6 text-[#315547]"><ShieldCheck size={20} className="mt-0.5 shrink-0" aria-hidden="true" /><p>Care.IO operations reviewed this caregiver’s identity documentation before verifying the profile.</p></div></section>
        <div className="space-y-5"><section className="care-card p-6"><div className="flex items-center gap-2"><MapPin size={18} className="text-blue-700" aria-hidden="true" /><h2 className="font-semibold text-slate-900">Service coverage</h2></div><ul className="mt-4 space-y-3">{profile.coverage.map((coverage, index) => <li key={`${coverage.city}-${index}`} className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-700"><p className="font-semibold text-slate-900">{coverage.city}, {coverage.district}</p><p className="mt-1 text-slate-500">{coverage.areas.join(", ")}</p></li>)}</ul></section><section className="care-card p-6"><h2 className="font-semibold text-slate-900">Weekly availability</h2><ul className="mt-3 space-y-2">{profile.availability.map((window) => <li key={window.day} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2 text-sm"><span className="font-medium text-slate-700">{["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][window.day]}</span><span className="text-xs text-slate-500">{window.startTime}–{window.endTime} Bangladesh time</span></li>)}</ul></section><section className="care-card p-6"><h2 className="font-semibold text-slate-900">Services offered</h2>{services.length ? <ul className="mt-4 space-y-2">{services.map((service) => <li key={service._id}><Link href={`/services/${service._id}`} className="flex items-center justify-between gap-3 rounded-xl px-3 py-3 text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-800"><span>{service.service_name}</span><span className="shrink-0 text-xs text-slate-500">৳{service.pricePerHour}/hr</span></Link></li>)}</ul> : <p className="mt-3 text-sm text-slate-500">No active services are currently listed.</p>}</section></div>
      </div>
    </div>
  );
}
