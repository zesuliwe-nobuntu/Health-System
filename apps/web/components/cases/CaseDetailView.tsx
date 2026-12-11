import Link from 'next/link';
import { CaseStatus, Priority } from '@ecp/shared-types';
import type { CaseDetail } from '../../lib/mocks/case-detail';

const statusLabels: Record<CaseStatus, string> = {
  [CaseStatus.RECEIVED]: 'Received',
  [CaseStatus.CALLBACK_CONFIRMED]: 'Callback confirmed',
  [CaseStatus.TRIAGED]: 'Reviewed by staff',
  [CaseStatus.ASSIGNED]: 'Unit assigned',
  [CaseStatus.ACCEPTED]: 'Unit accepted',
  [CaseStatus.DEPARTED]: 'Unit departed',
  [CaseStatus.AT_SCENE]: 'At scene',
  [CaseStatus.ASSESSED]: 'Assessment recorded',
  [CaseStatus.TRANSPORTING]: 'Transporting',
  [CaseStatus.AT_HOSPITAL]: 'Arrived at hospital',
  [CaseStatus.HANDOVER_ACCEPTED]: 'Handover accepted',
  [CaseStatus.CLOSED]: 'Closed',
};

const priorityLabels: Record<Priority, string> = {
  [Priority.P1]: 'Priority 1',
  [Priority.P2]: 'Priority 2',
  [Priority.P3]: 'Priority 3',
};

