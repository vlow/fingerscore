import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { routeIntent, routePath } from '../routes';
import ThemeMenu from '../ThemeMenu';
import { SECTIONS, SectionIcon, SiteLinks, useSection } from './shared';
import s from './Frame.module.css';

/**
 * The phone's frame (design 4.2): a large title, the tab bar at the bottom, and the footer links and theme at the end
 * of the content. The tab bar hides on the sheet page, which brings its own bars. The static pages keep their own
 * heading and get no title.
 */
export default function PhoneFrame({ children }: { children: ReactNode }) {
  const section = useSection();
  const route = routePath(useLocation().pathname);
  const tabBar = route !== '/sheet';
  return (
    <div className={`${s.phone} ${tabBar ? s.withTabBar : ''}`}>
      {section && route !== '/sheet' && <div className={s.title} aria-hidden="true">{section.label}</div>}
      <main className={`app-main ${s.main}`}>{children}</main>
      <footer className={s.end}>
        <SiteLinks />
        <ThemeMenu placement="above" />
      </footer>
      {tabBar && (
        <nav aria-label="Main" className={s.tabBar}>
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
