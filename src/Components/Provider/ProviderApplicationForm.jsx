"use client";

import { useMemo, useState } from "react";
import { attachProviderDocument, createProviderDocumentUpload, submitProviderApplication } from "@/actions/server/marketplace";
import { Check, FileUp, LoaderCircle, ShieldCheck } from "lucide-react";
import toast from "react-hot-toast";
import divisionsData from "../../../public/data/division.json";
import locationsData from "../../../public/data/locations.json";

const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function ProviderApplicationForm({ services, initialProfile }) {
  const [headline, setHeadline] = useState(initialProfile?.headline || "");
  const [bio, setBio] = useState(initialProfile?.bio || "");
  const [experienceYears, setExperienceYears] = useState(String(initialProfile?.experienceYears ?? ""));
  const [serviceIds, setServiceIds] = useState(initialProfile?.serviceIds || []);
  const [division, setDivision] = useState(initialProfile?.coverage?.[0]?.division || "");
  const [district, setDistrict] = useState(initialProfile?.coverage?.[0]?.district || "");
  const [city, setCity] = useState(initialProfile?.coverage?.[0]?.city || "");
  const [area, setArea] = useState(initialProfile?.coverage?.[0]?.areas?.[0] || "");
  const [selectedDays, setSelectedDays] = useState(initialProfile?.availability?.map((window) => window.day) || [1, 2, 3, 4, 5]);
  const [startTime, setStartTime] = useState(initialProfile?.availability?.[0]?.startTime || "08:00");
  const [endTime, setEndTime] = useState(initialProfile?.availability?.[0]?.endTime || "17:00");
  const [profile, setProfile] = useState(initialProfile);
  const [docType, setDocType] = useState("identity");
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);

  const districts = useMemo(() => [...new Set(locationsData.filter((entry) => entry.region === division).map((entry) => entry.district))], [division]);
  const cities = useMemo(() => [...new Set(locationsData.filter((entry) => entry.region === division && entry.district === district).map((entry) => entry.city))], [division, district]);
  const areas = useMemo(() => [...new Set(locationsData.filter((entry) => entry.region === division && entry.district === district && entry.city === city).flatMap((entry) => entry.covered_area))], [division, district, city]);

  const toggleService = (id) => setServiceIds((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  const toggleDay = (day) => setSelectedDays((current) => current.includes(day) ? current.filter((value) => value !== day) : [...current, day].sort());

  async function saveApplication(event) {
    event.preventDefault();
    if (!selectedDays.length) return toast.error("Select at least one day of availability");
    setSubmitting(true);
    const result = await submitProviderApplication({
      headline, bio, experienceYears, serviceIds, division, district, city,
      areas: area ? [area] : [],
      availability: selectedDays.map((day) => ({ day, startTime, endTime })),
      blackoutDates: initialProfile?.blackoutDates || [],
    }).catch((error) => ({ success: false, error: error.message }));
    setSubmitting(false);
    if (!result.success) return toast.error(result.error || "Could not submit application");
    setProfile({ ...profile, _id: result.profileId, verificationStatus: "pending_review", headline, bio, experienceYears: Number(experienceYears), serviceIds, coverage: [{ division, district, city, areas: [area] }], availability: selectedDays.map((day) => ({ day, startTime, endTime })), documents: profile?.documents || [] });
    toast.success("Provider profile saved. Add an identity document for review.");
  }

  async function uploadDocument(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const upload = await createProviderDocumentUpload({ fileName: file.name, contentType: file.type, size: file.size, documentType: docType });
      if (!upload.success) throw new Error(upload.error);
      const response = await fetch(upload.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type, "x-amz-server-side-encryption": "AES256" },
        body: file,
      });
      if (!response.ok) throw new Error("Private file upload failed");
      const attached = await attachProviderDocument({ key: upload.key, documentType: docType, fileName: file.name, contentType: file.type });
      if (!attached.success) throw new Error(attached.error);
      setProfile((current) => ({ ...current, documents: [...(current?.documents || []), { documentType: docType, fileName: file.name }] }));
      toast.success("Verification document uploaded privately");
    } catch (error) {
      toast.error(error.message || "Could not upload document");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  const pendingReview = profile?.verificationStatus === "pending_review";
  const verified = profile?.verificationStatus === "verified";

  return (
    <div className="grid gap-7 xl:grid-cols-[1.1fr_.9fr]">
      <form onSubmit={saveApplication} className="care-card flex flex-col gap-6 p-5 sm:p-8">
        {verified ? <div className="rounded-2xl bg-emerald-50 p-4 text-sm font-medium text-emerald-800" role="status">Your provider profile is verified. Availability can be managed from Provider space.</div> : null}
        {initialProfile?.verificationStatus === "rejected" ? <div className="rounded-2xl bg-rose-50 p-4 text-sm leading-6 text-rose-900" role="status"><strong>Operations requested an update.</strong>{initialProfile.reviewNotes ? <p className="mt-1">{initialProfile.reviewNotes}</p> : <p className="mt-1">Review your application details and submit the updated profile for another review.</p>}</div> : null}
        {pendingReview ? <div className="rounded-2xl bg-amber-50 p-4 text-sm leading-6 text-amber-900" role="status">Your application is awaiting review. You can add verification documents below; profile details are locked while review is pending.</div> : null}
        <div><label htmlFor="provider-headline" className="mb-2 block text-sm font-semibold text-slate-700">Profile headline</label><input id="provider-headline" className="care-field" required minLength={5} maxLength={100} value={headline} onChange={(event) => setHeadline(event.target.value)} disabled={pendingReview || verified} placeholder="For example: Patient elderly care support" /></div>
        <div><label htmlFor="provider-bio" className="mb-2 block text-sm font-semibold text-slate-700">About your care experience</label><textarea id="provider-bio" className="care-field min-h-36 resize-y" required minLength={80} maxLength={2000} value={bio} onChange={(event) => setBio(event.target.value)} disabled={pendingReview || verified} placeholder="Share your experience, approach, and the care you provide." /><p className="mt-1 text-xs text-slate-500">At least 80 characters. Do not include private health details about another person.</p></div>
        <div className="grid gap-4 sm:grid-cols-2"><div><label htmlFor="provider-experience" className="mb-2 block text-sm font-semibold text-slate-700">Years of experience</label><input id="provider-experience" type="number" min="0" max="60" required className="care-field" value={experienceYears} onChange={(event) => setExperienceYears(event.target.value)} disabled={pendingReview || verified} /></div><div><span className="mb-2 block text-sm font-semibold text-slate-700">Care services</span><div className="max-h-40 space-y-2 overflow-auto rounded-xl border border-slate-200 p-3">{services.map((service) => <label key={service._id} className="flex items-start gap-3 text-sm text-slate-700"><input type="checkbox" className="mt-1 accent-blue-600" checked={serviceIds.includes(service._id)} disabled={pendingReview || verified} onChange={() => toggleService(service._id)} /><span>{service.service_name}</span></label>)}</div></div></div>
        <div><h2 className="mb-3 text-sm font-semibold text-slate-700">Service coverage</h2><div className="grid gap-3 sm:grid-cols-2"><select aria-label="Division" className="care-field" required value={division} onChange={(event) => { setDivision(event.target.value); setDistrict(""); setCity(""); setArea(""); }} disabled={pendingReview || verified}><option value="">Choose division</option>{divisionsData.map((value) => <option key={value} value={value}>{value}</option>)}</select><select aria-label="District" className="care-field" required value={district} onChange={(event) => { setDistrict(event.target.value); setCity(""); setArea(""); }} disabled={!division || pendingReview || verified}><option value="">Choose district</option>{districts.map((value) => <option key={value} value={value}>{value}</option>)}</select><select aria-label="City" className="care-field" required value={city} onChange={(event) => { setCity(event.target.value); setArea(""); }} disabled={!district || pendingReview || verified}><option value="">Choose city</option>{cities.map((value) => <option key={value} value={value}>{value}</option>)}</select><select aria-label="Covered area" className="care-field" required value={area} onChange={(event) => setArea(event.target.value)} disabled={!city || pendingReview || verified}><option value="">Choose covered area</option>{areas.map((value) => <option key={value} value={value}>{value}</option>)}</select></div><p className="mt-2 text-xs text-slate-500">You can add additional coverage areas after your profile is approved.</p></div>
        <fieldset disabled={pendingReview || verified} className="min-w-0"><legend className="mb-3 text-sm font-semibold text-slate-700">Weekly availability · Bangladesh time</legend><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{days.map((label, day) => <label key={label} className={`flex min-h-10 items-center gap-2 rounded-xl border px-3 text-xs font-medium ${selectedDays.includes(day) ? "border-blue-200 bg-blue-50 text-blue-800" : "border-slate-200 text-slate-600"}`}><input type="checkbox" className="accent-blue-600" checked={selectedDays.includes(day)} onChange={() => toggleDay(day)} />{label}</label>)}</div><div className="mt-3 grid grid-cols-2 gap-3"><label className="text-xs font-semibold text-slate-600">From<input type="time" className="care-field mt-1" value={startTime} onChange={(event) => setStartTime(event.target.value)} /></label><label className="text-xs font-semibold text-slate-600">Until<input type="time" className="care-field mt-1" value={endTime} onChange={(event) => setEndTime(event.target.value)} /></label></div></fieldset>
        {!pendingReview && !verified ? <button disabled={submitting} type="submit" className="care-primary">{submitting ? "Saving profile…" : initialProfile ? "Update application" : "Submit provider application"}</button> : null}
      </form>

      <aside className="space-y-5">
        <section className="care-card p-6 sm:p-7"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#e8f0e7] text-[#315547]"><ShieldCheck size={23} aria-hidden="true" /></span><h2 className="mt-5 text-xl font-semibold text-slate-900">What happens next</h2><ol className="mt-4 space-y-4 text-sm leading-6 text-slate-600"><li className="flex gap-3"><span className="font-bold text-blue-700">1.</span>Share your profile, services, location, and weekly availability.</li><li className="flex gap-3"><span className="font-bold text-blue-700">2.</span>Upload an identity document and any relevant certifications privately.</li><li className="flex gap-3"><span className="font-bold text-blue-700">3.</span>Care.IO operations review your application before your provider profile can be approved.</li></ol></section>
        {pendingReview ? <section className="care-card p-6 sm:p-7"><div className="flex items-start justify-between gap-3"><div><p className="care-kicker">Verification files</p><h2 className="mt-2 text-xl font-semibold text-slate-900">Add your documents</h2></div><FileUp size={20} className="text-blue-700" aria-hidden="true" /></div><p className="mt-3 text-sm leading-6 text-slate-600">PDF, JPEG, or PNG, up to 10 MB. Files use a private bucket and short-lived signed access.</p><label htmlFor="provider-document-type" className="mb-2 mt-5 block text-xs font-semibold text-slate-600">Document type</label><select id="provider-document-type" className="care-field" value={docType} onChange={(event) => setDocType(event.target.value)}><option value="identity">Identity document</option><option value="certification">Care certification</option><option value="reference">Professional reference</option></select><label htmlFor="provider-document" className={`care-secondary mt-3 w-full cursor-pointer ${uploading ? "opacity-60" : ""}`}>{uploading ? <><LoaderCircle size={16} className="mr-2 animate-spin" />Uploading privately…</> : "Choose a file"}<input id="provider-document" type="file" accept="application/pdf,image/jpeg,image/png" className="sr-only" disabled={uploading} onChange={uploadDocument} /></label><ul className="mt-4 space-y-2">{(profile?.documents || []).map((document, index) => <li key={`${document.fileName}-${index}`} className="flex items-center gap-2 text-xs text-slate-600"><Check size={14} className="text-emerald-700" aria-hidden="true" />{document.documentType}: {document.fileName}</li>)}</ul></section> : null}
      </aside>
    </div>
  );
}
