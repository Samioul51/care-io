import Image from "next/image";
import Link from "next/link";
import { ArrowRight, HeartHandshake, MapPin, ShieldCheck } from "lucide-react";
import aboutImage from "../../../../public/images/about.jpg";

export default function Banner() {
  return (
    <section className="relative overflow-hidden bg-[#f7f2e8]">
      <div className="care-container grid min-h-[620px] items-center gap-12 py-14 lg:grid-cols-[1.05fr_.95fr] lg:py-20">
        <div className="relative z-10 max-w-2xl">
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-[#d6e2d3] bg-white/80 px-4 py-2 text-sm font-semibold text-[#315547]">
            <HeartHandshake size={17} aria-hidden="true" /> Care that fits your family
          </div>
          <h1 className="max-w-2xl text-5xl font-semibold leading-[1.04] tracking-[-.045em] text-[#142b3d] sm:text-6xl lg:text-[4.4rem]">
            Find the care your family can feel good about.
          </h1>
          <p className="care-copy mt-6 max-w-xl text-base sm:text-lg">
            Explore babysitting, elderly care, and in-home support. Compare service details, choose a time, and book in a few clear steps.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link href="/services" className="care-primary gap-3">
              Explore care services <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <Link href="/provider/apply" className="care-secondary">Join as a caregiver</Link>
          </div>
          <div className="mt-11 flex flex-wrap gap-x-7 gap-y-3 border-t border-[#d9ded5] pt-6 text-sm text-slate-700">
            <span className="inline-flex items-center gap-2"><MapPin size={17} className="text-blue-600" aria-hidden="true" /> Local care options</span>
            <span className="inline-flex items-center gap-2"><ShieldCheck size={17} className="text-[#527963]" aria-hidden="true" /> Clear booking details</span>
          </div>
        </div>
        <div className="relative mx-auto w-full max-w-[590px] lg:justify-self-end">
          <div className="absolute -left-6 -top-6 h-32 w-32 rounded-full bg-[#dfeadf] sm:-left-10 sm:-top-10 sm:h-44 sm:w-44" aria-hidden="true" />
          <div className="absolute -bottom-6 -right-4 h-32 w-32 rounded-full bg-[#d7e7fa] sm:-bottom-8 sm:-right-8 sm:h-44 sm:w-44" aria-hidden="true" />
          <div className="relative overflow-hidden rounded-[2.4rem] border-[10px] border-white shadow-[0_30px_80px_-45px_rgba(22,42,62,.6)]">
            <Image src={aboutImage} alt="A family member and caregiver sharing a calm moment at home" priority className="h-[390px] w-full object-cover sm:h-[500px]" />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#12283b]/80 via-[#12283b]/20 to-transparent p-6 pt-20 text-white sm:p-8 sm:pt-24">
              <p className="text-sm font-medium text-white/80">Care begins with confidence</p>
              <p className="mt-1 text-xl font-semibold sm:text-2xl">Support for every stage of family life.</p>
            </div>
          </div>
          <div className="absolute -bottom-5 left-4 rounded-2xl border border-slate-100 bg-white px-4 py-3 shadow-lg sm:bottom-8 sm:-left-12 sm:px-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Book with clarity</p>
            <p className="mt-1 text-sm font-semibold text-slate-900">Service · time · location</p>
          </div>
        </div>
      </div>
    </section>
  );
}
