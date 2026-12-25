"use client";

import { useState, useTransition } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { searchServices } from "@/actions/server/service";
import ServiceCard from "@/Components/ServiceCard/ServiceCard";
import EmptyState from "@/Components/ui/EmptyState";

export default function ServiceExplorer({ initialResults, categories, initialCategory = "", loadError = false }) {
  const [results, setResults] = useState(initialResults);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(initialCategory);
  const [minimum, setMinimum] = useState("");
  const [maximum, setMaximum] = useState("");
  const [isPending, startTransition] = useTransition();

  const search = (page = 1) => {
    startTransition(async () => {
      try {
        const next = await searchServices({ query, category, minimum: minimum || null, maximum: maximum || null, page });
        setResults(next);
      } catch (error) {
        console.error("Service search failed", error);
      }
    });
  };

  return (
    <div className="care-container py-10 sm:py-14">
      <header className="mb-9 rounded-[2rem] bg-[#f7f2e8] px-6 py-9 sm:px-10 sm:py-12">
        <p className="care-kicker">Explore care</p>
        <h1 className="mt-3 max-w-3xl text-4xl font-semibold tracking-tight text-[#142b3d] sm:text-5xl">Find support for the moments that matter.</h1>
        <p className="care-copy mt-4 max-w-2xl">Browse care services by need, compare hourly pricing, and see the details before you book.</p>
      </header>

      <form onSubmit={(event) => { event.preventDefault(); search(1); }} className="care-card mb-8 grid gap-4 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-[minmax(220px,1.4fr)_minmax(160px,.8fr)_minmax(135px,.6fr)_minmax(135px,.6fr)_auto] lg:items-end">
        <div>
          <label htmlFor="service-search" className="mb-2 block text-xs font-semibold text-slate-600">Search services</label>
          <div className="relative">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input id="service-search" className="care-field pl-11" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Care type or service name" />
          </div>
        </div>
        <div>
          <label htmlFor="service-category" className="mb-2 block text-xs font-semibold text-slate-600">Category</label>
          <select id="service-category" className="care-field" value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">All care types</option>
            {categories.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="minimum-price" className="mb-2 block text-xs font-semibold text-slate-600">Minimum / hour</label>
          <input id="minimum-price" className="care-field" type="number" min="0" value={minimum} onChange={(event) => setMinimum(event.target.value)} placeholder="৳ Any" />
        </div>
        <div>
          <label htmlFor="maximum-price" className="mb-2 block text-xs font-semibold text-slate-600">Maximum / hour</label>
          <input id="maximum-price" className="care-field" type="number" min="0" value={maximum} onChange={(event) => setMaximum(event.target.value)} placeholder="৳ Any" />
        </div>
        <button type="submit" disabled={isPending} className="care-primary gap-2"><SlidersHorizontal size={16} aria-hidden="true" />{isPending ? "Searching…" : "Apply filters"}</button>
      </form>

      {loadError ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800" role="alert">We couldn’t load services. Please refresh and try again.</div>
      ) : results.services.length === 0 ? (
        <EmptyState title="No services match these filters" description="Try another care type or price range. You can clear the filters and browse everything available." actionLabel="Clear filters" href="/services" />
      ) : (
        <>
          <div className="mb-5 flex items-center justify-between gap-4 text-sm text-slate-600" aria-live="polite">
            <p><strong className="text-slate-900">{results.total}</strong> care {results.total === 1 ? "service" : "services"}</p>
            {isPending ? <span className="text-blue-700">Updating results…</span> : null}
          </div>
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {results.services.map((service) => <ServiceCard key={service._id} service={service} />)}
          </div>
          {results.pages > 1 ? (
            <nav className="mt-10 flex items-center justify-center gap-3" aria-label="Service search pages">
              <button className="care-secondary" type="button" disabled={results.page <= 1 || isPending} onClick={() => search(results.page - 1)}>Previous</button>
              <span className="text-sm text-slate-600">Page {results.page} of {results.pages}</span>
              <button className="care-secondary" type="button" disabled={results.page >= results.pages || isPending} onClick={() => search(results.page + 1)}>Next</button>
            </nav>
          ) : null}
        </>
      )}
    </div>
  );
}
