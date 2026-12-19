import { Link } from 'react-router';
import { FOOTER_LINKS } from '../Footer';
import { revisitLanding } from '../landing';
import { routeIntent } from '../routes';
import ThemeMenu from '../ThemeMenu';
import s from './SiteLinks.module.css';

/** Welcome: the landing page again, from its top. `onNavigate` closes the sheet or sidebar the link sits in. */
export function openWelcome(onNavigate?: () => void): void {
  revisitLanding();
  window.scrollTo(0, 0);
  onNavigate?.();
}

/**
 * The site links of the touch frames and of the More sheets: Welcome, which shows the landing page again (touch only:
 * the desktop has none), then the footer's. A module of its own, so a page that ends its More sheet with them loads
 * them without the frames' code and styles.
 */
export function SiteLinks({ onNavigate, className, welcome = true }: {
  onNavigate?: () => void;
  className?: string;
  /** False on the landing page itself. */
  welcome?: boolean;
}) {
  return (
    <nav aria-label="Site" className={className ? `${s.siteLinks} ${className}` : s.siteLinks}>
      {welcome && <Link to="/" {...routeIntent('/')} onClick={() => openWelcome(onNavigate)}>Welcome</Link>}
      {FOOTER_LINKS.map(([to, label]) => (
        <Link key={to} to={to} {...routeIntent(to)} onClick={onNavigate}>{label}</Link>
      ))}
    </nav>
  );
}

/**
 * The theme and the site links at the end of the sheet page's More, which has no tab bar to reach them from.
 * `onNavigate` closes the sheet or popover when a link leaves the page.
 */
export function SiteEnd({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className={s.siteEnd}>
      <ThemeMenu placement="above" />
      <SiteLinks onNavigate={onNavigate} />
    </div>
  );
}
