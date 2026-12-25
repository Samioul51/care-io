import Link from "next/link";
import { Check, Clock3 } from "lucide-react";
import { getPaymentStatus } from "@/actions/server/order";

export const dynamic = "force-dynamic";
export const metadata = { title: "Payment status" };

export default async function PaymentSuccessPage({ searchParams }) {
  const params = await searchParams;
  const payment = await getPaymentStatus(params?.session_id);
  const isPaid = payment?.paymentStatus === "paid";
  return (
    <section className="care-container grid min-h-[60vh] place-items-center py-16">
      <div className="care-card w-full max-w-xl p-7 text-center sm:p-10">
        <span className={`mx-auto grid h-14 w-14 place-items-center rounded-full ${isPaid ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>{isPaid ? <Check size={27} aria-hidden="true" /> : <Clock3 size={25} aria-hidden="true" />}</span>
        <p className="care-kicker mt-6">Stripe Checkout</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">{isPaid ? "Payment confirmed" : "Payment confirmation is in progress"}</h1>
        <p className="mt-3 text-sm leading-7 text-slate-600" role="status">{isPaid ? "Your payment is confirmed. Care.IO operations will match your booking with an available caregiver." : "Stripe returned you to Care.IO. The secure webhook confirms payment; check your booking status again shortly."}</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3"><Link href="/my_bookings" className="care-primary">View my bookings</Link><Link href="/services" className="care-secondary">Browse services</Link></div>
      </div>
    </section>
  );
}
