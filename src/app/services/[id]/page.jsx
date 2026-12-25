import Link from "next/link";
import { ArrowLeft, Check, Clock3, MapPin, ShieldCheck, Star } from "lucide-react";
import { getSingleService } from "@/actions/server/service";
import { getPublicProvidersForService, getServiceReviews } from "@/actions/server/marketplace";
import BookButton from "@/Components/Buttons/BookButton";
import ServiceImage from "@/Components/ServiceImage/ServiceImage";
import { notFound } from "next/navigation";

export async function generateMetadata({ params }) {
  const { id } = await params;
  const service = await getSingleService(id);
  if (!service) return { title: "Service Not Found" };
  return { title: service.service_name, description: service.description };
}

export default async function ServiceDetailPage({ params }) {
  const { id } = await params;
  const service = await getSingleService(id);
  if (!service) notFound();
  const [providers, reviewData] = await Promise.all([
    getPublicProvidersForService(service._id),
    getServiceReviews(service._id),
  ]);

  return (
    <div className="care-container py-8 sm:py-12">
      <Link href="/services" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-blue-700"><ArrowLeft size={16} aria-hidden="true" /> All services</Link>
      <section className="grid overflow-hidden rounded-[2rem] border border-slate-200 bg-white lg:grid-cols-[1.05fr_.95fr]">
        <div className="min-h-[330px] bg-slate-100 lg:min-h-[560px]">
          <ServiceImage src={service.image} alt={service.service_name} width={1200} height={900} priority className="h-full min-h-[330px] w-full object-cover lg:min-h-[560px]" />
        </div>
        <div className="flex flex-col justify-center p-6 sm:p-10 lg:p-12">
          <span className="w-fit rounded-full bg-[#e8f0e7] px-3 py-1.5 text-xs font-semibold text-[#315547]">{service.category}</span>
          <h1 className="mt-5 text-3xl font-semibold leading-tight tracking-tight text-[#142b3d] sm:text-4xl">{service.service_name}</h1>
          <p className="care-copy mt-4">{service.description}</p>
          <div className="mt-6 flex flex-wrap gap-4 text-sm text-slate-600">
            <span className="inline-flex items-center gap-2"><Clock3 size={17} className="text-blue-600" aria-hidden="true" /> Flexible duration</span>
            <span className="inline-flex items-center gap-2"><MapPin size={17} className="text-blue-600" aria-hidden="true" /> Location-based availability</span>
          </div>
          <div className="my-7 border-t border-slate-200" />
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-500">Hourly rate</p>
              <p className="mt-1 text-2xl font-semibold text-slate-900">৳{Number(service.pricePerHour || 0).toLocaleString("en-BD")}<span className="text-sm font-normal text-slate-500"> / hour</span></p>
            </div>
            {reviewData.count > 0 ? <p className="inline-flex items-center gap-1 text-sm font-semibold text-slate-700"><Star size={17} fill="currentColor" className="text-amber-500" aria-hidden="true" /> {reviewData.average} <span className="font-normal text-slate-500">({reviewData.count})</span></p> : null}
          </div>
          <BookButton serviceId={service._id} />
          <p className="mt-3 text-center text-xs text-slate-500">You’ll choose your care date, time, and location before checkout.</p>
        </div>
      </section>

      <section className="care-section grid gap-12 lg:grid-cols-[.8fr_1.2fr]">
        <div>
          <p className="care-kicker">How booking works</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#142b3d]">A clear path to care.</h2>
          <ul className="mt-6 space-y-4">
            {["Choose a date and start time", "Select the service location and duration", "Review the total and complete secure checkout"].map((step, index) => (
              <li key={step} className="flex gap-3 text-sm leading-6 text-slate-700"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-blue-50 text-xs font-bold text-blue-700">{index + 1}</span>{step}</li>
            ))}
          </ul>
          <div className="mt-7 flex gap-3 rounded-2xl bg-[#e8f0e7] p-4 text-sm leading-6 text-[#315547]"><ShieldCheck size={20} className="mt-0.5 shrink-0" aria-hidden="true" /><p>Care.IO checks caregiver service, location, and availability before a booking can move to payment.</p></div>
        </div>
        <div>
          <div className="mb-5 flex items-end justify-between gap-3">
            <div><p className="care-kicker">Caregivers</p><h2 className="mt-2 text-2xl font-semibold text-slate-900">Available for this care type</h2></div>
          </div>
          {providers.length ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {providers.map((provider) => (
                <article key={provider.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="flex items-center gap-3">
                    <div className="grid h-11 w-11 place-items-center rounded-full bg-[#f7f2e8] font-semibold text-[#315547]">{provider.name?.slice(0, 1)?.toUpperCase() || "C"}</div>
                    <div><h3 className="font-semibold text-slate-900">{provider.name}</h3><p className="text-xs text-slate-500">{provider.experienceYears} years of experience</p></div>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-slate-600">{provider.headline}</p>
                  {provider.availability?.length ? <p className="mt-2 text-xs text-slate-500">Usually available {provider.availability.map((window) => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][window.day]).join(", ")}</p> : null}
                  <p className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800"><Check size={14} aria-hidden="true" /> Care.IO verified</p>
                  <Link href={`/providers/${provider.id}`} className="mt-4 inline-flex text-sm font-semibold text-blue-700 hover:text-blue-900">View caregiver profile</Link>
                </article>
              ))}
            </div>
          ) : <div className="rounded-2xl bg-[#f7f2e8] p-6 text-sm leading-6 text-slate-600">We’re building caregiver availability for this service. Availability is checked again when you choose a date and location.</div>}
        </div>
      </section>

      <section className="border-t border-slate-200 py-12">
        <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div><p className="care-kicker">Family feedback</p><h2 className="mt-2 text-2xl font-semibold text-slate-900">Reviews for {service.service_name}</h2></div>
          <p className="text-sm text-slate-500">Reviews are available after a completed booking.</p>
        </div>
        {reviewData.reviews.length ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {reviewData.reviews.map((review) => <article key={review._id} className="rounded-2xl border border-slate-200 bg-white p-5"><p className="inline-flex items-center gap-1 text-sm font-semibold text-slate-800"><Star size={15} fill="currentColor" className="text-amber-500" aria-hidden="true" /> {review.rating}/5</p><p className="mt-3 text-sm leading-6 text-slate-600">{review.comment}</p><p className="mt-4 text-xs font-semibold text-slate-500">{review.userName || "Care.IO customer"}</p></article>)}
          </div>
        ) : <div className="rounded-2xl bg-slate-50 px-5 py-8 text-sm text-slate-600">There are no reviews for this service yet.</div>}
      </section>
    </div>
  );
}
