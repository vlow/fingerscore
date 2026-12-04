import { Link } from 'react-router';
import { operator, type Operator } from '../content/operator';
import Article from '../ui/Article';
import styles from './About.module.css';

// Plain links, no widget: the page loads no code from other sites, as Under the hood says.
const DONATE_URL = 'https://buymeacoffee.com/vlow';
const CLINIC_URL = 'https://kmfv.de/was-wir-tun/strassenambulanz/';

export default function About({ details = operator }: { details?: Operator }) {
  return (
    <Article eyebrow="About" title="Why I made fingerscore" documentTitle="About – fingerscore">
      <p className={styles.lead}>{details.aboutLead}</p>
      <h2>The story</h2>
      {details.story.map((p, i) => <p key={i}>{p}</p>)}
      {details.pullQuote !== '' && <blockquote className={styles.quote}>{details.pullQuote}</blockquote>}
      {/* The story is the owner's own words, so the author signs it off. */}
      <div className={styles.author}>
        <div>
          <p className={styles.name}>{details.authorName}</p>
          <p className={styles.bio}>{details.authorBio}</p>
        </div>
      </div>
      <h2>Support fingerscore</h2>
      {details.supportIntro !== '' && <p className={styles.intro}>{details.supportIntro}</p>}
      <div className={styles.support}>
        <div className={styles.box}>
          <p className={styles.label}>Keep it running</p>
          <h3>Donate towards running costs</h3>
          <p>If fingerscore got you playing instead of looking up fingerings, a donation helps pay for the server and its upkeep.</p>
          <a href={DONATE_URL}><span aria-hidden="true">☕</span>Donate via Buy Me a Coffee<span aria-hidden="true">↗</span></a>
        </div>
        <div className={styles.box} lang="de">
          <p className={`${styles.label} ${styles.flag}`}>Für deutschsprachige Besucher</p>
          <h3>Lieber etwas Gutes tun?</h3>
          <p>
            Statt einer Spende an mich: Spende an die Straßenambulanz des KMFV in München. Sie versorgt obdachlose Menschen
            kostenlos und unbürokratisch medizinisch. Eine Spende dort bedeutet mir mehr als eine an mich.
          </p>
          <a href={CLINIC_URL}>Zur Straßenambulanz<span aria-hidden="true">↗</span></a>
        </div>
      </div>
      <h2>Under the hood</h2>
      <p>fingerscore runs in your browser. A song file never leaves your device. The page loads no code or fonts from other sites.</p>
      <p>
        It uses React and React Router for the pages, zustand for state, abcjs to read ABC files, @tonejs/midi and midi-file to read
        MIDI files, JSZip for archives, and jsPDF with svg2pdf.js for PDF export.
        {details.repositoryUrl !== '' && <> The source is on <a href={details.repositoryUrl}>GitHub</a>.</>}
      </p>
      <p>
        fingerscore is free software under the{' '}
        <a href="https://www.gnu.org/licenses/agpl-3.0.html">GNU Affero General Public License</a>, version 3 or later. You
        may use, change and share it. Whoever shares a changed copy, or runs one for others, must offer its source.
      </p>
      <h2>Thanks & credits</h2>
      <p>
        The fingerings come from published charts: The Woodwind Fingering Guide by Timothy Reichard, Sax Teacher UK, Tomplay,
        Dolmetsch Online, Yamaha and others. The README lists them all.
      </p>
      <p>The music symbols are drawn from the outlines of Bravura, a font by Steinberg. The interface uses Atkinson Hyperlegible.</p>
      <p>
        The licences of the libraries and fonts are in the{' '}
        <a href={import.meta.env.BASE_URL + 'third-party-notices.txt'}>third-party notices</a>.
      </p>
      <p>Contact: see the <Link to="/imprint">Imprint</Link>.</p>
    </Article>
  );
}
