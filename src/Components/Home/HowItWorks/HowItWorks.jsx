import Link from "next/link";
import { ArrowRight, CalendarDays, CreditCard, MapPinned } from "lucide-react";

const steps = [
  { icon: MapPinned, title: "Choose a care service", text: "Browse the services available and review the details and hourly rate." },
  { icon: CalendarDays, title: "Pick a time and place", text: "Tell us when you need care and where the service will happen." },
  { icon: CreditCard, title: "Confirm with secure checkout", text: "Review the total and pay through Stripe Checkout. Your booking status updates after payment confirmation." },
];

export default function HowItWorks() {
  return (
    <section className="care-section care-container">
      <div className="grid gap-10 lg:grid-cols-[.75fr_1.25fr] lg:items-end">
        <div><p className="care-kicker">The booking path</p><h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#142b3d] sm:text-4xl">A little more clarity at every step.</h2><p className="care-copy mt-4">The details stay visible, from your first search through your booking status.</p><Link href="/services" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-blue-700">Start exploring <ArrowRight size={16} aria-hidden="true" /></Link></div>
        <ol className="grid gap-3 sm:grid-cols-3">
          {steps.map((step, index) => { const Icon = step.icon; return <li key={step.title} className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-blue-50 text-blue-700"><Icon size={20} aria-hidden="true" /></span><p className="mt-5 text-xs font-bold text-slate-400">STEP {index + 1}</p><h3 className="mt-2 text-base font-semibold text-slate-900">{step.title}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{step.text}</p></li>; })}
        </ol>
      </div>
    </section>
  );
}
