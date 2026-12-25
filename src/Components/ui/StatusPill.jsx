const palettes = {
  paid: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  verified: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  completed: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  accepted: "bg-blue-50 text-blue-800 ring-blue-200",
  requested: "bg-blue-50 text-blue-800 ring-blue-200",
  pending: "bg-amber-50 text-amber-800 ring-amber-200",
  pending_payment: "bg-amber-50 text-amber-800 ring-amber-200",
  unpaid: "bg-amber-50 text-amber-800 ring-amber-200",
  rejected: "bg-rose-50 text-rose-800 ring-rose-200",
  cancelled: "bg-slate-100 text-slate-700 ring-slate-200",
  declined: "bg-rose-50 text-rose-800 ring-rose-200",
  in_progress: "bg-indigo-50 text-indigo-800 ring-indigo-200",
  disputed: "bg-rose-50 text-rose-800 ring-rose-200",
  processing: "bg-indigo-50 text-indigo-800 ring-indigo-200",
};

export default function StatusPill({ status }) {
  const value = String(status || "unknown").toLowerCase();
  const label = value.replaceAll("_", " ");
  return (
    <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold capitalize ring-1 ring-inset ${palettes[value] || "bg-slate-100 text-slate-700 ring-slate-200"}`}>
      {label}
    </span>
  );
}
