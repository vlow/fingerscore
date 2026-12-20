import { useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { useLanding } from '../landing';
import { routeIntent, routePath } from '../routes';
import ThemeMenu from '../ThemeMenu';
import { SECTIONS, SectionIcon, useSection } from './shared';
import MoreSheet from './MoreSheet';
import { SiteLinks } from './SiteLinks';
import s from './Frame.module.css';

// The phone board's More icon.
const MORE = 'M5 12h0M12 12h0M19 12h0';

/**
 * The phone's frame (design 4.2): a large title, and the tab bar at the bottom with the three sections and More. More
 * opens its sheet on the tab bar (MoreSheet: the theme, Welcome and the site links, a row each); the tab bar stays in
 * view, and More again or another tab closes it. The sheet page brings its own bars and keeps the theme and the links in its own
 * More sheet: there the frame adds no tab bar. The static pages keep their own heading and get no title. Show all
 * ("/?view=all") draws its own title. The landing page brings its own top and bottom: no title and no tab bar, and the
 * links and theme at the end of its content.
 */
export default function PhoneFrame({ children }: { children: ReactNode }) {
  const section = useSection();
  const location = useLocation();
  const [more, setMore] = useState(false);
  const closeMore = () => setMore(false);
  const route = routePath(location.pathname);
  const sheet = route === '/sheet';
  const welcome = useLanding().landing && route === '/';
  const tabBar = !sheet && !welcome;
  const title = tabBar && !(route === '/' && new URLSearchParams(location.search).get('view') === 'all');
  return (
    <div className={`${s.phone} ${tabBar ? s.withTabBar : ''}`}>
      {section && title && <div className={s.title} aria-hidden="true" data-print-hide="">{section.label}</div>}
      <main className={`app-main ${s.main}`}>{children}</main>
      {welcome && (
        <footer className={s.end} data-print-hide="">
          <SiteLinks welcome={false} />
          <ThemeMenu placement="above" />
        </footer>
      )}
      {tabBar && (
        <nav aria-label="Main" className={s.tabBar} data-more-open={more || undefined} data-print-hide="">
          {SECTIONS.map(sec => (
            <Link key={sec.to} to={sec.to} {...routeIntent(sec.to)} className={s.tab} aria-current={section === sec ? 'page' : undefined}
              onClick={closeMore}>
              <SectionIcon d={sec.icon} size={26} />
              {sec.label}
            </Link>
          ))}
          <button type="button" className={s.tab} aria-haspopup="dialog" aria-expanded={more} onClick={() => setMore(open => !open)}>
            <SectionIcon d={MORE} size={26} />
            More
          </button>
        </nav>
      )}
      <MoreSheet open={more && tabBar} onClose={closeMore} />
    </div>
  );
}
