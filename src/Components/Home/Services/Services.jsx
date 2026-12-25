import Link from "next/link";
import { ArrowUpRight, Heart, ShieldPlus, Sparkles } from "lucide-react";
import { getServiceCategories } from "@/actions/server/service";

const descriptions = [
  "Support that helps older family members feel comfortable at home.",
  "Attentive help for little ones and the routines that matter.",
  "Practical in-home support tailored to your family’s needs.",
];
const icons = [Heart, Sparkles, ShieldPlus];
const colors = ["bg-[#e8f0e7] text-[#315547]", "bg-[#e9f1ff] text-blue-700", "bg-[#fff1e4] text-[#98602e]"];

export default async function HomeServices() {
  let categories = [];
  try { categories = await getServiceCategories(); } catch (error) { console.error("Could not load service categories", error); }
  categories = categories.slice(0, 3);

  return (
    <section className="care-section care-container">
      <div className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl"><p className="care-kicker">Explore your options</p><h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#142b3d] sm:text-4xl">Care for different needs, all in one place.</h2></div>
        <Link href="/services" className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:text-blue-900">Browse all services <ArrowUpRight size={16} aria-hidden="true" /></Link>
      </div>
      {categories.length ? (
        <div className="grid gap-4 md:grid-cols-3">
          {categories.map((category, index) => {
            const Icon = icons[index % icons.length];
            return <Link key={category} href={`/services?category=${encodeURIComponent(category)}`} className="group rounded-3xl border border-slate-200 bg-white p-6 transition hover:-translate-y-1 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 sm:p-7"><span className={`grid h-12 w-12 place-items-center rounded-2xl ${colors[index % colors.length]}`}><Icon size={22} aria-hidden="true" /></span><h3 className="mt-5 text-xl font-semibold text-slate-900">{category}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{descriptions[index] || "Explore the care services available in your area."}</p><span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-blue-700">Explore this care <ArrowUpRight size={16} className="transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" /></span></Link>;
          })}
        </div>
      ) : <div className="rounded-3xl bg-[#f7f2e8] p-7 text-sm text-slate-600">Care service categories will appear here as they become available.</div>}
    </section>
  );
}
