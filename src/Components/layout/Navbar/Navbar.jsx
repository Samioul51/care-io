"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { signOut, useSession } from "next-auth/react";
import { ArrowUpRight, Menu, X } from "lucide-react";
import logo from "../../../../public/images/logo.png";

const publicLinks = [
  { label: "Home", href: "/" },
  { label: "Find care", href: "/services" },
];

export default function Navbar() {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const logoutDialog = useRef(null);
  const role = session?.user?.role;
  const portal = role === "admin"
    ? { label: "Operations", href: "/admin" }
    : role === "provider"
      ? { label: "Provider space", href: "/provider" }
      : { label: "My bookings", href: "/my_bookings" };
  const links = [
    ...publicLinks,
    ...(session ? [{ label: "Account", href: "/account" }, portal] : [{ label: "For caregivers", href: "/provider/apply" }]),
  ];

  const closeMenu = () => setMenuOpen(false);
  const navLinkClass = (href) =>
    `rounded-full px-3 py-2 text-sm font-medium transition ${pathname === href ? "bg-blue-50 text-blue-700" : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"}`;

  return (
    <div className="care-container relative flex min-h-[76px] items-center justify-between gap-5">
      <Link href="/" onClick={closeMenu} className="flex shrink-0 items-center gap-3" aria-label="Care.IO home">
        <Image src={logo} alt="" width={42} height={42} priority className="rounded-xl" />
        <span className="text-[1.28rem] font-bold tracking-tight text-slate-900">Care<span className="text-blue-600">.IO</span></span>
      </Link>

      <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
        {links.map((item) => <Link key={item.href} href={item.href} className={navLinkClass(item.href)}>{item.label}</Link>)}
      </nav>

      <div className="hidden items-center gap-3 lg:flex">
        {status === "loading" ? (
          <span className="text-sm text-slate-500" role="status">Loading account…</span>
        ) : session ? (
          <>
            <span className="max-w-40 truncate text-sm text-slate-500">{session.user?.name || session.user?.email}</span>
            <button type="button" onClick={() => logoutDialog.current?.showModal()} className="care-secondary min-h-10 px-4 py-2">Sign out</button>
          </>
        ) : (
          <>
            <Link href="/login" className="rounded-full px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Sign in</Link>
            <Link href="/signup" className="care-primary min-h-10 gap-2 px-5 py-2">Get started <ArrowUpRight size={16} aria-hidden="true" /></Link>
          </>
        )}
      </div>

      <button
        type="button"
        className="grid h-11 w-11 place-items-center rounded-xl border border-slate-200 text-slate-700 lg:hidden"
        onClick={() => setMenuOpen((open) => !open)}
        aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
        aria-expanded={menuOpen}
        aria-controls="mobile-navigation"
      >
        {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
      </button>

      {menuOpen ? (
        <div id="mobile-navigation" className="absolute inset-x-4 top-[calc(100%-2px)] z-50 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl lg:hidden">
          <nav className="flex flex-col" aria-label="Mobile navigation">
            {links.map((item) => <Link key={item.href} href={item.href} onClick={closeMenu} className={navLinkClass(item.href)}>{item.label}</Link>)}
            {status === "loading" ? <span className="px-3 py-3 text-sm text-slate-500" role="status">Loading account…</span> : session ? (
              <button type="button" onClick={() => { closeMenu(); logoutDialog.current?.showModal(); }} className="mt-1 rounded-xl px-3 py-3 text-left text-sm font-semibold text-slate-700 hover:bg-slate-50">Sign out</button>
            ) : (
              <div className="mt-2 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
                <Link href="/login" onClick={closeMenu} className="care-secondary">Sign in</Link>
                <Link href="/signup" onClick={closeMenu} className="care-primary">Join Care.IO</Link>
              </div>
            )}
          </nav>
        </div>
      ) : null}

      <dialog ref={logoutDialog} className="modal modal-bottom sm:modal-middle" aria-labelledby="logout-title">
        <div className="modal-box rounded-3xl">
          <p className="care-kicker">Care.IO account</p>
          <h2 id="logout-title" className="mt-2 text-2xl font-semibold text-slate-900">Sign out?</h2>
          <p className="mt-2 text-slate-600">You can sign back in whenever you need to manage a booking.</p>
          <div className="modal-action">
            <button type="button" className="care-secondary" onClick={() => logoutDialog.current?.close()}>Stay here</button>
            <button type="button" className="care-primary" onClick={() => signOut({ callbackUrl: "/" })}>Sign out</button>
          </div>
        </div>
        <form method="dialog" className="modal-backdrop"><button aria-label="Close sign out dialog">close</button></form>
      </dialog>
    </div>
  );
}
