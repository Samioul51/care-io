"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ArrowUpRight, ClipboardCheck, FileSearch, Users, CalendarCheck, BriefcaseBusiness } from "lucide-react";
import toast from "react-hot-toast";
import { adminResolveBookingDispute, assignProviderToBooking, getAssignableProviders, getProviderDocumentUrl, reviewProviderApplication, searchAdminQueue } from "@/actions/server/marketplace";
import PageHeading from "@/Components/ui/PageHeading";
import StatusPill from "@/Components/ui/StatusPill";

const formatDate = (value) => value ? new Intl.DateTimeFormat("en-BD", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" }).format(new Date(value)) : "Not scheduled";

export default function AdminDashboard({ initialData }) {
  const [data, setData] = useState(initialData);
  const [notes, setNotes] = useState({});
  const [candidates, setCandidates] = useState({});
  const [selected, setSelected] = useState({});
  const [caseNotes, setCaseNotes] = useState({});
  const [queries, setQueries] = useState({ providers: "", bookings: "", support: "" });
  const [queueMeta, setQueueMeta] = useState({
    providers: { total: initialData.metrics.pendingProviders, page: 1, pages: Math.ceil(initialData.metrics.pendingProviders / 8) },
    bookings: { total: initialData.metrics.requestedBookings, page: 1, pages: Math.ceil(initialData.metrics.requestedBookings / 8) },
    support: { total: initialData.metrics.openSupportCases, page: 1, pages: Math.ceil(initialData.metrics.openSupportCases / 8) },
  });
  const [busy, startTransition] = useTransition();

  function review(profileId, decision) {
    startTransition(async () => {
      const result = await reviewProviderApplication(profileId, decision, notes[profileId] || "");
      if (!result.success) return toast.error(result.error || "Review failed");
      setData((current) => ({ ...current, applications: current.applications.filter((profile) => profile._id !== profileId), metrics: { ...current.metrics, pendingProviders: Math.max(0, current.metrics.pendingProviders - 1), activeProviders: current.metrics.activeProviders + (decision === "approve" ? 1 : 0) } }));
      setQueueMeta((current) => { const total = Math.max(0, current.providers.total - 1); return { ...current, providers: { ...current.providers, total, pages: Math.ceil(total / 8) } }; });
      toast.success(decision === "approve" ? "Provider profile approved" : "Application declined");
    });
  }

  function loadCandidates(orderId) {
    startTransition(async () => {
      const result = await getAssignableProviders(orderId);
      setCandidates((current) => ({ ...current, [orderId]: result }));
      if (!result.length) toast("No verified provider is available for this booking time and location");
    });
  }

  function assign(orderId) {
    if (!selected[orderId]) return toast.error("Choose a caregiver to assign");
    startTransition(async () => {
      const result = await assignProviderToBooking(orderId, selected[orderId]);
      if (!result.success) {
        setCandidates((current) => { const next = { ...current }; delete next[orderId]; return next; });
        return toast.error(result.error || "Assignment failed");
      }
      setData((current) => ({ ...current, bookings: current.bookings.filter((booking) => booking._id !== orderId), metrics: { ...current.metrics, requestedBookings: Math.max(0, current.metrics.requestedBookings - 1) } }));
      setQueueMeta((current) => { const total = Math.max(0, current.bookings.total - 1); return { ...current, bookings: { ...current.bookings, total, pages: Math.ceil(total / 8) } }; });
      toast.success("Caregiver assigned and notified");
    });
  }

  async function openDocument(providerUserId, key) {
    const result = await getProviderDocumentUrl(providerUserId, key);
    if (!result.success) return toast.error(result.error || "Could not open document");
    window.open(result.url, "_blank", "noopener,noreferrer");
  }

  function resolveCase(caseId, outcome) {
    const notes = caseNotes[caseId] || "";
    startTransition(async () => {
      const result = await adminResolveBookingDispute(caseId, outcome, notes);
      if (!result.success) return toast.error(result.error || "Could not resolve support case");
      setData((current) => ({ ...current, supportCases: current.supportCases.filter((supportCase) => supportCase._id !== caseId) }));
      setQueueMeta((current) => { const total = Math.max(0, current.support.total - 1); return { ...current, support: { ...current.support, total, pages: Math.ceil(total / 8) } }; });
      toast.success(outcome === "cancel" ? "Case closed. Any refund must be handled separately." : "Booking issue resolved");
    });
  }

  function searchQueue(queue, page = 1) {
    startTransition(async () => {
      const result = await searchAdminQueue(queue, queries[queue], page);
      const key = queue === "providers" ? "applications" : queue === "bookings" ? "bookings" : "supportCases";
      setData((current) => ({ ...current, [key]: result.items }));
      setQueueMeta((current) => ({ ...current, [queue]: { total: result.total, page: result.page, pages: result.pages } }));
    });
  }

  function queueControls(queue, label) {
    const meta = queueMeta[queue];
    return <form onSubmit={(event) => { event.preventDefault(); searchQueue(queue, 1); }} className="mb-4 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center"><label className="sr-only" htmlFor={`${queue}-queue-search`}>{label}</label><input id={`${queue}-queue-search`} className="care-field min-h-10 flex-1 py-2" value={queries[queue]} onChange={(event) => setQueries((current) => ({ ...current, [queue]: event.target.value }))} placeholder={label} /><button type="submit" disabled={busy} className="care-secondary min-h-10 px-4 py-2">Search</button><div className="flex items-center justify-between gap-3 sm:justify-end"><span className="whitespace-nowrap text-xs text-slate-500">{meta.total} records</span><button type="button" disabled={busy || meta.page <= 1} onClick={() => searchQueue(queue, meta.page - 1)} className="rounded-full px-3 py-2 text-xs font-semibold text-blue-700 disabled:text-slate-300">Previous</button><span className="whitespace-nowrap text-xs text-slate-500">{meta.pages ? `${meta.page} / ${meta.pages}` : "0 / 0"}</span><button type="button" disabled={busy || meta.page >= meta.pages} onClick={() => searchQueue(queue, meta.page + 1)} className="rounded-full px-3 py-2 text-xs font-semibold text-blue-700 disabled:text-slate-300">Next</button></div></form>;
  }

  const metrics = [
    { label: "Applications to review", value: data.metrics.pendingProviders, icon: ClipboardCheck, tone: "bg-amber-50 text-amber-800" },
    { label: "Bookings to assign", value: data.metrics.requestedBookings, icon: CalendarCheck, tone: "bg-blue-50 text-blue-800" },
    { label: "Active caregivers", value: data.metrics.activeProviders, icon: Users, tone: "bg-emerald-50 text-emerald-800" },
    { label: "Active services", value: data.metrics.serviceCount, icon: BriefcaseBusiness, tone: "bg-[#f7f2e8] text-[#75552f]" },
    { label: "Open support cases", value: data.metrics.openSupportCases, icon: ClipboardCheck, tone: "bg-rose-50 text-rose-800" },
  ];

  return (
    <div className="care-container py-10 sm:py-14">
      <PageHeading eyebrow="Care.IO operations" title="Keep care moving." description="Review caregiver applications, match paid bookings to available providers, and maintain the service catalog." action={<Link href="/admin/services" className="care-primary gap-2">Manage services <ArrowUpRight size={16} aria-hidden="true" /></Link>} />
      <div className="mb-9 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{metrics.map((metric) => { const Icon = metric.icon; return <article key={metric.label} className="care-card p-5"><span className={`grid h-10 w-10 place-items-center rounded-xl ${metric.tone}`}><Icon size={19} aria-hidden="true" /></span><p className="mt-4 text-sm text-slate-500">{metric.label}</p><p className="mt-1 text-3xl font-semibold text-slate-900">{metric.value}</p></article>; })}</div>

      <section className="mb-10">
        <div className="mb-4 flex items-end justify-between gap-3"><div><p className="care-kicker">Provider review</p><h2 className="mt-2 text-2xl font-semibold text-slate-900">Applications awaiting review</h2></div><span className="text-sm text-slate-500">{data.applications.length} shown</span></div>
        {queueControls("providers", "Search caregivers, service areas, or profile headline")}
        {data.applications.length ? <div className="grid gap-4 lg:grid-cols-2">{data.applications.map((profile) => <article key={profile._id} className="care-card p-5 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-lg font-semibold text-slate-900">{profile.displayName || "Caregiver applicant"}</h3><p className="mt-1 text-sm text-slate-600">{profile.headline}</p></div><StatusPill status={profile.verificationStatus} /></div><p className="mt-4 line-clamp-4 text-sm leading-6 text-slate-600">{profile.bio}</p><div className="mt-4 grid gap-2 text-xs text-slate-600 sm:grid-cols-2"><p><strong className="text-slate-800">Experience:</strong> {profile.experienceYears} years</p><p><strong className="text-slate-800">Coverage:</strong> {profile.coverage?.[0]?.city}, {profile.coverage?.[0]?.district}</p><p className="sm:col-span-2"><strong className="text-slate-800">Services:</strong> {profile.serviceIds?.length || 0} selected</p></div><div className="mt-4 rounded-2xl bg-slate-50 p-4"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Private verification files</p>{profile.documents?.length ? <ul className="mt-2 space-y-2">{profile.documents.map((document) => <li key={document.key} className="flex flex-wrap items-center justify-between gap-2 text-sm"><span className="text-slate-700">{document.documentType}: {document.fileName}</span><button type="button" disabled={busy} onClick={() => openDocument(profile.userId, document.key)} className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:text-blue-900"><FileSearch size={15} aria-hidden="true" />Open securely</button></li>)}</ul> : <p className="mt-2 text-sm text-amber-800">No documents yet. Identity file is required for approval.</p>}</div><label htmlFor={`review-note-${profile._id}`} className="mb-2 mt-4 block text-xs font-semibold text-slate-600">Review notes</label><textarea id={`review-note-${profile._id}`} className="care-field min-h-20 resize-y" maxLength={1000} value={notes[profile._id] || ""} onChange={(event) => setNotes((current) => ({ ...current, [profile._id]: event.target.value }))} placeholder="Notes for the provider" /><div className="mt-4 flex gap-2"><button type="button" disabled={busy} onClick={() => review(profile._id, "approve")} className="care-primary">Approve provider</button><button type="button" disabled={busy} onClick={() => review(profile._id, "reject")} className="care-secondary">Decline</button></div></article>)}</div> : <div className="care-card p-7 text-sm text-slate-600">No provider applications are waiting for review.</div>}
      </section>

      <section className="mb-10">
        <div className="mb-4 flex items-end justify-between gap-3"><div><p className="care-kicker">Customer support</p><h2 className="mt-2 text-2xl font-semibold text-slate-900">Open booking issues</h2></div><span className="text-sm text-slate-500">{queueMeta.support.total} open</span></div>
        {queueControls("support", "Search issue details or booking ID")}
        {data.supportCases?.length ? <div className="space-y-3">{data.supportCases.map((supportCase) => <article key={supportCase._id} className="care-card p-5 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold text-slate-900">{supportCase.booking?.service_name || "Care booking"}</h3><p className="mt-1 text-xs text-slate-500">Booking {supportCase.bookingId.slice(-6).toUpperCase()} · {supportCase.booking?.name || "Customer"}</p></div><StatusPill status={supportCase.booking?.status || "disputed"} /></div><blockquote className="mt-4 rounded-2xl bg-rose-50 p-4 text-sm leading-6 text-slate-700">{supportCase.message}</blockquote><label htmlFor={`case-note-${supportCase._id}`} className="mb-2 mt-4 block text-xs font-semibold text-slate-600">Resolution summary (10–1,500 characters)</label><textarea id={`case-note-${supportCase._id}`} className="care-field min-h-20 resize-y" minLength={10} maxLength={1500} value={caseNotes[supportCase._id] || ""} onChange={(event) => setCaseNotes((current) => ({ ...current, [supportCase._id]: event.target.value }))} placeholder="Describe the decision and next steps" /><div className="mt-4 flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={() => resolveCase(supportCase._id, "resume")} className="care-primary">Resume previous booking status</button><button type="button" disabled={busy} onClick={() => resolveCase(supportCase._id, "complete")} className="care-secondary">Mark completed</button><button type="button" disabled={busy} onClick={() => resolveCase(supportCase._id, "cancel")} className="rounded-full border border-rose-200 px-5 py-3 text-sm font-semibold text-rose-800 hover:bg-rose-50">Close booking</button></div><p className="mt-2 text-xs text-slate-500">Closing a paid booking does not create a refund. Record any separately agreed refund in the resolution summary.</p></article>)}</div> : <div className="care-card p-7 text-sm text-slate-600">No customer issues need review.</div>}
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between gap-3"><div><p className="care-kicker">Booking operations</p><h2 className="mt-2 text-2xl font-semibold text-slate-900">Paid bookings needing assignment</h2></div><span className="text-sm text-slate-500">{data.bookings.filter((booking) => booking.status === "requested").length} to assign</span></div>
        {queueControls("bookings", "Search customer, service, city, or area")}
        {data.bookings.filter((booking) => booking.status === "requested").length ? <div className="space-y-3">{data.bookings.filter((booking) => booking.status === "requested").map((booking) => <article key={booking._id} className="care-card grid gap-5 p-5 lg:grid-cols-[1fr_auto] lg:items-center"><div><div className="flex flex-wrap items-center gap-3"><h3 className="text-lg font-semibold text-slate-900">{booking.service_name}</h3><StatusPill status={booking.paymentStatus} /></div><div className="mt-3 grid gap-2 text-sm text-slate-600 sm:grid-cols-2"><p>Customer: {booking.name}</p><p>Care time: {formatDate(booking.scheduledAt)}</p><p>Area: {booking.area}, {booking.city}</p><p>{booking.duration} hours · ৳{booking.price}</p></div></div><div className="flex flex-col gap-2 sm:min-w-64">{candidates[booking._id] ? <><label htmlFor={`provider-${booking._id}`} className="sr-only">Choose available provider</label><select id={`provider-${booking._id}`} className="care-field" value={selected[booking._id] || ""} onChange={(event) => setSelected((current) => ({ ...current, [booking._id]: event.target.value }))}><option value="">Choose available caregiver</option>{candidates[booking._id].map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name} · {candidate.experienceYears} years</option>)}</select><button type="button" disabled={busy || !candidates[booking._id].length} onClick={() => assign(booking._id)} className="care-primary">Assign caregiver</button></> : <button type="button" disabled={busy} onClick={() => loadCandidates(booking._id)} className="care-secondary">Find matching caregivers</button>}</div></article>)}</div> : <div className="care-card p-7 text-sm text-slate-600">No paid bookings need assignment right now.</div>}
      </section>
    </div>
  );
}
