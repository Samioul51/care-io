import Link from "next/link";
import { ShieldAlert } from "lucide-react";

export const metadata = { title: "Checkout canceled" };

export default function PaymentCancelPage() {
  return (
    <section className="care-container grid min-h-[60vh] place-items-center py-16">
      <div className="care-card w-full max-w-xl p-7 text-center sm:p-10">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-amber-50 text-amber-800"><ShieldAlert size={25} aria-hidden="true" /></span>
        <p className="care-kicker mt-6">Checkout ended</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">No payment was confirmed</h1>
        <p className="mt-3 text-sm leading-7 text-slate-600">The booking remains unpaid and will not be sent to caregiver assignment. You can review your bookings or choose another service.</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3"><Link href="/my_bookings" className="care-primary">View my bookings</Link><Link href="/services" className="care-secondary">Browse services</Link></div>
      </div>
    </section>
  );
}
