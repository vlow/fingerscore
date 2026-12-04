// The owner's details. Every value that starts with "TODO:" is a placeholder: the pages draw it as it is,
// and `npm run check:release` fails until each one is filled. Optional fields stay '' when they do not apply.
import { repositoryUrl } from './repository';

export interface Operator {
  name: string;
  address: string[];
  email: string;
  representedBy: string;
  register: string;
  vatId: string;
  responsibleForContent: string;
  hostName: string;
  hostAddress: string;
  logRetention: string;
  repositoryUrl: string;
  aboutLead: string;
  /** The name that signs the About story, e.g. a first name. The Imprint always shows the full `name`. */
  authorName: string;
  authorBio: string;
  story: string[];
  pullQuote: string;
  /** Optional text above the two support options on the About page. */
  supportIntro: string;
}

export const operator: Operator = {
  name: 'Florian Engel',
  address: ['Implerstr. 38', '81371 Munich', 'Germany'],
  email: 'hello@fingerscore.eu',
  representedBy: '',
  register: '',
  vatId: '',
  responsibleForContent: 'Florian Engel',
  hostName: 'netcup GmbH',
  hostAddress: 'Emmy-Noether-Str. 10, 76131 Karlsruhe',
  logRetention: '7 days',
  repositoryUrl, // optional: edit src/content/repository.ts, not this line
  aboutLead:
    'Learning a woodwind instrument is 90% embouchure and 10% fingerings. ' +
    "But looking up the fingerings and finding an easy transposition get in every beginner's way. " +
    'And embouchure only comes if you play regularly and stay motivated. ' +
    "fingerscore's job is to keep you playing your favorite songs instead of looking up fingerings.",
  authorName: 'Florian',
  authorBio: 'Software engineer. Music has always been my happy place.',
  story: [
    'Making and listening to music has always been very important to me. My father was a professor of music education. ' +
      'The most important thing I learned from him about learning an instrument: ' +
      'it works best for me when I just pick up the instrument and start playing. ' +
      'The instruments I got good at were the ones where I could quickly play some of my favorite melodies, ' +
      'with little setup or preparation. To this day, I keep an instrument at home that I can pick up at any time. ' +
      "It's the best way for me to get some distance from a stressful day and recharge during a short break.",
    'The idea of fingerscore came to me when I bought a Xaphoon. After many years on the saxophone, it was easy to play. ' +
      'But its different fingerings kept me from simply playing the tunes already in my sax muscle memory. ' +
      'So, true to the "just play" approach, I built this app. It does the tedious work for me: ' +
      "it transposes a tune into my instrument's range and looks up the fingerings.",
    "If you're like me, fingerscore is for you.",
  ],
  pullQuote: '',
  supportIntro:
    "I made fingerscore for myself, and I'm happy to share it with anyone it helps to learn an instrument. " +
    "I don't want to make money from it, nor do I plan to spend a lot of time on it. " +
    'Still, hosting it, keeping it secure and keeping it working for others costs money and effort. ' +
    'If you get something out of it, please consider a donation towards those costs or to the street clinic I support. ' +
    "If you do donate, I'd be glad to hear from you, so I know my effort is appreciated and does some good in the world.",
};

/** Every field of Operator and its shape: 'text' is a string, 'lines' is an array of strings. */
export const FIELDS: Record<keyof Operator, 'text' | 'lines'> = {
  name: 'text', address: 'lines', email: 'text', representedBy: 'text', register: 'text', vatId: 'text',
  responsibleForContent: 'text', hostName: 'text', hostAddress: 'text', logRetention: 'text', repositoryUrl: 'text',
  aboutLead: 'text', authorName: 'text', authorBio: 'text', story: 'lines', pullQuote: 'text', supportIntro: 'text',
};

/** Fields that may stay ''. */
export const OPTIONAL: ReadonlySet<string> = new Set(['representedBy', 'register', 'vatId', 'repositoryUrl', 'pullQuote', 'supportIntro']);

export function isPlaceholder(value: string): boolean {
  return value.startsWith('TODO:');
}

/** Names of the fields that still hold a placeholder. An array field counts when it is empty or any entry is one. */
export function placeholders(o: Operator): string[] {
  const names: string[] = [];
  for (const [key, value] of Object.entries(o)) {
    if (OPTIONAL.has(key) && value === '') continue;
    const open = Array.isArray(value) ? value.length === 0 || value.some(isPlaceholder) : isPlaceholder(value);
    if (open) names.push(key);
  }
  return names;
}
