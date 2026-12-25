"use client";

import { useState } from "react";
import { ArrowRight, Check } from "lucide-react";

export default function Newsletter() {
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) throw new Error(data.error || "Could not subscribe right now");
      setSubscribed(true);
      setEmail("");
    } catch (submitError) {
      setError(submitError.message || "Could not subscribe right now");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="care-container py-12 sm:py-16">
      <div className="grid gap-8 overflow-hidden rounded-[2rem] bg-[#142b3d] p-7 text-white sm:p-10 lg:grid-cols-[1fr_auto] lg:items-center lg:p-14">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[.16em] text-blue-200">Care notes</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">A little care guidance in your inbox.</h2>
          <p className="mt-3 max-w-xl text-sm leading-6 text-slate-300">Get occasional updates and practical caregiving notes from Care.IO.</p>
        </div>
        {subscribed ? (
          <div className="flex items-center gap-3 rounded-2xl bg-white/10 p-5 text-sm" role="status"><span className="grid h-9 w-9 place-items-center rounded-full bg-[#e8f0e7] text-[#315547]"><Check size={18} aria-hidden="true" /></span><span>Thanks for subscribing. You’re on the list.</span></div>
        ) : (
          <form onSubmit={handleSubmit} className="w-full max-w-xl lg:min-w-[420px]">
            <label htmlFor="newsletter-email" className="mb-2 block text-xs font-semibold text-slate-200">Email address</label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input id="newsletter-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} disabled={loading} placeholder="you@example.com" className="min-h-12 min-w-0 flex-1 rounded-full border border-white/20 bg-white px-5 text-sm text-slate-900 outline-none focus:ring-4 focus:ring-blue-300/40" />
              <button type="submit" disabled={loading} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-blue-500 px-6 text-sm font-semibold text-white transition hover:bg-blue-400 disabled:opacity-60">{loading ? "Joining…" : "Join the list"}<ArrowRight size={16} aria-hidden="true" /></button>
            </div>
            {error ? <p className="mt-2 text-sm text-rose-200" role="alert">{error}</p> : null}
            <p className="mt-3 text-xs text-slate-400">Occasional updates. Unsubscribe whenever you like.</p>
          </form>
        )}
      </div>
    </section>
  );
}
