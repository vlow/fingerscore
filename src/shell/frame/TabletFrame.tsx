import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { displayName, inst } from '../../domain/instruments';
import { useApp } from '../../state/store';
import { LogoMark, Wordmark } from '../icons';
import { routeIntent, routePath } from '../routes';
import ThemeMenu from '../ThemeMenu';
import { SECTIONS, SectionIcon, SiteLinks, useSection } from './shared';
import s from './Frame.module.css';

interface Sidebar { open: boolean; toggle(): void }
const SidebarContext = createContext<Sidebar>({ open: false, toggle() { /* Outside the tablet frame there is no sidebar to toggle. */ } });

/** The sidebar's state, for the sheet toolbar's sidebar button. Outside the tablet frame it is closed and does nothing. */
export function useSidebar(): Sidebar {
  return useContext(SidebarContext);
}

const NOTE = 'M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z';

/**
 * The tablet's frame (design 4.3): a 320 px sidebar with the instrument, the three sections, the footer links and the
 * theme. Landscape: fixed on the left, hideable. Portrait: hidden, slides over the content on a dim layer, and closes on
 * a tap on the layer, on a link, or on Esc.
 */
export default function TabletFrame({ children, portrait }: { children: ReactNode; portrait: boolean }) {
  const [open, setOpen] = useState(!portrait);
  const [lastPortrait, setLastPortrait] = useState(portrait);
  if (lastPortrait !== portrait) { setLastPortrait(portrait); setOpen(!portrait); }

  const section = useSection();
  const route = routePath(useLocation().pathname);
  const navigate = useNavigate();
  const instId = useApp(st => st.instId);
  const sidebarRef = useRef<HTMLElement>(null);
  const overlay = portrait && open;
  const close = () => { if (portrait) setOpen(false); };
  const value = useMemo<Sidebar>(() => ({ open, toggle: () => setOpen(o => !o) }), [open]);

  useEffect(() => {
    if (!overlay) return;
    sidebarRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [overlay]);

  return (
    <SidebarContext.Provider value={value}>
      <div className={`${s.tablet} ${open && !portrait ? s.shifted : ''}`}>
        {overlay && <button type="button" className={s.dim} aria-label="Close sidebar" onClick={() => setOpen(false)} />}
        <aside
          ref={sidebarRef}
          tabIndex={-1}
          aria-label="Sidebar"
          className={`${s.sidebar} ${open ? s.sidebarOpen : ''} ${portrait ? s.sidebarOver : ''}`}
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
            <SiteLinks onNavigate={close} />
            <ThemeMenu placement="above" />
          </div>
        </aside>
        <div className={s.tabletBody}>
          {route !== '/sheet' && (
            <div className={s.topBar}>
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