// A presentational component: it displays the supplied case but does not diagnose or dispatch.
export function CaseDetailView({ caseDetail }: { caseDetail: CaseDetail }) {
  return (
    <main className="min-h-dvh bg-care-canvas text-care-ink">
      <header className="border-b border-care-border bg-care-navy text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className="grid grid-cols-2 gap-[3px] rounded-md border border-care-aqua/50 p-1.5">
              <span className="h-2 w-2 rounded-[2px] bg-care-aqua" /><span className="h-2 w-2 rounded-[2px] border border-care-aqua" />
              <span className="h-2 w-2 rounded-[2px] border border-care-aqua" /><span className="h-2 w-2 rounded-[2px] bg-care-aqua" />
            </span>
            <div>
              <p className="text-sm font-semibold">Emergency Care Platform</p>
              <p className="text-xs text-care-lightText">Case details preview</p>
            </div>
          </div>
          <Link href="/" className="rounded-md border border-white/20 px-3 py-2 text-xs font-semibold text-white hover:bg-white/10 sm:text-sm">
            Back to landing page
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <span className="rounded bg-amber-200 px-2 py-1 text-[10px] font-bold uppercase tracking-wider">Development preview</span>
          <span>This screen uses synthetic mock data. It is not a live patient case.</span>
        </div>

        <section className="rounded-2xl border border-care-border bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-start">
            <div>
              <Link href="/" className="text-xs font-semibold text-care-blue hover:underline">← Back</Link>
              <p className="mt-5 text-xs font-semibold uppercase tracking-[0.15em] text-care-muted">Case detail</p>
              <h1 className="mt-1 text-2xl font-bold text-care-navy sm:text-3xl">{caseDetail.caseNumber}</h1>
              <p className="mt-2 text-sm text-care-muted">Request received at {caseDetail.receivedAt}</p>
            </div>
            <div className="flex flex-wrap gap-2" aria-label="Case status and priority">
              <span className="inline-flex rounded-full bg-care-softBlue px-3 py-1.5 text-xs font-semibold text-care-blue">{statusLabels[caseDetail.status]}</span>
              <span className="inline-flex rounded-full border border-care-border px-3 py-1.5 text-xs font-semibold text-care-ink">{priorityLabels[caseDetail.priority]}</span>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="space-y-5 lg:col-span-2">
            <section className="rounded-2xl border border-care-border bg-white p-5 shadow-sm sm:p-6" aria-labelledby="request-heading">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-care-blue">Request overview</p>
                  <h2 id="request-heading" className="mt-1 text-lg font-bold text-care-navy">Caller and location</h2>
                </div>
                <span aria-hidden="true" className="grid h-10 w-10 place-items-center rounded-xl bg-care-softBlue text-care-blue">i</span>
              </div>
              <dl className="mt-5 grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2">
                <div><dt className="text-xs font-medium text-care-muted">Caller</dt><dd className="mt-1 text-sm font-semibold text-care-ink">{caseDetail.callerName}</dd></div>
                <div><dt className="text-xs font-medium text-care-muted">Callback number</dt><dd className="mt-1 text-sm font-semibold text-care-ink">{caseDetail.callbackNumber}</dd></div>
                <div className="sm:col-span-2"><dt className="text-xs font-medium text-care-muted">Location</dt><dd className="mt-1 text-sm font-semibold text-care-ink">{caseDetail.location}</dd></div>
                <div className="sm:col-span-2"><dt className="text-xs font-medium text-care-muted">Landmark</dt><dd className="mt-1 text-sm text-care-ink">{caseDetail.landmark}</dd></div>
                <div className="sm:col-span-2"><dt className="text-xs font-medium text-care-muted">Access information</dt><dd className="mt-1 text-sm leading-6 text-care-ink">{caseDetail.accessNotes}</dd></div>
              </dl>
            </section>

            <section className="rounded-2xl border border-care-border bg-white p-5 shadow-sm sm:p-6" aria-labelledby="reported-heading">
              <p className="text-xs font-semibold uppercase tracking-wider text-care-blue">Caller report</p>
              <h2 id="reported-heading" className="mt-1 text-lg font-bold text-care-navy">Information shared with the team</h2>
              <p className="mt-4 rounded-lg bg-care-canvas p-4 text-sm leading-6 text-care-ink">{caseDetail.reportedConcern}</p>
              <p className="mt-3 text-xs leading-5 text-care-muted">This is caller-provided information. The platform does not diagnose or automatically reroute patients.</p>
            </section>
          </div>

          <aside className="space-y-5">
            <section className="rounded-2xl border border-care-border bg-white p-5 shadow-sm sm:p-6" aria-labelledby="timeline-heading">
              <p className="text-xs font-semibold uppercase tracking-wider text-care-blue">Activity</p>
              <h2 id="timeline-heading" className="mt-1 text-lg font-bold text-care-navy">Case timeline</h2>
              <ol className="mt-5 space-y-5">
                {caseDetail.timeline.map((event, index) => (
                  <li key={`${event.time}-${event.title}`} className="relative flex gap-3">
                    {index < caseDetail.timeline.length - 1 && <span aria-hidden="true" className="absolute bottom-[-22px] left-[7px] top-4 w-px bg-care-border" />}
                    <span aria-hidden="true" className="relative mt-1 h-4 w-4 shrink-0 rounded-full border-[3px] border-care-aqua bg-white" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                        <h3 className="text-sm font-semibold text-care-navy">{event.title}</h3>
                        <time className="text-xs text-care-muted">{event.time}</time>
                      </div>
                      <p className="mt-1 text-xs leading-5 text-care-muted">{event.detail}</p>
                      <p className="mt-1 text-[11px] font-medium text-care-muted">Recorded by {event.actor}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>

            <section className="rounded-2xl border border-care-border bg-white p-5 shadow-sm sm:p-6" aria-labelledby="decision-heading">
              <p className="text-xs font-semibold uppercase tracking-wider text-care-blue">Next step</p>
              <h2 id="decision-heading" className="mt-1 text-lg font-bold text-care-navy">Staff review</h2>
              <p className="mt-3 text-sm leading-6 text-care-muted">Authorized staff review the case and decide what action is appropriate.</p>
              <div className="mt-4 rounded-lg border border-care-border bg-care-canvas p-3 text-xs leading-5 text-care-muted">No ambulance is assigned by this mock screen.</div>
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}
