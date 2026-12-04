import { Link, useLocation } from 'react-router';
import { FOOTER_LINKS } from '../Footer';
import { routeIntent, routePath } from '../routes';
import type { RoutePath } from '../routePages';
import s from './Frame.module.css';

export interface Section { to: RoutePath; label: string; icon: string; routes: RoutePath[] }

// Icons from the boards (AppPhone.dc.html). "Sheets" is current on the routes of the header's "Songs".
export const SECTIONS: Section[] = [
  { to: '/', label: 'Sheets', icon: 'M5 4h11l3 3v13H5zM9 9h6M9 13h6M9 17h4', routes: ['/', '/tracks', '/sheet'] },
  { to: '/scales', label: 'Scales', icon: 'M3 18c3-1 5-4 6-8s3-6 6-6 4 3 6 3M6 14v4M10 9v9M14 6v12M18 8v10', routes: ['/scales'] },
  { to: '/fingerings', label: 'Fingerings', icon: 'M12 3v18M8 7h0M8 11h0M8 15h0M16 9h0M16 13h0', routes: ['/fingerings'] },
];

export function SectionIcon({ d, size }: { d: string; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/** The section the current route belongs to, else undefined (the static pages). */
export function useSection(): Section | undefined {
  const route = routePath(useLocation().pathname);
  return SECTIONS.find(sec => sec.routes.includes(route));
}

export function SiteLinks({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Site" className={s.siteLinks}>
      {FOOTER_LINKS.map(([to, label]) => (
        <Link key={to} to={to} {...routeIntent(to)} onClick={onNavigate}>{label}</Link>
      ))}
    </nav>
  );
}
