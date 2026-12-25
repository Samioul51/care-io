"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Bell, CalendarDays, Clock3, MapPin, Search, Star, X } from "lucide-react";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import { cancelOrder, getOrders } from "@/actions/server/order";
import { getMyNotifications, markMyNotificationRead, reportBookingIssue, submitBookingReview } from "@/actions/server/marketplace";
import Loading from "@/Components/Loading/Loading";
import PageHeading from "@/Components/ui/PageHeading";
import StatusPill from "@/Components/ui/StatusPill";
import EmptyState from "@/Components/ui/EmptyState";

const activeStatuses = ["pending_payment", "requested", "accepted", "in_progress"];
const reportableStatuses = ["requested", "accepted", "in_progress", "completed"];
const formatDate = (value) => value
  ? new Intl.DateTimeFormat("en-BD", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" }).format(new Date(value))
  : "Date not set";

export default function MyBookings() {
  const { data: session, status } = useSession();
  const [orders, setOrders] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [issueMessage, setIssueMessage] = useState("");
  const [busy, startTransition] = useTransition();
  const cancelDialog = useRef(null);
  const detailsDialog = useRef(null);
  const reviewDialog = useRef(null);
  const issueDialog = useRef(null);

  async function loadOrders() {
    try {
      setLoading(true);
      setError("");
      const result = await getOrders();
      setOrders(Array.isArray(result) ? result : []);
    } catch (loadError) {
      console.error("Failed to load bookings", loadError);
      setError("Your bookings could not be loaded. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function loadNotifications() {
    try {
      const result = await getMyNotifications(8);
      setNotifications(Array.isArray(result) ? result : []);
    } catch (loadError) {
      console.error("Failed to load account updates", loadError);
    }
  }

  useEffect(() => {
    if (status === "loading") return;
    if (!session?.user?.email) { setLoading(false); return; }
    loadOrders();
    loadNotifications();
  }, [status, session?.user?.email]);

  const visibleOrders = useMemo(() => orders.filter((order) => {
    const matchesFilter = filter === "all" || order.status === filter || (filter === "active" && activeStatuses.includes(order.status));
    const matchesQuery = `${order.service_name} ${order.city} ${order.area}`.toLowerCase().includes(query.toLowerCase());
    return matchesFilter && matchesQuery;
  }), [orders, filter, query]);

  function requestCancel(order) { setSelected(order); cancelDialog.current?.showModal(); }
  function view(order) { setSelected(order); detailsDialog.current?.showModal(); }
  function review(order) { setSelected(order); setRating(5); setComment(""); reviewDialog.current?.showModal(); }
  function reportIssue(order) { setSelected(order); setIssueMessage(""); issueDialog.current?.showModal(); }

  function confirmCancel() {
    if (!selected) return;
    startTransition(async () => {
      const result = await cancelOrder(selected._id);
      if (!result.success) toast.error(result.error || "Could not cancel booking");
      else {
        setOrders((current) => current.map((order) => order._id === selected._id ? { ...order, status: "cancelled" } : order));
        toast.success("Booking cancelled");
      }
      cancelDialog.current?.close();
    });
  }

  function submitReview(event) {
    event.preventDefault();
    if (!selected) return;
    startTransition(async () => {
      const result = await submitBookingReview({ bookingId: selected._id, rating, comment });
      if (!result.success) return toast.error(result.error || "Could not submit review");
      setOrders((current) => current.map((order) => order._id === selected._id ? { ...order, hasReview: true } : order));
      reviewDialog.current?.close();
      toast.success("Thanks for sharing your experience");
    });
  }

  function submitIssue(event) {
    event.preventDefault();
    if (!selected) return;
    startTransition(async () => {
      const result = await reportBookingIssue({ bookingId: selected._id, message: issueMessage });
      if (!result.success) return toast.error(result.error || "Could not send your report");
      setOrders((current) => current.map((order) => order._id === selected._id ? { ...order, status: "disputed" } : order));
      issueDialog.current?.close();
      toast.success("Your issue was sent to Care.IO operations");
      loadNotifications();
    });
  }

  function markRead(notification) {
    startTransition(async () => {
      await markMyNotificationRead(notification._id);
      setNotifications((current) => current.map((item) => item._id === notification._id ? { ...item, readAt: new Date().toISOString() } : item));
    });
  }

  if (loading || status === "loading") return <div className="care-container flex min-h-[60vh] items-center justify-center"><Loading /></div>;
  if (error) return <section className="care-container py-20"><div className="care-card mx-auto max-w-xl p-8 text-center"><h1 className="text-2xl font-semibold text-slate-900">We hit a snag</h1><p className="mt-2 text-sm text-slate-600" role="alert">{error}</p><button type="button" onClick={loadOrders} className="care-primary mt-5">Try again</button></div></section>;

  return (
    <div className="care-container py-10 sm:py-14">
      <PageHeading eyebrow="Your Care.IO account" title="My bookings" description="Review upcoming care, payment status, and completed bookings in one place." action={<Link href="/services" className="care-primary">Find another service</Link>} />
      <div className="mb-7 grid gap-3 sm:grid-cols-3">
        <div className="care-card p-5"><p className="text-sm text-slate-500">All bookings</p><p className="mt-2 text-3xl font-semibold text-slate-900">{orders.length}</p></div>
        <div className="care-card p-5"><p className="text-sm text-slate-500">Upcoming / in progress</p><p className="mt-2 text-3xl font-semibold text-slate-900">{orders.filter((order) => activeStatuses.includes(order.status)).length}</p></div>
        <div className="care-card p-5"><p className="text-sm text-slate-500">Completed</p><p className="mt-2 text-3xl font-semibold text-slate-900">{orders.filter((order) => order.status === "completed").length}</p></div>
      </div>

      <section aria-labelledby="booking-updates-title" className="care-card mb-6 p-5">
        <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-700"><Bell size={18} aria-hidden="true" /></span><div><h2 id="booking-updates-title" className="font-semibold text-slate-900">Booking updates</h2><p className="text-xs text-slate-500">Recent messages from Care.IO operations</p></div></div>
        {notifications.length ? <ul className="mt-4 divide-y divide-slate-100">{notifications.map((notification) => <li key={notification._id} className={`flex items-start justify-between gap-4 py-3 text-sm ${notification.readAt ? "text-slate-500" : "font-medium text-slate-800"}`}><span>{notification.message}</span>{!notification.readAt ? <button type="button" disabled={busy} onClick={() => markRead(notification)} className="shrink-0 text-xs font-semibold text-blue-700 hover:text-blue-900">Mark read</button> : null}</li>)}</ul> : <p className="mt-4 text-sm text-slate-500">No new booking updates.</p>}
      </section>

      <div className="care-card mb-6 grid gap-4 p-4 sm:grid-cols-[1fr_auto] sm:items-center sm:p-5">
        <label className="relative block"><span className="sr-only">Search bookings</span><Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" /><input className="care-field pl-11" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search service or location" /></label>
        <div className="flex flex-wrap gap-2" aria-label="Filter bookings">{[["all", "All"], ["active", "Upcoming"], ["completed", "Completed"], ["cancelled", "Cancelled"], ["disputed", "Needs support"]].map(([value, label]) => <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)} className={`rounded-full px-4 py-2 text-sm font-semibold ${filter === value ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>{label}</button>)}</div>
      </div>

      {visibleOrders.length ? <div className="space-y-4">{visibleOrders.map((order) => <article key={order._id} className="care-card p-5 sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"><div><p className="text-xs font-semibold text-slate-500">Booking {order._id.slice(-6).toUpperCase()}</p><h2 className="mt-1 text-xl font-semibold text-slate-900">{order.service_name}</h2></div><div className="flex flex-wrap gap-2"><StatusPill status={order.status} /><StatusPill status={order.paymentStatus || "legacy"} /></div></div>
        <div className="mt-5 grid gap-3 border-y border-slate-100 py-4 text-sm text-slate-600 sm:grid-cols-2 xl:grid-cols-4"><p className="inline-flex items-center gap-2"><CalendarDays size={16} className="text-blue-600" aria-hidden="true" />{formatDate(order.scheduledAt)}</p><p className="inline-flex items-center gap-2"><Clock3 size={16} className="text-blue-600" aria-hidden="true" />{order.duration} hours · ৳{order.price}</p><p className="inline-flex items-center gap-2 sm:col-span-2"><MapPin size={16} className="text-blue-600" aria-hidden="true" />{order.area}, {order.city}, {order.district}</p></div>
        <div className="mt-4 flex flex-wrap gap-2"><button type="button" className="care-secondary" onClick={() => view(order)}>View details</button>{["pending", "checkout_failed", "payment_failed", "payment_expired"].includes(order.status) && !["paid", "processing"].includes(order.paymentStatus) ? <button type="button" className="rounded-full px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50" onClick={() => requestCancel(order)}>Cancel booking</button> : null}{order.status === "completed" && !order.hasReview ? <button type="button" className="care-primary gap-2" onClick={() => review(order)}><Star size={15} aria-hidden="true" />Leave a review</button> : null}{order.paymentStatus === "paid" && reportableStatuses.includes(order.status) ? <button type="button" className="rounded-full px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50" onClick={() => reportIssue(order)}>Report a booking issue</button> : null}{order.hasReview ? <span className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-emerald-800"><Star size={14} fill="currentColor" aria-hidden="true" />Review submitted</span> : null}</div>
      </article>)}</div> : <EmptyState title={orders.length ? "No bookings match" : "Your care bookings will appear here"} description={orders.length ? "Try another status or search term." : "Explore available services and choose the support that fits your family."} actionLabel={orders.length ? "Browse services" : "Browse services"} href="/services" />}

      <dialog ref={cancelDialog} className="modal modal-bottom sm:modal-middle" aria-labelledby="cancel-title"><div className="modal-box rounded-3xl"><button type="button" onClick={() => cancelDialog.current?.close()} className="btn btn-ghost btn-sm btn-circle absolute right-3 top-3" aria-label="Close cancellation dialog"><X size={17} /></button><p className="care-kicker">Booking action</p><h2 id="cancel-title" className="mt-2 text-2xl font-semibold text-slate-900">Cancel this booking?</h2><p className="mt-3 text-sm leading-6 text-slate-600">This action is available only for unpaid legacy pending bookings. Paid bookings require a separate support and refund process.</p><div className="modal-action"><button type="button" onClick={() => cancelDialog.current?.close()} className="care-secondary">Keep booking</button><button type="button" disabled={busy} onClick={confirmCancel} className="care-primary bg-rose-700 hover:bg-rose-800">{busy ? "Cancelling…" : "Confirm cancellation"}</button></div></div></dialog>

      <dialog ref={detailsDialog} className="modal modal-bottom sm:modal-middle" aria-labelledby="booking-details-title"><div className="modal-box rounded-3xl"><button type="button" onClick={() => detailsDialog.current?.close()} className="btn btn-ghost btn-sm btn-circle absolute right-3 top-3" aria-label="Close booking details"><X size={17} /></button>{selected ? <><p className="care-kicker">Booking details</p><h2 id="booking-details-title" className="mt-2 text-2xl font-semibold text-slate-900">{selected.service_name}</h2><div className="mt-5 grid gap-3 text-sm text-slate-700"><p><strong>Care time:</strong> {formatDate(selected.scheduledAt)}</p><p><strong>Duration:</strong> {selected.duration} hours</p><p><strong>Total:</strong> ৳{selected.price} BDT</p><p><strong>Location:</strong> {selected.area}, {selected.city}, {selected.district}, {selected.division}</p><p className="flex items-center gap-2"><strong>Booking status:</strong><StatusPill status={selected.status} /></p><p className="flex items-center gap-2"><strong>Payment:</strong><StatusPill status={selected.paymentStatus || "legacy"} /></p><p><strong>Created:</strong> {formatDate(selected.createdAt)}</p></div><div className="modal-action"><button type="button" className="care-secondary" onClick={() => detailsDialog.current?.close()}>Close</button></div></> : null}</div></dialog>

      <dialog ref={reviewDialog} className="modal modal-bottom sm:modal-middle" aria-labelledby="review-title"><form onSubmit={submitReview} className="modal-box rounded-3xl"><button type="button" onClick={() => reviewDialog.current?.close()} className="btn btn-ghost btn-sm btn-circle absolute right-3 top-3" aria-label="Close review form"><X size={17} /></button><p className="care-kicker">Completed booking</p><h2 id="review-title" className="mt-2 text-2xl font-semibold text-slate-900">Share your experience</h2><label htmlFor="review-rating" className="mb-2 mt-5 block text-sm font-semibold text-slate-700">Rating</label><select id="review-rating" className="care-field" value={rating} onChange={(event) => setRating(Number(event.target.value))}>{[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} out of 5</option>)}</select><label htmlFor="review-comment" className="mb-2 mt-4 block text-sm font-semibold text-slate-700">Your review</label><textarea id="review-comment" required minLength={10} maxLength={1200} className="care-field min-h-32 resize-y" value={comment} onChange={(event) => setComment(event.target.value)} placeholder="What should another family know about your experience?" /><div className="modal-action"><button type="button" className="care-secondary" onClick={() => reviewDialog.current?.close()}>Cancel</button><button type="submit" disabled={busy} className="care-primary">{busy ? "Submitting…" : "Submit review"}</button></div></form></dialog>

      <dialog ref={issueDialog} className="modal modal-bottom sm:modal-middle" aria-labelledby="issue-title"><form onSubmit={submitIssue} className="modal-box rounded-3xl"><button type="button" onClick={() => issueDialog.current?.close()} className="btn btn-ghost btn-sm btn-circle absolute right-3 top-3" aria-label="Close issue form"><X size={17} /></button><p className="care-kicker">Care.IO support</p><h2 id="issue-title" className="mt-2 text-2xl font-semibold text-slate-900">Tell us what happened</h2><p className="mt-2 text-sm leading-6 text-slate-600">Operations will review your booking and send an update to your account. The sandbox does not process refunds automatically.</p><label htmlFor="issue-message" className="mb-2 mt-5 block text-sm font-semibold text-slate-700">Booking issue</label><textarea id="issue-message" required minLength={10} maxLength={1500} className="care-field min-h-32 resize-y" value={issueMessage} onChange={(event) => setIssueMessage(event.target.value)} placeholder="Describe the issue and what help you need." /><div className="modal-action"><button type="button" className="care-secondary" onClick={() => issueDialog.current?.close()}>Cancel</button><button type="submit" disabled={busy} className="care-primary">{busy ? "Sending…" : "Send to operations"}</button></div></form></dialog>
    </div>
  );
}
