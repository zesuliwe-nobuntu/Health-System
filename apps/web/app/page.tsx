import Link from "next/link";

export default function Home() {
  return (
    <main className="grid min-h-dvh bg-care-canvas text-care-ink lg:h-dvh lg:min-h-0 lg:grid-cols-2 lg:overflow-hidden">
      {/* The navy panel introduces the platform and its purpose. */}
      <section className="flex flex-col justify-between overflow-y-auto bg-care-navy px-6 py-7 text-white sm:px-10 sm:py-9 lg:min-h-0 lg:px-10 lg:py-7 xl:px-14">
        <Link href="/" className="flex w-fit items-center gap-3 text-sm font-semibold leading-5">
          <span aria-hidden="true" className="grid grid-cols-2 gap-1 text-care-aqua">
            <span className="h-2.5 w-2.5 rounded-sm border border-current" />
            <span className="h-2.5 w-2.5 rounded-sm border border-current" />
            <span className="h-2.5 w-2.5 rounded-sm border border-current" />
            <span className="h-2.5 w-2.5 rounded-sm border border-current" />
          </span>
          <span>Emergency Care<br />Platform</span>
        </Link>

        <div className="my-12 max-w-xl">
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.16em] text-care-aqua">
            Emergency care coordination
          </p>
          <h1 className="text-[2rem] font-bold leading-tight sm:text-[2.25rem] lg:text-[2.5rem]">
            One shared view.<br />Every critical step.
          </h1>
          <p className="mt-5 max-w-lg text-sm leading-6 text-care-lightText sm:text-base sm:leading-7">
            The Emergency Care Platform helps care teams coordinate a response from the first request through dispatch, arrival, and hospital handover.
          </p>
        </div>

        <p className="text-[10px] font-medium uppercase tracking-wider text-care-lightText">
          Call-centre / ambulance / hospital teams
        </p>
      </section>

      {/* The light panel explains the workflow and links staff to their workspace. */}
      <section className="flex min-h-0 flex-col overflow-y-auto bg-care-canvas px-5 py-6 sm:px-8 sm:py-8 lg:px-8 lg:py-5 xl:px-10">
        <header className="flex justify-end">
          <Link
            href="/login"
            className="text-sm font-semibold text-care-navy underline underline-offset-4 hover:text-care-blue"
          >
            Staff sign in
          </Link>
        </header>

        <div className="mx-auto my-auto w-full max-w-lg py-8 sm:py-10 lg:py-0">
          <div className="rounded-2xl border border-care-border bg-white p-6 shadow-sm sm:p-8 lg:p-6 xl:p-7">
            <p className="text-xs font-semibold uppercase tracking-wider text-care-blue">
              About the platform
            </p>
            <h2 className="mt-3 text-2xl font-bold leading-snug text-care-navy lg:mt-2">
              A clearer path through emergency care.
            </h2>
            <p className="mt-4 text-sm leading-6 text-care-muted sm:text-base sm:leading-7 lg:mt-2 lg:text-sm lg:leading-6">
              Teams can share essential case updates, coordinate ambulance dispatch, and prepare hospitals for arrival using one coordinated workspace.
            </p>

            <ol className="mt-6 space-y-4 lg:mt-4 lg:space-y-3">
              <li className="flex gap-3 text-sm leading-6 text-care-ink lg:leading-5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-care-softBlue text-xs font-bold text-care-blue">01</span>
                <span><strong className="text-care-navy">Receive and confirm</strong><br />Capture the request and keep the case visible to the team.</span>
              </li>
              <li className="flex gap-3 text-sm leading-6 text-care-ink lg:leading-5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-care-softBlue text-xs font-bold text-care-blue">02</span>
                <span><strong className="text-care-navy">Coordinate and dispatch</strong><br />Care staff review the case and coordinate the next steps.</span>
              </li>
              <li className="flex gap-3 text-sm leading-6 text-care-ink lg:leading-5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-care-softBlue text-xs font-bold text-care-blue">03</span>
                <span><strong className="text-care-navy">Arrive and hand over</strong><br />Keep the receiving team informed through handover.</span>
              </li>
            </ol>

            <p className="mt-6 border-t border-care-border pt-4 text-xs leading-5 text-care-muted lg:mt-4 lg:pt-3">
              The platform supports human decisions. Care teams review requests; it does not diagnose patients or automatically reroute them.
            </p>

            <Link
              href="/login"
              className="mt-6 inline-flex min-h-11 w-full items-center justify-center rounded-md bg-[#00868B] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#00777C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00868B] focus-visible:ring-offset-2 lg:mt-4"
            >
              Staff sign in
            </Link>
          </div>

          <p className="mt-4 text-center text-xs text-care-muted lg:mt-2">
            For authorized care teams
          </p>
        </div>
      </section>
    </main>
  );
}
