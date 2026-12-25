import Link from "next/link";
import { ArrowUpRight, Clock3 } from "lucide-react";
import ServiceImage from "@/Components/ServiceImage/ServiceImage";

export default function ServiceCard({ service }) {
  return (
    <article className="group overflow-hidden rounded-3xl border border-slate-200 bg-white transition duration-300 hover:-translate-y-1 hover:shadow-[0_24px_60px_-36px_rgba(25,48,73,.35)]">
      <Link href={`/services/${service._id}`} className="block overflow-hidden focus-visible:outline-2 focus-visible:outline-blue-600">
        <ServiceImage
          src={service.image}
          alt={service.service_name || "Care service"}
          width={900}
          height={560}
          className="h-56 w-full object-cover transition duration-500 group-hover:scale-[1.035]"
        />
      </Link>
      <div className="p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <span className="rounded-full bg-[#e8f0e7] px-3 py-1 text-xs font-semibold text-[#315547]">{service.category}</span>
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500"><Clock3 size={14} aria-hidden="true" /> Flexible duration</span>
        </div>
        <h2 className="mt-4 text-xl font-semibold tracking-tight text-slate-900">
          <Link href={`/services/${service._id}`} className="hover:text-blue-700">{service.service_name}</Link>
        </h2>
        <p className="mt-2 line-clamp-2 min-h-12 text-sm leading-6 text-slate-600">{service.description}</p>
        <div className="mt-5 flex items-end justify-between gap-4 border-t border-slate-100 pt-5">
          <div>
            <p className="text-xs text-slate-500">From</p>
            <p className="mt-0.5 text-lg font-semibold text-slate-900">৳{Number(service.pricePerHour || 0).toLocaleString("en-BD")}<span className="text-sm font-normal text-slate-500"> / hour</span></p>
          </div>
          <Link href={`/services/${service._id}`} className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50">
            Details <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
