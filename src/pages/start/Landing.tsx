import { useEffect, type ReactNode } from 'react';
import { repositoryUrl } from '../../content/repository';
import { Wordmark } from '../../shell/icons';
import { enterFromLanding } from '../../shell/landing';
import MiniStaff, { HERO_CHARTS, HERO_STEPS } from './MiniStaff';
import l from './Landing.module.css';

const HEART = 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z';
const CODE = 'm16 18 6-6-6-6M8 6l-6 6 6 6';
const LOCK = 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4';
// The GitHub mark (Octicons mark-github, 16 × 16).
const GITHUB = 'M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z';

const Line = ({ d, size = 18 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

const GitHubMark = () => (
  <svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d={GITHUB} /></svg>
);

/** A picture of the app (spec 4.2): framed, tilted, hidden from screen readers, nothing in it to tap or focus. */
const Preview = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <div className={`${l.preview} ${className}`} aria-hidden="true" data-preview="">{children}</div>
);

const Instruments = () => (
  <div className={l.chips}>
    {['Saxophone', 'Clarinet', 'Flute', 'Recorder', 'Xaphoon'].map((name, i) => (
      <span key={name} className={i === 0 ? l.chipOn : l.chip}>{name}</span>
    ))}
  </div>
);

const Formats = () => (
  <div className={l.chips}>
    {['.mid', '.musicxml', '.mscz', '.abc'].map(ext => <span key={ext} className={l.tag}>{ext}</span>)}
  </div>
);

/** Play mode: the hero's staff with its charts on the dark ground, and the page bar. */
const PlaySheet = () => (
  <div className={l.play}>
    <MiniStaff steps={HERO_STEPS} charts={HERO_CHARTS} gap={62} accent={3} />
    <div className={l.playBar}><span>‹</span><span>2 / 4</span><span>›</span><span className={l.auto}>Auto</span></div>
  </div>
);

const STEPS = [
  { title: 'Pick your instrument', text: 'Twelve woodwinds: saxophones, clarinet, flutes, recorders, the Xaphoon.', picture: <Instruments /> },
  { title: 'Import a song', text: 'Import from any common format. All data stays on your device.', picture: <Formats /> },
  {
    title: 'Play it',
    text: 'Scores are set in an easy key, with the fingering under every note. Play mode turns the pages for you.',
    picture: <PlaySheet />,
  },
];

const POINTS = [
  { icon: HEART, title: 'Free.', text: 'No price, no paid tier, no ads. Funded by donations.' },
  { icon: CODE, title: 'Open source.', text: 'The code is public on GitHub under the AGPL 3.0.' },
  { icon: LOCK, title: 'Private.', text: 'Everything stays in your browser. Nothing is uploaded.' },
];

function layoutClass(phone: boolean, portrait: boolean): string {
  if (phone) return l.phone;
  return portrait ? l.portrait : l.landscape;
}

/** Every "Open": the home starts at the top of the page, and takes focus once it is there. */
function enter() {
  window.scrollTo(0, 0);
  enterFromLanding();
}

interface Props {
  phone: boolean;
  portrait: boolean;
  /** Starts loading the home once the landing page shows, so Open does not wait for it. */
  prefetchHome(): void;
}

/**
 * The landing page (spec 4): what fingerscore does, in the owner's words, for a visitor on a phone or tablet who has
 * not entered the app yet. Every "Open" enters it: "/" then shows the Sheets home.
 */
export default function Landing({ phone, portrait, prefetchHome }: Props) {
  useEffect(prefetchHome, [prefetchHome]);
  const open = (className: string) => <button type="button" className={className} onClick={enter}>Open fingerscore</button>;

  return (
    <div className={`${l.landing} ${layoutClass(phone, portrait)}`}>
      <header className={l.top}>
        <Wordmark className={l.brand} />
        {phone ? (
          <button type="button" className={l.appLink} onClick={enter}>Open the app</button>
        ) : (
          <div className={l.topActions}>
            {repositoryUrl && <a className={l.source} href={repositoryUrl}><GitHubMark />Source</a>}
            {open(l.pill)}
          </div>
        )}
      </header>
      <div className={l.body}>
        <div className={l.hero}>
          <div className={l.heroText}>
            <h1 className={l.headline}>Learn to play any song with finger scores.</h1>
            <p className={l.sub}>Create a finger score sheet for woodwinds from MIDI, MusicXML, MuseScore or ABC files.</p>
            <p className={l.free}><Line d={HEART} size={16} />Free and open source. No account, no ads.</p>
            {!phone && open(l.primary)}
          </div>
          {!phone && <Preview className={l.heroPreview}><PlaySheet /></Preview>}
        </div>
        <ol className={l.steps}>
          {STEPS.map((step, i) => (
            <li key={step.title} className={l.step}>
              <div className={l.stepText}>
                <span className={l.number} aria-hidden="true">{i + 1}</span>
                <h2 className={l.stepTitle}>{step.title}</h2>
                <p className={l.stepBody}>{step.text}</p>
              </div>
              <Preview>{step.picture}</Preview>
            </li>
          ))}
        </ol>
        <p className={l.also}>
          <strong>Also in fingerscore:</strong> Scales in any key, with fingerings · the fingering of any note · no account, no cloud, no upload
        </p>
        <div className={l.trust}>
          <ul className={l.points}>
            {POINTS.map(point => (
              <li key={point.title} className={l.point}>
                <span className={l.pointIcon}><Line d={point.icon} /></span>
                <span><strong>{point.title}</strong> {point.text}</span>
              </li>
            ))}
          </ul>
          {repositoryUrl && <a className={l.github} href={repositoryUrl}><GitHubMark />View the source on GitHub</a>}
        </div>
      </div>
      {phone && <div className={l.bar}>{open(l.primary)}</div>}
    </div>
  );
}
