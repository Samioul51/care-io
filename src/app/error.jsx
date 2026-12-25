"use client";

import Link from "next/link";
import { RefreshCw } from "lucide-react";

export default function Error({ reset }) {
  return (
    <section className="care-container grid min-h-[60vh] place-items-center py-16">
      <div className="care-card w-full max-w-xl p-7 text-center sm:p-10" role="alert">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-amber-50 text-amber-800"><RefreshCw size={23} aria-hidden="true" /></span>
        <p className="care-kicker mt-5">Temporary problem</p>
        <h1 className="mt-2 text-2xl font-semibold text-slate-900">We couldn’t load this page.</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">Your account and bookings are still here. Try again, or return to the service list.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3"><button type="button" onClick={() => reset()} className="care-primary gap-2"><RefreshCw size={15} aria-hidden="true" />Try again</button><Link href="/services" className="care-secondary">Browse services</Link></div>
      </div>
    </section>
  );
}
