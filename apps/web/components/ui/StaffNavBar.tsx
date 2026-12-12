import Link from 'next/link';
import type { StaffNavigationItem } from '../../lib/permissions';
import { StatusBadge } from './StatusBadge';

export type StaffNavSection = { href: `/${string}`; label: string };

type StaffNavBarProps = {
  items: StaffNavigationItem[];
  sectionLinks?: StaffNavSection[];
  brandHref: string;
  currentPath: string;
  open: boolean;
  demoMode?: boolean;
  onClose: () => void;
};

// Shared responsive navigation for staff workspaces. The parent layout owns the menu button.
export function StaffNavBar({ items, sectionLinks = [], brandHref, currentPath, open, demoMode = false, onClose }: StaffNavBarProps) {
  return <>
    {open && <button type="button" aria-label="Close navigation menu" className="fixed inset-0 z-30 bg-care-navy/40 lg:hidden" onClick={onClose} />}
    <aside aria-label="Workspace navigation" className={`fixed inset-y-0 left-0 z-40 flex w-[272px] flex-col bg-care-navy text-white transition-transform duration-200 lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
      <div className="flex h-[76px] items-center justify-between border-b border-white/10 px-6">
        <Link href={brandHref} className="flex items-center gap-3 text-sm font-semibold leading-5" onClick={onClose}>
          <span aria-hidden="true" className="grid grid-cols-2 gap-[3px] rounded-md border border-care-aqua/40 p-1.5">
            <span className="h-2 w-2 rounded-[2px] bg-care-aqua" /><span className="h-2 w-2 rounded-[2px] border border-care-aqua" />
            <span className="h-2 w-2 rounded-[2px] border border-care-aqua" /><span className="h-2 w-2 rounded-[2px] bg-care-aqua" />
          </span>
          <span>Emergency Care<br />Platform</span>
        </Link>
        <button type="button" aria-label="Close navigation" onClick={onClose} className="rounded p-2 text-care-lightText hover:bg-white/10 lg:hidden">✕</button>
      </div>

      <div className="px-5 pb-2 pt-7 text-[11px] font-semibold uppercase tracking-[0.16em] text-care-lightText/70">Your workspace</div>
      <nav aria-label="Staff navigation" className="space-y-1 px-3">
        {items.map((item) => {
          const active = currentPath === item.href || currentPath.startsWith(`${item.href}/`);
          return <div key={item.href}>
            <Link href={item.href} onClick={onClose} aria-current={active ? 'page' : undefined} className={`block rounded-lg px-3 py-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-care-aqua ${active ? 'bg-white/10 text-white ring-1 ring-inset ring-care-aqua/30' : 'text-care-lightText hover:bg-white/5 hover:text-white'}`}>
              <span className="block text-sm font-semibold">{item.label}</span>
              <span className="mt-1 block text-xs text-care-lightText/70">{item.description}</span>
            </Link>
            {active && sectionLinks.length > 0 && <nav aria-label={`${item.label} sections`} className="ml-5 mt-1 space-y-1 border-l border-white/15 pl-3">
              {sectionLinks.map((section) => {
                const sectionActive = currentPath === section.href;
                return <Link key={section.href} href={section.href} onClick={onClose} aria-current={sectionActive ? 'page' : undefined} className={`block rounded-md px-3 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-care-aqua ${sectionActive ? 'bg-white/10 text-white' : 'text-care-lightText/80 hover:bg-white/5 hover:text-white'}`}>
                {section.label}
              </Link>;
              })}
            </nav>}
          </div>;
        })}
        {items.length === 0 && <p className="rounded-lg px-3 py-3 text-sm leading-6 text-care-lightText">No web workspace is assigned to this role yet. Ambulance crew tools are handled in the mobile app.</p>}
      </nav>

      <div className="mt-auto space-y-3 border-t border-white/10 px-5 py-5 text-xs leading-5 text-care-lightText/70">
        {demoMode ? <StatusBadge tone="warning">Demo session · mock data</StatusBadge> : <StatusBadge tone="success">Authorized staff</StatusBadge>}
        <p>Human-led emergency coordination</p>
      </div>
    </aside>
  </>;
}
