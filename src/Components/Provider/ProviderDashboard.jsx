"use client";

import { useState, useTransition } from "react";
import { Bell, CalendarDays, Clock3, MapPin, Save, ShieldCheck } from "lucide-react";
import toast from "react-hot-toast";
import { markMyNotificationRead, transitionProviderBooking, updateProviderAvailability } from "@/actions/server/marketplace";
import PageHeading from "@/Components/ui/PageHeading";
import StatusPill from "@/Components/ui/StatusPill";

const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatDate(value) {
  if (!value) return "Time to be confirmed";
  return new Intl.DateTimeFormat("en-BD", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" }).format(new Date(value));
}

export default function ProviderDashboard({ initialData }) {
  const [data, setData] = useState(initialData);
  const [availability, setAvailability] = useState(initialData.profile?.availability || []);
  const [blackoutDates, setBlackoutDates] = useState(initialData.profile?.blackoutDates || []);
  const [newBlackout, setNewBlackout] = useState("");
  const [busy, startTransition] = useTransition();

  function toggleDay(day) {
    const existing = availability.find((window) => window.day === day);
    if (existing) setAvailability((current) => current.filter((window) => window.day !== day));
    else setAvailability((current) => [...current, { day, startTime: "08:00", endTime: "17:00" }].sort((a, b) => a.day - b.day));
  }

  function setWindow(day, key, value) {
    setAvailability((current) => current.map((window) => window.day === day ? { ...window, [key]: value } : window));
  }

  function saveAvailability() {
    startTransition(async () => {
      const result = await updateProviderAvailability({ availability, blackoutDates });
      if (!result.success) toast.error(result.error || "Could not update availability");
      else toast.success("Availability updated");
    });
  }

  function updateBooking(orderId, status) {
    startTransition(async () => {
      const result = await transitionProviderBooking(orderId, status);
      if (!result.success) return toast.error(result.error || "Could not update booking");
      setData((current) => ({ ...current, bookings: status === "declined" ? current.bookings.filter((booking) => booking._id !== orderId) : current.bookings.map((booking) => booking._id === orderId ? { ...booking, status } : booking) }));
      toast.success(`Booking marked ${status.replaceAll("_", " ")}`);
    });
  }

  function markRead(notificationId) {
    startTransition(async () => {
      await markMyNotificationRead(notificationId);
      setData((current) => ({ ...current, notifications: current.notifications.map((item) => item._id === notificationId ? { ...item, readAt: new Date().toISOString() } : item) }));
    });
  }

  return (
    <div className="care-container py-10 sm:py-14">
      <PageHeading eyebrow="Provider space" title={`Welcome, ${data.profile?.displayName || "caregiver"}.`} description="Manage the times you’re available and keep your assigned bookings moving." action={<span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-800"><ShieldCheck size={16} aria-hidden="true" /> Verified provider</span>} />
      <div className="mb-8 grid gap-3 sm:grid-cols-3">
        <div className="care-card p-5"><p className="text-sm text-slate-500">Assigned bookings</p><p className="mt-2 text-3xl font-semibold text-slate-900">{data.bookings.length}</p></div>
        <div className="care-card p-5"><p className="text-sm text-slate-500">Needs your response</p><p className="mt-2 text-3xl font-semibold text-slate-900">{data.bookings.filter((booking) => booking.status === "requested").length}</p></div>
        <div className="care-card p-5"><p className="text-sm text-slate-500">Upcoming care</p><p className="mt-2 text-3xl font-semibold text-slate-900">{data.bookings.filter((booking) => ["accepted", "requested"].includes(booking.status)).length}</p></div>
      </div>

      <section className="care-card mb-7 p-5" aria-labelledby="provider-updates-title"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-700"><Bell size={18} aria-hidden="true" /></span><div><h2 id="provider-updates-title" className="font-semibold text-slate-900">Provider updates</h2><p className="text-xs text-slate-500">Assignment and booking notices</p></div></div>{data.notifications?.length ? <ul className="mt-3 divide-y divide-slate-100">{data.notifications.map((notification) => <li key={notification._id} className="flex items-start justify-between gap-4 py-3 text-sm"><span className={notification.readAt ? "text-slate-500" : "font-medium text-slate-800"}>{notification.message}</span>{!notification.readAt ? <button type="button" disabled={busy} onClick={() => markRead(notification._id)} className="shrink-0 text-xs font-semibold text-blue-700">Mark read</button> : null}</li>)}</ul> : <p className="mt-3 text-sm text-slate-500">No recent assignment updates.</p>}</section>

      <div className="grid gap-6 xl:grid-cols-[.9fr_1.1fr]">
        <section className="care-card p-5 sm:p-7">
          <div className="flex items-start justify-between gap-4"><div><p className="care-kicker">Your schedule</p><h2 className="mt-2 text-xl font-semibold text-slate-900">Weekly availability</h2><p className="mt-1 text-sm text-slate-500">All times are Bangladesh time.</p></div><CalendarDays className="text-blue-700" aria-hidden="true" /></div>
          <div className="mt-5 space-y-2">
            {dayNames.map((label, day) => {
              const window = availability.find((entry) => entry.day === day);
              return <div key={label} className={`grid gap-3 rounded-xl border p-3 sm:grid-cols-[80px_1fr_1fr] sm:items-center ${window ? "border-blue-100 bg-blue-50/50" : "border-slate-100"}`}><label className="flex items-center gap-2 text-sm font-semibold text-slate-700"><input type="checkbox" checked={Boolean(window)} onChange={() => toggleDay(day)} className="accent-blue-600" />{label}</label>{window ? <><input aria-label={`${label} start time`} type="time" className="care-field min-h-10 py-2" value={window.startTime} onChange={(event) => setWindow(day, "startTime", event.target.value)} /><input aria-label={`${label} end time`} type="time" className="care-field min-h-10 py-2" value={window.endTime} onChange={(event) => setWindow(day, "endTime", event.target.value)} /></> : <span className="text-xs text-slate-400 sm:col-span-2">Unavailable</span>}</div>;
            })}
          </div>
          <div className="mt-5"><label htmlFor="blackout-date" className="mb-2 block text-xs font-semibold text-slate-600">Add a date you’re unavailable</label><div className="flex gap-2"><input id="blackout-date" type="date" className="care-field" value={newBlackout} onChange={(event) => setNewBlackout(event.target.value)} /><button type="button" className="care-secondary shrink-0" onClick={() => { if (newBlackout && !blackoutDates.includes(newBlackout)) setBlackoutDates((current) => [...current, newBlackout].sort()); setNewBlackout(""); }}>Add date</button></div><div className="mt-2 flex flex-wrap gap-2">{blackoutDates.map((date) => <button key={date} type="button" onClick={() => setBlackoutDates((current) => current.filter((value) => value !== date))} className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-900" aria-label={`Remove unavailable date ${date}`}>{date} ×</button>)}</div></div>
          <button type="button" disabled={busy} onClick={saveAvailability} className="care-primary mt-6 w-full gap-2"><Save size={16} aria-hidden="true" />{busy ? "Saving…" : "Save availability"}</button>
        </section>

        <section>
          <div className="mb-4 flex items-end justify-between gap-3"><div><p className="care-kicker">Assigned to you</p><h2 className="mt-2 text-xl font-semibold text-slate-900">Your bookings</h2></div><span className="text-sm text-slate-500">{data.bookings.length} total</span></div>
          {data.bookings.length ? <div className="space-y-3">{data.bookings.map((booking) => <article key={booking._id} className="care-card p-5 sm:p-6"><div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div><p className="text-xs font-semibold text-slate-500">Booking {booking._id.slice(-6).toUpperCase()}</p><h3 className="mt-1 text-lg font-semibold text-slate-900">{booking.service_name}</h3></div><StatusPill status={booking.status} /></div><div className="mt-4 grid gap-2 text-sm text-slate-600 sm:grid-cols-2"><span className="inline-flex items-center gap-2"><CalendarDays size={15} aria-hidden="true" />{formatDate(booking.scheduledAt)}</span><span className="inline-flex items-center gap-2"><Clock3 size={15} aria-hidden="true" />{booking.duration} hours · ৳{booking.price}</span><span className="inline-flex items-center gap-2 sm:col-span-2"><MapPin size={15} aria-hidden="true" />{booking.area}, {booking.city}, {booking.district}</span></div>{booking.status === "requested" ? <div className="mt-5 flex gap-2"><button type="button" disabled={busy} onClick={() => updateBooking(booking._id, "accepted")} className="care-primary">Accept booking</button><button type="button" disabled={busy} onClick={() => updateBooking(booking._id, "declined")} className="care-secondary">Decline</button></div> : null}{booking.status === "accepted" ? <button type="button" disabled={busy} onClick={() => updateBooking(booking._id, "in_progress")} className="care-primary mt-5">Start care</button> : null}{booking.status === "in_progress" ? <button type="button" disabled={busy} onClick={() => updateBooking(booking._id, "completed")} className="care-primary mt-5">Mark complete</button> : null}</article>)}</div> : <div className="care-card p-8 text-sm leading-6 text-slate-600">No bookings have been assigned yet. Keep your service areas and availability up to date so operations can find a match.</div>}
        </section>
      </div>
    </div>
  );
}
