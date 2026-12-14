export default function StaffWorkspaceHome() {
  return (
    <section className="mx-auto max-w-3xl rounded-2xl border border-care-border bg-white p-6 shadow-sm sm:p-8">
      <p className="text-xs font-semibold uppercase tracking-wider text-care-blue">Staff workspace</p>
      <h1 className="mt-2 text-2xl font-bold text-care-navy">Your account is ready</h1>
      <p className="mt-3 text-sm leading-6 text-care-muted">
        Your role does not currently have a web dashboard. If you are ambulance crew, use the Emergency Care Platform mobile app for crew tools. Contact your administrator if you believe you need a web workspace.
      </p>
    </section>
  );
}
