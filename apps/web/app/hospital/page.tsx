export default function HospitalWorkspace() {
  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-care-blue">Hospital coordination</p>
        <h1 className="mt-2 text-2xl font-bold text-care-navy sm:text-3xl">Hospital workspace</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-care-muted">
          A shared place for authorized hospital teams to prepare for arrivals and coordinate handover.
        </p>
      </header>

      <section className="rounded-2xl border border-care-border bg-white p-5 shadow-sm sm:p-7" aria-labelledby="feed-heading">
        <div className="flex items-start gap-4">
          <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-care-softBlue text-lg text-care-blue">i</span>
          <div>
            <h2 id="feed-heading" className="text-base font-semibold text-care-navy">Incoming case feed is not connected yet</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-care-muted">
              The current API provides hospital, ward, bed, and readiness records, but does not yet provide a hospital-scoped incoming-case list. This screen will show human-reviewed pre-alerts and handover updates when that feed is available.
            </p>
            <p className="mt-3 text-xs leading-5 text-care-muted">No patient cases are being simulated or automatically assigned here.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
