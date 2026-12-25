export default function PageHeading({ eyebrow, title, description, action }) {
  return (
    <div className="mb-8 flex flex-col gap-5 border-b border-slate-200 pb-7 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-3xl">
        {eyebrow ? <p className="care-kicker mb-3">{eyebrow}</p> : null}
        <h1 className="care-title">{title}</h1>
        {description ? <p className="care-copy mt-3 max-w-2xl">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
