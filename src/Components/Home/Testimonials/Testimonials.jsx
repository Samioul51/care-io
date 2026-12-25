import Link from "next/link";
import { Star } from "lucide-react";
import { getRecentReviews } from "@/actions/server/marketplace";

export default async function Testimonials() {
  let reviews = [];
  try { reviews = await getRecentReviews(3); } catch (error) { console.error("Could not load reviews", error); }

  return (
    <section className="care-section bg-[#f7f2e8]">
      <div className="care-container">
        <div className="mb-9 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div><p className="care-kicker">Family feedback</p><h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#142b3d] sm:text-4xl">Care is personal. So is every review.</h2></div>
          <p className="max-w-sm text-sm leading-6 text-slate-600">Reviews can be left by customers after their booking is completed.</p>
        </div>
        {reviews.length ? (
          <div className="grid gap-4 md:grid-cols-3">
            {reviews.map((review) => <article key={review._id} className="rounded-3xl border border-white bg-white p-6"><p className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-800"><Star size={16} fill="currentColor" className="text-amber-500" aria-hidden="true" /> {review.rating}/5</p><blockquote className="mt-4 text-base leading-7 text-slate-700">“{review.comment}”</blockquote><p className="mt-5 text-sm font-semibold text-slate-900">{review.userName}</p><p className="mt-1 text-xs text-slate-500">Care.IO customer</p></article>)}
          </div>
        ) : (
          <div className="rounded-3xl border border-white bg-white p-8 sm:p-10"><p className="max-w-xl text-lg font-medium leading-8 text-slate-700">Your experience can help another family choose the right care. Customer reviews will appear here after the first completed bookings.</p><Link href="/services" className="care-primary mt-6">Explore care services</Link></div>
        )}
      </div>
    </section>
  );
}
