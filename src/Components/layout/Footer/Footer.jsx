import Image from "next/image";
import Link from "next/link";
import logo from "../../../../public/images/logo.png";

export default function Footer() {
  return (
    <footer className="mt-12 bg-[#142b3d] text-white">
      <div className="care-container grid gap-12 py-14 md:grid-cols-[1.5fr_1fr_1fr]">
        <div className="max-w-sm">
          <Link href="/" className="inline-flex items-center gap-3" aria-label="Care.IO home">
            <Image src={logo} alt="" width={42} height={42} className="rounded-xl" />
            <span className="text-xl font-bold tracking-tight">Care<span className="text-blue-300">.IO</span></span>
          </Link>
          <p className="mt-5 text-sm leading-6 text-slate-300">
            Care begins with finding the right support for your family. Explore local services and book care with clear details from the start.
          </p>
        </div>
        <nav aria-label="Explore Care.IO" className="flex flex-col items-start gap-3 text-sm text-slate-300">
          <h2 className="mb-1 text-xs font-bold uppercase tracking-[.16em] text-white">Explore</h2>
          <Link href="/services" className="hover:text-white">Care services</Link>
          <Link href="/signup" className="hover:text-white">Create an account</Link>
          <Link href="/login" className="hover:text-white">Sign in</Link>
        </nav>
        <nav aria-label="Care.IO community" className="flex flex-col items-start gap-3 text-sm text-slate-300">
          <h2 className="mb-1 text-xs font-bold uppercase tracking-[.16em] text-white">Community</h2>
          <Link href="/provider/apply" className="hover:text-white">Care for families</Link>
          <Link href="/my_bookings" className="hover:text-white">Manage a booking</Link>
        </nav>
      </div>
      <div className="border-t border-white/10">
        <div className="care-container flex flex-col gap-2 py-5 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Care.IO</p>
          <p>Thoughtful care, close to home.</p>
        </div>
      </div>
    </footer>
  );
}
