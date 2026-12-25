"use client";

import { useMemo, useState, useTransition } from "react";
import { useSession } from "next-auth/react";
import { MapPin, Pencil, Plus, Trash2, UserRound } from "lucide-react";
import toast from "react-hot-toast";
import divisions from "../../../public/data/division.json";
import locations from "../../../public/data/locations.json";
import { updateCustomerProfile } from "@/actions/server/marketplace";
import PageHeading from "@/Components/ui/PageHeading";

const blankAddress = { label: "", division: "", district: "", city: "", area: "" };

export default function AccountSettings({ initialProfile }) {
  const { update } = useSession();
  const [name, setName] = useState(initialProfile.name || "");
  const [contact, setContact] = useState(initialProfile.contact || "");
  const [addresses, setAddresses] = useState(initialProfile.savedAddresses || []);
  const [draft, setDraft] = useState(blankAddress);
  const [editingId, setEditingId] = useState(null);
  const [busy, startTransition] = useTransition();

  const districts = useMemo(() => [...new Set(locations.filter((entry) => entry.region === draft.division).map((entry) => entry.district))], [draft.division]);
  const cities = useMemo(() => [...new Set(locations.filter((entry) => entry.region === draft.division && entry.district === draft.district).map((entry) => entry.city))], [draft.division, draft.district]);
  const areas = useMemo(() => [...new Set(locations.filter((entry) => entry.region === draft.division && entry.district === draft.district && entry.city === draft.city).flatMap((entry) => entry.covered_area))], [draft.division, draft.district, draft.city]);

  function addAddress(event) {
    event.preventDefault();
    if (!draft.label || !draft.division || !draft.district || !draft.city || !draft.area) {
      toast.error("Complete the saved location first");
      return;
    }
    const value = { ...draft, ...(editingId ? { id: editingId } : {}) };
    setAddresses((current) => editingId ? current.map((address) => address.id === editingId ? value : address) : [...current, value]);
    setDraft(blankAddress);
    setEditingId(null);
  }

  function editAddress(address) {
    setEditingId(address.id);
    setDraft({ label: address.label, division: address.division, district: address.district, city: address.city, area: address.area });
  }

  function saveProfile() {
    startTransition(async () => {
      const result = await updateCustomerProfile({ name, contact, savedAddresses: addresses });
      if (!result.success) return toast.error(result.error || "Could not save your account");
      setAddresses(result.savedAddresses || addresses);
      await update();
      toast.success("Account details saved");
    });
  }

  return (
    <div className="care-container py-10 sm:py-14">
      <PageHeading eyebrow="Your Care.IO account" title="Your details, in one place." description="Keep your contact information current and save the places where your family needs care." />
      <div className="grid gap-6 xl:grid-cols-[.85fr_1.15fr]">
        <form onSubmit={(event) => { event.preventDefault(); saveProfile(); }} className="care-card h-fit p-5 sm:p-7">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-blue-50 text-blue-700"><UserRound size={21} aria-hidden="true" /></span>
          <h2 className="mt-4 text-xl font-semibold text-slate-900">Contact details</h2>
          <label htmlFor="account-name" className="mb-2 mt-5 block text-sm font-semibold text-slate-700">Full name</label>
          <input id="account-name" className="care-field" autoComplete="name" required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} />
          <label htmlFor="account-email" className="mb-2 mt-4 block text-sm font-semibold text-slate-700">Email</label>
          <input id="account-email" className="care-field bg-slate-50" value={initialProfile.email} readOnly />
          <p className="mt-1 text-xs text-slate-500">Email is used for sign-in and booking receipts.</p>
          <label htmlFor="account-contact" className="mb-2 mt-4 block text-sm font-semibold text-slate-700">Contact number</label>
          <input id="account-contact" className="care-field" type="tel" autoComplete="tel" required minLength={7} maxLength={30} value={contact} onChange={(event) => setContact(event.target.value)} placeholder="01XXXXXXXXX" />
          <button type="submit" disabled={busy} className="care-primary mt-6 w-full">{busy ? "Saving…" : "Save account details"}</button>
        </form>

        <section className="care-card p-5 sm:p-7">
          <div className="flex items-start gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#f7f2e8] text-[#75552f]"><MapPin size={20} aria-hidden="true" /></span><div><h2 className="text-xl font-semibold text-slate-900">Saved care locations</h2><p className="mt-1 text-sm leading-6 text-slate-600">Save up to ten covered locations for quicker booking.</p></div></div>
          {addresses.length ? <ul className="mt-5 space-y-2">{addresses.map((address) => <li key={address.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 p-4"><div><p className="font-semibold text-slate-900">{address.label}</p><p className="mt-1 text-sm text-slate-600">{address.area}, {address.city}, {address.district}</p></div><div className="flex gap-1"><button type="button" onClick={() => editAddress(address)} className="grid h-10 w-10 place-items-center rounded-full text-blue-700 hover:bg-blue-50" aria-label={`Edit ${address.label}`}><Pencil size={16} /></button><button type="button" onClick={() => setAddresses((current) => current.filter((item) => item.id !== address.id))} className="grid h-10 w-10 place-items-center rounded-full text-rose-700 hover:bg-rose-50" aria-label={`Remove ${address.label}`}><Trash2 size={16} /></button></div></li>)}</ul> : <p className="mt-5 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">No saved locations yet.</p>}
          <form onSubmit={addAddress} className="mt-6 rounded-2xl bg-slate-50 p-4 sm:p-5">
            <h3 className="font-semibold text-slate-900">{editingId ? "Edit saved location" : "Add a location"}</h3>
            <label htmlFor="address-label" className="mb-2 mt-4 block text-xs font-semibold text-slate-600">Location label</label>
            <input id="address-label" className="care-field" required maxLength={50} value={draft.label} onChange={(event) => setDraft({ ...draft, label: event.target.value })} placeholder="Home, parents, or another name" />
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <select aria-label="Division" className="care-field" required value={draft.division} onChange={(event) => setDraft({ ...draft, division: event.target.value, district: "", city: "", area: "" })}><option value="">Choose division</option>{divisions.map((value) => <option key={value} value={value}>{value}</option>)}</select>
              <select aria-label="District" className="care-field" required disabled={!draft.division} value={draft.district} onChange={(event) => setDraft({ ...draft, district: event.target.value, city: "", area: "" })}><option value="">Choose district</option>{districts.map((value) => <option key={value} value={value}>{value}</option>)}</select>
              <select aria-label="City" className="care-field" required disabled={!draft.district} value={draft.city} onChange={(event) => setDraft({ ...draft, city: event.target.value, area: "" })}><option value="">Choose city</option>{cities.map((value) => <option key={value} value={value}>{value}</option>)}</select>
              <select aria-label="Area" className="care-field" required disabled={!draft.city} value={draft.area} onChange={(event) => setDraft({ ...draft, area: event.target.value })}><option value="">Choose area</option>{areas.map((value) => <option key={value} value={value}>{value}</option>)}</select>
            </div>
            <div className="mt-3 flex flex-wrap gap-2"><button type="submit" disabled={addresses.length >= 10 && !editingId} className="care-secondary gap-2"><Plus size={16} aria-hidden="true" />{editingId ? "Update location" : "Add location"}</button>{editingId ? <button type="button" className="care-secondary" onClick={() => { setEditingId(null); setDraft(blankAddress); }}>Stop editing</button> : null}</div>
          </form>
          <button type="button" disabled={busy} onClick={saveProfile} className="care-primary mt-4 w-full">Save saved locations</button>
        </section>
      </div>
    </div>
  );
}
