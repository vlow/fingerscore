import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import BottomSheet from '../../ui/touch/BottomSheet';
import { buildInfo, versionLabel } from '../buildInfo';
import { FOOTER_LINKS } from '../Footer';
import { routeIntent } from '../routes';
import { useTheme, type Theme } from '../theme';
import { openWelcome } from './SiteLinks';
import sr from '../../styles/srOnly.module.css';
import s from './MoreSheet.module.css';

const THEMES: { value: Theme; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];
const ABOUT = FOOTER_LINKS.filter(([to]) => to === '/about');
const LEGAL = FOOTER_LINKS.filter(([to]) => to !== '/about');

const Chevron = () => (
  <svg className={s.chevron} width="8" height="13" viewBox="0 0 8 13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M1.5 1.5 6.5 6.5 1.5 11.5" />
  </svg>
);

/**
 * The phone's More tab (design board "D1 · Every entry a row, in groups"), on the tab bar: Theme with its value, which
 * opens the three choices in the same sheet; Welcome and About; Terms, Privacy and Imprint; then the build's version.
 * Every entry is a row of its own. The sheet opens on the list each time.
 */
export default function MoreSheet({ open, onClose }: { open: boolean; onClose(): void }) {
  const { theme, setTheme } = useTheme();
  const [choosing, setChoosing] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const themeRow = useRef<HTMLButtonElement>(null);
  const moved = useRef(false);
  useEffect(() => { if (!open) setChoosing(false); }, [open]);
  // Theme and ‹ More swap the content under the focus: it moves to the Theme title, and back to the Theme row.
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    (choosing ? title.current : themeRow.current)?.focus();
  }, [choosing]);
  const go = (next: boolean) => () => { moved.current = true; setChoosing(next); };
  const current = THEMES.find(t => t.value === theme) ?? THEMES[0];

  const links = (list: string[][]) => list.map(([to, label]) => (
    <li key={to}><Link to={to} {...routeIntent(to)} className={s.row} onClick={onClose}><span className={s.grow}>{label}</span><Chevron /></Link></li>
  ));

  if (choosing) {
    const nav = {
      left: <button type="button" className={s.navButton} onClick={go(false)}>‹ More</button>,
      right: <button type="button" className={`${s.navButton} ${s.navAction}`} onClick={onClose}>Done</button>,
    };
    return (
      <BottomSheet title="Theme" open={open} onClose={onClose} nav={nav} titleRef={title} closeLabel="Close More" docked>
        <fieldset className={s.choices}>
          <legend className={sr.srOnly}>Theme</legend>
          <ul className={s.list}>
            {THEMES.map(t => (
              <li key={t.value}>
                <label className={s.row}>
                  <span className={s.grow}>{t.label}</span>
                  <input type="radio" name="more-theme" className={s.radio} checked={theme === t.value} onChange={() => setTheme(t.value)} />
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
        <p className={s.note}>System follows the device.</p>
      </BottomSheet>
    );
  }

  return (
    <BottomSheet title="More" open={open} onClose={onClose} docked>
      <ul className={s.list}>
        <li>
          <button ref={themeRow} type="button" className={s.row} onClick={go(true)}>
            {/* The space keeps the name "Theme System" apart; a flex row does not show it. */}
            <span className={s.grow}>Theme</span>{' '}<span className={s.value}>{current.label}</span><Chevron />
          </button>
        </li>
      </ul>
      <section className={s.group} aria-labelledby="more-app">
        <h3 id="more-app" className={s.groupTitle}>fingerscore</h3>
        <ul className={s.list}>
          <li><Link to="/" {...routeIntent('/')} className={s.row} onClick={() => openWelcome(onClose)}><span className={s.grow}>Welcome</span><Chevron /></Link></li>
          {links(ABOUT)}
        </ul>
      </section>
      <section className={s.group} aria-labelledby="more-legal">
        <h3 id="more-legal" className={s.groupTitle}>Legal</h3>
        <ul className={s.list}>{links(LEGAL)}</ul>
      </section>
      <p className={s.note}>fingerscore {versionLabel(buildInfo)}</p>
    </BottomSheet>
  );
}
