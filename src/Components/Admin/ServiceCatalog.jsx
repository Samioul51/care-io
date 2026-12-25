"use client";

import { useState, useTransition } from "react";
import { Archive, ArrowLeft, Plus, Save } from "lucide-react";
import Link from "next/link";
import toast from "react-hot-toast";
import { adminArchiveService, adminSaveService } from "@/actions/server/service";
import PageHeading from "@/Components/ui/PageHeading";
import ServiceImage from "@/Components/ServiceImage/ServiceImage";

const emptyService = { service_name: "", category: "", description: "", pricePerHour: "", image: "" };

export default function ServiceCatalog({ initialServices }) {
  const [services, setServices] = useState(initialServices);
  const [form, setForm] = useState(emptyService);
  const [editingId, setEditingId] = useState(null);
  const [busy, startTransition] = useTransition();

  function edit(service) {
    setEditingId(service._id);
    setForm({ service_name: service.service_name, category: service.category, description: service.description, pricePerHour: String(service.pricePerHour), image: service.image });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function reset() { setEditingId(null); setForm(emptyService); }

  function save(event) {
    event.preventDefault();
    startTransition(async () => {
      const result = await adminSaveService(editingId, form);
      if (!result.success) return toast.error(result.error || "Could not save service");
      const service = { ...form, pricePerHour: Number(form.pricePerHour), _id: result.serviceId };
      setServices((current) => editingId ? current.map((item) => item._id === editingId ? service : item) : [...current, service]);
      toast.success(editingId ? "Service updated" : "Service added");
      reset();
    });
  }

  function archive(id) {
    if (!window.confirm("Archive this service? Existing bookings will keep their service snapshot.")) return;
    startTransition(async () => {
      const result = await adminArchiveService(id);
      if (!result.success) return toast.error(result.error || "Could not archive service");
      setServices((current) => current.filter((service) => service._id !== id));
      if (editingId === id) reset();
      toast.success("Service archived");
    });
  }

  function update(field, value) { setForm((current) => ({ ...current, [field]: value })); }

  return (
    <div className="care-container py-10 sm:py-14">
      <Link href="/admin" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-blue-700"><ArrowLeft size={16} aria-hidden="true" /> Operations overview</Link>
      <PageHeading eyebrow="Catalog operations" title="Manage care services." description="Keep service descriptions, categories, hourly pricing, and images accurate. Archived services remain visible in past booking records." />
      <div className="grid gap-7 xl:grid-cols-[.9fr_1.1fr]">
        <form onSubmit={save} className="care-card h-fit p-5 sm:p-7">
          <div className="flex items-start justify-between gap-3"><div><p className="care-kicker">{editingId ? "Edit service" : "Add to the catalog"}</p><h2 className="mt-2 text-xl font-semibold text-slate-900">Service details</h2></div><span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-700">{editingId ? <Save size={18} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}</span></div>
          <div className="mt-5 space-y-4">
            <div><label htmlFor="catalog-name" className="mb-2 block text-sm font-semibold text-slate-700">Service name</label><input id="catalog-name" required maxLength={120} className="care-field" value={form.service_name} onChange={(event) => update("service_name", event.target.value)} /></div>
            <div><label htmlFor="catalog-category" className="mb-2 block text-sm font-semibold text-slate-700">Category</label><input id="catalog-category" required maxLength={100} className="care-field" value={form.category} onChange={(event) => update("category", event.target.value)} /></div>
            <div><label htmlFor="catalog-description" className="mb-2 block text-sm font-semibold text-slate-700">Description</label><textarea id="catalog-description" required minLength={20} maxLength={3000} className="care-field min-h-32 resize-y" value={form.description} onChange={(event) => update("description", event.target.value)} /></div>
            <div><label htmlFor="catalog-price" className="mb-2 block text-sm font-semibold text-slate-700">Hourly price · BDT</label><input id="catalog-price" type="number" min="1" max="100000" step="0.01" required className="care-field" value={form.pricePerHour} onChange={(event) => update("pricePerHour", event.target.value)} /></div>
            <div><label htmlFor="catalog-image" className="mb-2 block text-sm font-semibold text-slate-700">Image URL</label><input id="catalog-image" type="url" required className="care-field" value={form.image} onChange={(event) => update("image", event.target.value)} /></div>
          </div>
          <div className="mt-6 flex gap-2"><button type="submit" disabled={busy} className="care-primary flex-1">{busy ? "Saving…" : editingId ? "Save changes" : "Add service"}</button>{editingId ? <button type="button" onClick={reset} className="care-secondary">Cancel edit</button> : null}</div>
        </form>
        <section>
          <div className="mb-4 flex items-end justify-between gap-3"><div><p className="care-kicker">Current catalog</p><h2 className="mt-2 text-xl font-semibold text-slate-900">{services.length} active services</h2></div></div>
          <div className="space-y-3">{services.map((service) => <article key={service._id} className="care-card grid gap-4 p-4 sm:grid-cols-[120px_1fr_auto] sm:items-center"><ServiceImage src={service.image} alt={service.service_name} width={320} height={240} className="h-24 w-full rounded-xl object-cover sm:w-[120px]" /><div><span className="text-xs font-semibold text-blue-700">{service.category}</span><h3 className="mt-1 font-semibold text-slate-900">{service.service_name}</h3><p className="mt-1 text-sm text-slate-600">৳{service.pricePerHour} / hour</p></div><div className="flex gap-2 sm:flex-col"><button type="button" disabled={busy} onClick={() => edit(service)} className="care-secondary min-h-9 px-4 py-2">Edit</button><button type="button" disabled={busy} onClick={() => archive(service._id)} className="inline-flex min-h-9 items-center justify-center gap-1 rounded-full px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"><Archive size={14} aria-hidden="true" />Archive</button></div></article>)}</div>
        </section>
      </div>
    </div>
  );
}
