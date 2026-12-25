import Link from "next/link";
import { ArrowLeft, HeartHandshake } from "lucide-react";

export default function NotFound() {
  return (
    <section className="care-container grid min-h-[60vh] place-items-center py-16">
      <div className="care-card w-full max-w-2xl overflow-hidden text-center sm:p-4">
        <div className="bg-[#eaf2fb] px-6 py-12 sm:px-10"><span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-white text-blue-700 shadow-sm"><HeartHandshake size={26} aria-hidden="true" /></span><p className="care-kicker mt-5">Page not found</p><p className="mt-2 text-7xl font-semibold tracking-tight text-[#142b3d]">404</p><h1 className="mt-3 text-2xl font-semibold text-slate-900">We couldn’t find that page.</h1><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">The link may be old, or the page may have moved. You can head back to Care.IO and find your way from there.</p></div>
        <div className="p-6"><Link href="/" className="care-primary gap-2"><ArrowLeft size={16} aria-hidden="true" />Back to Care.IO</Link></div>
      </div>
    </section>
  );
}
