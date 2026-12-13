import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { useLanding } from '../landing';
import { routeIntent, routePath } from '../routes';
import ThemeMenu from '../ThemeMenu';
import { SECTIONS, SectionIcon, SiteLinks, useSection } from './shared';
import s from './Frame.module.css';

/**
 * The phone's frame (design 4.2): a large title, the tab bar at the bottom, and the footer links and theme at the end
 * of the content. The sheet page brings its own bars and keeps the footer links and theme in its More sheet: there the
 * frame adds neither the tab bar nor the footer. The static pages keep their own heading and get no title. The landing
 * page brings its own top and bottom: no title and no tab bar; Show all ("/?view=all") draws its own title.
 */
export default function PhoneFrame({ children }: { children: ReactNode }) {
  const section = useSection();
  const location = useLocation();
  const route = routePath(location.pathname);
  const sheet = route === '/sheet';
  const welcome = useLanding().landing && route === '/';
  const tabBar = !sheet && !welcome;
  const title = tabBar && !(route === '/' && new URLSearchParams(location.search).get('view') === 'all');
  return (
    <div className={`${s.phone} ${tabBar ? s.withTabBar : ''}`}>
      {section && title && <div className={s.title} aria-hidden="true" data-print-hide="">{section.label}</div>}
      <main className={`app-main ${s.main}`}>{children}</main>
      {!sheet && (
        <footer className={s.end} data-print-hide="">
          <SiteLinks />
          <ThemeMenu placement="above" />
        </footer>
      )}
      {tabBar && (
        <nav aria-label="Main" className={s.tabBar} data-print-hide="">
          {SECTIONS.map(sec => (
            <Link key={sec.to} to={sec.to} {...routeIntent(sec.to)} className={s.tab} aria-current={section === sec ? 'page' : undefined}>
              <SectionIcon d={sec.icon} size={26} />
              {sec.label}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
