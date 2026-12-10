import Link from "next/link";
import { RequestHelpForm } from "../../components/forms/RequestHelpForm";

export default function RequestHelpPage() {
  return (
    <main className="min-h-dvh bg-care-canvas text-care-ink">
      <header className="border-b border-care-border bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <Link href="/" className="flex items-center gap-3 text-sm font-bold text-care-navy">
            <span aria-hidden="true" className="grid grid-cols-2 gap-1 text-care-blue">
              <span className="h-2.5 w-2.5 rounded-sm border border-current" />
              <span className="h-2.5 w-2.5 rounded-sm border border-current" />
              <span className="h-2.5 w-2.5 rounded-sm border border-current" />
              <span className="h-2.5 w-2.5 rounded-sm border border-current" />
            </span>
            Emergency Care Platform
          </Link>
          <span className="hidden text-xs font-medium text-care-muted sm:block">Emergency support</span>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-8 sm:px-8 sm:py-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-12 lg:py-14">
        <section className="lg:sticky lg:top-10 lg:self-start">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-care-blue hover:text-care-navy"
          >
            <span aria-hidden="true">←</span> Back to home
          </Link>

          <p className="mt-10 text-xs font-semibold uppercase tracking-[0.14em] text-care-blue">
            Patient request
          </p>
          <h1 className="mt-3 text-3xl font-bold leading-tight text-care-navy sm:text-4xl">
            Tell us where help is needed.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-6 text-care-muted sm:text-base">
            Share what you can. A person on the care team reviews your request and decides what happens next.
          </p>

          <div className="mt-7 rounded-xl border border-care-border bg-white p-5">
            <p className="flex items-center gap-2 text-sm font-semibold text-care-navy">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-care-softBlue text-care-blue" aria-hidden="true">✓</span>
              No account or medical aid needed
            </p>
            <p className="mt-2 pl-8 text-sm leading-6 text-care-muted">
              You can request help now. Registration and profile details are not required.
            </p>
          </div>

          <aside className="mt-4 rounded-xl bg-care-navy p-5 text-white">
            <p className="text-sm font-semibold">Need immediate help?</p>
            <p className="mt-2 text-sm leading-6 text-care-lightText">
              Call <a href="tel:112" className="font-bold text-white underline underline-offset-2">112</a> from a cellphone or <a href="tel:10177" className="font-bold text-white underline underline-offset-2">10177</a> for ambulance services in South Africa.
            </p>
          </aside>
        </section>

        <section aria-label="Emergency request form">
          <RequestHelpForm />
          <p className="mt-4 text-center text-xs leading-5 text-care-muted">
            A human care team reviews each request. The system does not diagnose or automatically reroute patients.
          </p>
        </section>
      </div>
    </main>
  );
}
