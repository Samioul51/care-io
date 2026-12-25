import Image from "next/image";
import aboutImage from "../../../../public/images/about.jpg";

export default function About() {
  return (
    <section className="care-section care-container">
      <div className="grid items-center gap-12 lg:grid-cols-[.95fr_1.05fr] lg:gap-20">
        <div className="relative">
          <div className="absolute -bottom-5 -left-5 h-28 w-28 rounded-[2rem] bg-[#e8f0e7]" aria-hidden="true" />
          <Image src={aboutImage} alt="Caregiver supporting a family at home" className="relative h-[340px] w-full rounded-[2rem] object-cover sm:h-[440px]" />
          <div className="absolute -right-3 top-8 rounded-2xl bg-white px-4 py-3 shadow-lg sm:-right-6 sm:px-6 sm:py-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Care.IO approach</p>
            <p className="mt-1 text-sm font-semibold text-slate-900">Clear choices. Thoughtful care.</p>
          </div>
        </div>
        <div>
          <p className="care-kicker">About Care.IO</p>
          <h2 className="mt-4 max-w-xl text-3xl font-semibold leading-tight tracking-tight text-[#142b3d] sm:text-4xl">
            Finding care should feel like a step forward, not another worry.
          </h2>
          <p className="care-copy mt-5">
            Care.IO brings family care services together in one place. Browse the support available in your area, understand the hourly price, and make a booking with your schedule and location in view.
          </p>
          <p className="care-copy mt-4">
            We are building the tools families and caregivers need to make care easier to discover, arrange, and manage.
          </p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl bg-[#f7f2e8] p-5">
              <p className="text-sm font-semibold text-[#142b3d]">For families</p>
              <p className="mt-2 text-sm leading-6 text-slate-600">Explore care types and make a booking with the details upfront.</p>
            </div>
            <div className="rounded-2xl bg-[#e8f0e7] p-5">
              <p className="text-sm font-semibold text-[#142b3d]">For caregivers</p>
              <p className="mt-2 text-sm leading-6 text-slate-600">Share your skills and availability with families seeking support.</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
