import Link from "next/link";

export default function EmptyState({ title, description, actionLabel, href }) {
  return (
    <div className="care-card flex min-h-64 flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-[#e8f0e7] text-2xl text-[#315547]" aria-hidden="true">
        ✳
      </div>
      <h2 className="text-xl font-semibold text-slate-900">{title}</h2>
      <p className="mt-2 max-w-md text-sm leading-6 text-slate-600">{description}</p>
      {href && actionLabel ? <Link href={href} className="care-primary mt-6">{actionLabel}</Link> : null}
    </div>
  );
}
