import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { displayName, inst } from '../../domain/instruments';
import { useApp } from '../../state/store';
import { LogoMark, Wordmark } from '../icons';
import type { RoutePath } from '../routePages';
import { routeIntent, routePath } from '../routes';
import ThemeMenu from '../ThemeMenu';
import { SECTIONS, SectionIcon, useSection } from './shared';
import { SiteLinks } from './SiteLinks';
import { SidebarContext, type Sidebar } from './sidebar';
import s from './Frame.module.css';

/** Pages that bring their own toolbar with the sidebar button: the frame shows no top bar of its own there. */
const OWN_TOOLBAR: ReadonlySet<RoutePath> = new Set<RoutePath>(['/', '/sheet', '/scales', '/fingerings']);

const NOTE = 'M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z';

/**
 * The tablet's frame (design 4.3): a 320 px sidebar with the instrument, the three sections, the footer links and the
 * theme. In both orientations it is hidden, slides over the content on a dim layer without changing the page's width,
 * and closes on a tap on the layer, on a link, or on Esc: it is used instead of the page, the inspector beside it.
 */
export default function TabletFrame({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  const section = useSection();
  const route = routePath(useLocation().pathname);
  const navigate = useNavigate();
  const instId = useApp(st => st.instId);
  const sidebarRef = useRef<HTMLElement>(null);
  const close = () => setOpen(false);
  const value = useMemo<Sidebar>(() => ({ open, toggle: () => setOpen(o => !o) }), [open]);

  useEffect(() => {
    if (!open) return;
    sidebarRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <SidebarContext.Provider value={value}>
      <div className={s.tablet}>
        {open && <button type="button" className={s.dim} aria-label="Close sidebar" onClick={() => setOpen(false)} />}
        <aside
          ref={sidebarRef}
          tabIndex={-1}
          aria-label="Sidebar"
          className={`${s.sidebar} ${open ? s.sidebarOpen : ''}`}
          data-print-hide=""
        >
          <Link to="/" {...routeIntent('/')} className={s.sideBrand} onClick={close}>
            <LogoMark size={28} />
            <Wordmark className={s.sideBrandName} />
          </Link>
          <button type="button" className={s.instrument} onClick={() => { navigate('/'); close(); }}>
            <span className={s.instrumentIcon}><SectionIcon d={NOTE} size={17} /></span>
            <span className={s.grow}>I play</span>
            <span className={s.muted}>{displayName(inst(instId))}</span>
          </button>
          <nav aria-label="Main" className={s.sideNav}>
            {SECTIONS.map(sec => (
              <Link key={sec.to} to={sec.to} {...routeIntent(sec.to)} className={s.sideLink} aria-current={section === sec ? 'page' : undefined} onClick={close}>
                <SectionIcon d={sec.icon} size={22} />
                {sec.label}
              </Link>
            ))}
          </nav>
          <div className={s.sideEnd}>
            <SiteLinks onNavigate={close} className={s.sideLinks} />
            <ThemeMenu placement="above" />
          </div>
        </aside>
        <div className={s.tabletBody}>
          {!OWN_TOOLBAR.has(route) && (
            <div className={s.topBar} data-print-hide="">
              <button type="button" className={s.sidebarButton} aria-label={open ? 'Hide sidebar' : 'Show sidebar'} aria-expanded={open} onClick={value.toggle}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3 5h18v14H3zM9 5v14" />
                </svg>
              </button>
            </div>
          )}
          <main className={`app-main ${s.main}`}>{children}</main>
        </div>
      </div>
    </SidebarContext.Provider>
  );
}
