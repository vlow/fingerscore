# Scales and Fingerings on phone and tablet — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the Scales and Fingerings pages a phone and tablet layout: Scales as a fast picker into Play mode, Fingerings as a quick lookup, with the desktop pages unchanged.

**Architecture:** Each page splits as `SheetPage` did in phase 1: the page component keeps state and builds a typed parts object; `DesktopScales`/`DesktopFingerings` hold today's markup; one lazy touch component per page (`TouchScales`, `TouchFingerings`) lays the parts out for phone and tablet. A scale's line gets a format (width, notes per line) so its preview and its Play mode fill the width.

**Tech Stack:** React 18, TypeScript, Vite, CSS modules, react-router 7, Vitest (jsdom), Playwright (projects desktop, phone, tablet-landscape, tablet-portrait).

**Spec:** `docs/superpowers/specs/2026-12-13-fingerscore-scales-fingerings-touch-design.md` (builds on `docs/superpowers/specs/2026-12-04-fingerscore-phone-tablet-layout-design.md`).

## Global Constraints

- The desktop pages render and download exactly as today: `DesktopScales` and `DesktopFingerings` are today's markup moved; the existing desktop tests pass unchanged; no touch code in the desktop chunks.
- Form factor only from `useFormFactor()` / `isTouchLayout()` (`src/shell/formFactor.ts`); the page's only branch on it is where it picks the layout.
- No sideways scroll of the page on phone or tablet; rows that swipe sideways scroll inside themselves.
- Every control in the touch layouts is at least 44 × 44 px (`@media (pointer: coarse)` where shared CSS is touched).
- The large button reads "Play mode" with the screen icon of the sheet page (path `M4 4h16v11H4z`, `M12 15v5`, `M8 20h8`), never "Play".
- Desktop, PDF and print keep a scale line of 860 units and 15 notes.
- Zero SonarCloud issues (CLAUDE.md): no nested ternaries, no duplicated blocks, low cognitive complexity.
- Keyboard shortcuts: no new shortcut; the existing Scales (I) and Fingerings (↑ ↓, Ctrl/⌘ ↑ ↓, A–G) keys keep working in the touch layouts with a keyboard. If a task changes that, it follows CLAUDE.md's shortcut steps.
- Node 24 (`~/.nvm/versions/node/v24.22.1/bin` first in PATH); never `git stash`.

## Review Focus

1. A transposing instrument (alto sax) with "Sounds in" on Scales: key chips keep their second line, the folded line says "sounds in", Play mode's caption is right.
2. Changing the scale or key on the phone with the Note sheet open, or after picks: picks reset exactly as on the desktop (`SEQUENCE`), the sheet shows a valid note.
3. Rotating a phone or tablet in Scales' Play mode: notes per line change with the width, the reading position holds (Play mode's existing restore), auto-scroll keeps one note per beat.
4. Fingerings opened by URL on a high note of a long range (flute C7): the phone's note row shows that note without a swipe.
5. Print from a touch layout prints the desktop-width scale, not the fitted preview.

---

### Task 1: A scale's line format

**Files:**
- Modify: `src/render/ScaleStaff.tsx`
- Test: `src/render/ScaleStaff.test.tsx` (create if absent, else extend)

**Interfaces:**
- Produces: `export interface ScaleFormat { width: number; notesPerLine: number }`, `export const DESKTOP_SCALE: ScaleFormat = { width: 860, notesPerLine: 15 }`, `export function scaleFormat(width: number, sig: number): ScaleFormat`, `export function scaleFit(available: number, sig: number): { format: ScaleFormat; zoom: number }`, `ScaleStaffProps.format?: ScaleFormat` (default `DESKTOP_SCALE`), used by `scaleLines` and `ScaleStaff`. Remove `NOTES_PER_LINE` from the exports if nothing else needs it (it becomes `DESKTOP_SCALE.notesPerLine`).

- [ ] **Step 1: Write the failing tests**

```ts
it('keeps the desktop line: 860 units, 15 notes', () => {
  expect(scaleFormat(860, 0)).toEqual(DESKTOP_SCALE);
  expect(scaleFormat(860, -6)).toEqual(DESKTOP_SCALE);
});
it('fits as many notes as keep their desktop share, never fewer than 4', () => {
  const share = (860 - headerWidth(0, false)) / 15;
  expect(scaleFormat(headerWidth(0, false) + 8 * share, 0).notesPerLine).toBe(8);
  expect(scaleFormat(1100, 0)).toEqual({ width: 1100, notesPerLine: Math.floor((1100 - headerWidth(0, false)) / share) });
  expect(scaleFormat(100, 0).notesPerLine).toBe(4);
});
it('fits a preview: 1:1 from 8 notes up, else 8 notes scaled down', () => {
  expect(scaleFit(860, 0)).toEqual({ format: DESKTOP_SCALE, zoom: 1 });
  const eight = headerWidth(0, false) + 8 * ((860 - headerWidth(0, false)) / 15);
  const small = scaleFit(eight / 2, 0);
  expect(small.format.notesPerLine).toBe(8);
  expect(small.zoom).toBeCloseTo(0.5, 2);
});
it('lays a scale out in the format: lines of notesPerLine notes, as wide as the format', () => {
  // a two-octave C major: 15 notes. Desktop: one line; at 8 notes a line: 8 + 7.
  // scaleLines({...props}).map(l => l.notes) → [15]; with format { width, notesPerLine: 8 } → [8, 7];
  // the rendered [data-line-box] has style width = format.width.
});
```

- [ ] **Step 2: Run them to see them fail** — `npx vitest run src/render/ScaleStaff.test.tsx` → FAIL (`scaleFormat` not defined).
- [ ] **Step 3: Implement.** `layoutLine` takes the format: `step = (format.width − header) / format.notesPerLine`, `end = last ? header + step·n : format.width`; the line box and the svg use `format.width`. `scaleLines` slices by `format.notesPerLine`. The note share is `(860 − header(sig)) / 15` with `header = headerWidth(sig, false)`; `scaleFormat` floors the notes per line, clamps at 4, keeps `width` as given (rounded down to a whole unit). `scaleFit` returns `{ format: scaleFormat(available, sig), zoom: 1 }` when that holds at least 8 notes, else the 8-note width and `zoom = available / that width`.
- [ ] **Step 4: Run** `npx vitest run src/render src/pdf` → PASS; the PDF tests and `e2e/pdf-scale.spec.ts` stay as they are (the PDF passes no format).
- [ ] **Step 5: Commit** — `feat: a scale's line takes a format: width and notes per line`.

### Task 2: Split the Scales page into parts and the desktop layout

**Files:**
- Create: `src/pages/scales/scalesParts.ts`, `src/pages/scales/DesktopScales.tsx`
- Modify: `src/pages/Scales.tsx`, `src/pages/Scales.module.css` (moves only)
- Test: `src/pages/Scales.test.tsx` (unchanged, must pass)

**Interfaces:**
- Produces `ScalesParts` (in `scalesParts.ts`), the pieces a layout places, each ready to render:
  `caption: string; staff: ScaleStaffProps; scale: ScaleResult; sig: number;`
  `instrument: ReactNode` (the labelled select), `scaleType: ReactNode` (the select, desktop) and `scaleTypes: { value: ScaleId; content: string }[]` with `scaleId` and `setScale(id)` (for the touch row), `keys: ReactNode` (the key Segmented with its "Name keys by" row), `keyChips` data `{ id: string; name: string; content: ReactNode }[]` with `keyId` and `setKey(id)`,
  `range: ReactNode; direction: ReactNode; options: ReactNode` (chart style, recorder system, the two checkboxes), `alternates: ReactNode | null` (the "n notes have alternate fingerings" line with Reset),
  `summary: string` (the folded line's text, §4.2: "1 octave · up", "2 octaves · up & down · sounds in"),
  `notices: ReactNode` (PDF error, Play mode load failure, Fingering load failure, the status region), `playMode: { node: ReactNode; enter(): void; buttonRef; intent }`, `pdf: { busy: boolean; download(): void }`, `print(): void`,
  `fingering: { wanted: boolean; toggle(): void; buttonRef; open(index: number): void; close(): void; panel(variant: FingeringVariant): ReactNode | null }`, `renderUnderChart`, `openPanel(index)`.
- `Scales.tsx` keeps every hook and handler it has today, builds `ScalesParts`, and returns `<DesktopScales parts={parts} />` (Task 3 adds the touch branch).

- [ ] **Step 1:** Move today's JSX into `DesktopScales` reading only from `parts`; keep every class, id, label and data attribute.
- [ ] **Step 2:** `npx vitest run src/pages/Scales.test.tsx` → PASS unchanged; `npx playwright test e2e/scales.spec.ts --project=desktop` → PASS; `npx tsc -b` clean.
- [ ] **Step 3:** Unit test `summary`: `summaryOf({ range: 'two', direction: 'updown', by: 'sound' }, true)` → `'2 octaves · up & down · sounds in'`; `(…'one','up','read', true)` → `'1 octave · up'`; the key naming is left out on a non-transposing instrument. (Export `summaryOf` from `scalesParts.ts`.)
- [ ] **Step 4: Commit** — `refactor: Scales page builds parts; the desktop layout moves to DesktopScales`.

### Task 3: TouchScales, phone and tablet

**Files:**
- Create: `src/pages/scales/TouchScales.tsx`, `src/pages/scales/TouchScales.module.css`, `src/pages/scales/useScaleFit.ts`, `src/ui/touch/FoldCard.tsx` (+ `.module.css`)
- Modify: `src/pages/Scales.tsx` (the touch branch, lazy), `src/pages/sheet/Inspector.tsx` (use `FoldCard`), `bundle-budget.json`, `scripts/bundle-layers/layers.ts` if new chunks need a layer
- Test: `src/pages/scales/TouchScales.test.tsx`, `src/ui/touch/FoldCard.test.tsx`

**Interfaces:**
- Consumes: `ScalesParts` (Task 2), `scaleFit` and `ScaleStaffProps.format` (Task 1), `BottomSheet` and `TouchPopover` (`src/ui/touch`), `FingeringPanel` variants `'sheet'` and `'panel'`.
- Produces: `FoldCard({ title, value?, note?, warn?, open, onToggle, children })`, the inspector's `Card` (`src/pages/sheet/Inspector.tsx`) moved to `src/ui/touch/FoldCard.tsx` and reused by the inspector; `useScaleFit(ref: RefObject<HTMLElement>, sig: number): { format: ScaleFormat; zoom: number }` (content-box width of `ref`, as `usePaperFit` measures); `export const touchScalesModule = lazyModule(() => import('./scales/TouchScales'))`, default export `TouchScales({ parts, phone }: { parts: ScalesParts; phone: boolean })`.

Layout (design §4): instrument select; scale-type row (`scaleTypes` as buttons with `aria-pressed`, a row that scrolls sideways on the phone and wraps on the tablet); key row (`keyChips`, same rule, the current chip scrolled into view on the phone when it is not visible: `scrollIntoView({ inline: 'center', block: 'nearest' })` on mount and on key change); `FoldCard title="Settings"`-style line with `value={parts.summary}` holding range, direction, options and alternates, folded by default, its open state stored as `touchSettingsOpen` with the Scales settings (`fingerscore.scales`); the Play mode button (`parts.playMode`, full width on the phone, ≥ 52 px tall, primary); the preview (`ScalePaper` with `staff.format` and CSS `zoom` from `useScaleFit`, no `renderUnderChart`, `onChartClick` = `parts.openPanel`), wrapped `data-print-hide`; a desktop-format copy of the scale paper marked for print only (`data-print-scale`, hidden on screen); the ⋯ button (`aria-label="Share and more"`-style name "More") with Save as PDF and Print in a `BottomSheet` (phone) or `TouchPopover` (tablet); on the tablet also the Fingering button beside Play mode. The fingering: phone `BottomSheet` titled with `fingeringTitle` holding `parts.fingering.panel('sheet')`; tablet the docked `parts.fingering.panel('panel')` beside the preview, the preview's column narrowing. The page `h1` keeps its text and gets the screen-reader-only class on the phone (the frame shows "Scales").

- [ ] **Step 1: Write the failing tests** (`TouchScales.test.tsx`, rendering `Scales` with a stubbed coarse 390 × 844 and 820 × 1180 viewport as `TabletSheet.test.tsx` does):
  - phone: the order instrument → scale types → keys → the fold line ("1 octave · up") → "Play mode" button → preview; no element named "Fingering" button; `h1` "Scales with fingerings" present and visually hidden (class), no sideways overflow class on the page;
  - the fold opens on a tap and holds Range, Direction, Show alternate fingerings, Note names; its open state is stored;
  - a key chip tap changes the caption ("C major" → "D major");
  - a tap on a preview chart opens a dialog named "{note} · fingering" (phone) / the Fingering panel beside the preview (tablet);
  - "Play mode" button has the screen-icon paths and the text "Play mode", and opens the Play mode region;
  - the ⋯ menu holds "Save as PDF" and "Print";
  - tablet: Fingering button present; scale types and keys wrap (no scroll class).
  - `FoldCard.test.tsx`: the inspector's card tests move here (title, value, note, warn, toggle).
- [ ] **Step 2:** run → FAIL.
- [ ] **Step 3:** implement as above; the inspector imports `FoldCard` (its tests stay green).
- [ ] **Step 4:** `npx vitest run src/pages src/ui` → PASS; `npm run build && npm run check:bundle` within budget (add `src/pages/scales/TouchScales.tsx` at the measured size rounded up to the next KiB).
- [ ] **Step 5: Commit** — `feat: Scales on phone and tablet: a quick picker into Play mode`.

### Task 4: A scale's Play mode fills the width on touch

**Files:**
- Modify: `src/pages/Scales.tsx` (Play mode child), `src/ui/PlayMode.tsx` only if its function-child path needs the scale (it should not)
- Test: `src/pages/Scales.test.tsx` or `TouchScales.test.tsx`, `e2e/touch-play.spec.ts`

**Interfaces:**
- Consumes: `PlayContent` and the function child of `PlayMode` (`children: (format: LineFormat) => PlayContent`), `scaleFormat` (Task 1).
- On touch, Scales passes `children={format => ({ node: <ScalePaper caption staff={{ ...staff, format: scaleFormat(format.systemWidth, sig) }} />, lines: scaleLines(that staff).map(l => ({ beats: l.notes, height: l.height })) })}`; desktop keeps today's node child and `lines`.

- [ ] **Step 1: Write the failing tests:** unit — on touch (390 coarse) the Play mode paper's `[data-line-box]` width equals the format's system width and each line holds `scaleFormat(width, sig).notesPerLine` notes; desktop unchanged (15 notes, 860). e2e (phone, tablet projects): open /scales, tap "Play mode", close the how-to card, the paper fills the width (±2 px of the scroller minus 24) and the first line holds the expected notes at the opening zoom; A+ gives fewer notes per line.
- [ ] **Step 2:** run → FAIL. **Step 3:** implement. **Step 4:** `npx vitest run`, `npx playwright test e2e/touch-play.spec.ts` → PASS.
- [ ] **Step 5: Commit** — `feat: a scale's Play mode fills the width on touch, notes per line follow the zoom`.

### Task 5: Split the Fingerings page into parts and the desktop layout

**Files:**
- Create: `src/pages/fingerings/fingeringsParts.ts`, `src/pages/fingerings/DesktopFingerings.tsx`
- Modify: `src/pages/Fingerings.tsx`
- Test: `src/pages/Fingerings.test.tsx` (unchanged, must pass)

**Interfaces:**
- Produces `FingeringsParts`: `instrument: ReactNode` (label "for" + select), `settings: ReactNode` (Name notes as, Recorder system, Soprano shape — whichever apply), `summary: string` (§6.2: "You read", "It sounds · German fingering", "You read · Curved"), `noteRow: ReactNode` (`RangeStrip`), `staffPicker: ReactNode` (StaffPicker + Accidentals), `view: (opts: { onlyView?: string; foldKeys?: boolean }) => ReactNode` (the `FingeringView` with heading data), `alternates: ReactNode | null`, `title: ReactNode` (note name line). `Fingerings.tsx` keeps the URL state and the page keys.
- Export `summaryOf` as in Task 2, with tests: `({ by: 'sound', system: 'german' }, inst 'rs')` → `'It sounds · German fingering'`… (note naming only on transposing instruments; system only for recorders; shape only for the soprano sax).

- [ ] **Step 1–2:** move the JSX into `DesktopFingerings`; `npx vitest run src/pages/Fingerings.test.tsx` and `npx playwright test e2e/pages.spec.ts --project=desktop` → PASS unchanged.
- [ ] **Step 3:** `summaryOf` tests → PASS. **Step 4: Commit** — `refactor: Fingerings page builds parts; the desktop layout moves to DesktopFingerings`.

### Task 6: TouchFingerings, phone and tablet

**Files:**
- Create: `src/pages/fingerings/TouchFingerings.tsx`, `src/pages/fingerings/TouchFingerings.module.css`
- Modify: `src/pages/Fingerings.tsx` (lazy touch branch), `src/pages/fingerings/RangeStrip.tsx` (44 px cells under a coarse pointer, if not already), `bundle-budget.json`
- Test: `src/pages/fingerings/TouchFingerings.test.tsx`

**Interfaces:** `export const touchFingeringsModule`; default `TouchFingerings({ parts, phone }: { parts: FingeringsParts; phone: boolean })`; uses `FoldCard` (Task 3).

Phone (design §6.1): instrument; `FoldCard` with `value={parts.summary}` holding `parts.settings`, folded; the note row; the note line; `parts.view({ onlyView: <first view>, foldKeys: true })` with the view switch as in the Note sheet; alternates. No staff picker. `h1` screen-reader-only.
Tablet (§6.3): instrument and the fold line; the note row (wrapping, as on the desktop); two columns: left the note line and `parts.view({})` (both views where they fit); right, 300 px: `parts.staffPicker`, the alternates, Keys by finger unfolded. Heading visible.

- [ ] **Step 1: Write the failing tests:** phone order (instrument → fold "You read" → note row → name line → chart and drawing → alternates → "Keys by finger" folded); no staff picker on the phone; the fold opens and switches "It sounds" (URL gets `by=sound`); a note-row tap changes the note (URL `note=`); with a keyboard ↑ changes the note; tablet: two columns, the staff picker in the right column, Keys by finger unfolded; `h1` visually hidden on the phone only.
- [ ] **Step 2:** run → FAIL. **Step 3:** implement. **Step 4:** `npx vitest run src/pages src/ui` → PASS; build and `check:bundle` within budget (add `src/pages/fingerings/TouchFingerings.tsx`).
- [ ] **Step 5: Commit** — `feat: Fingerings on phone and tablet: a quick lookup`.

### Task 7: End-to-end coverage, accessibility states, docs

**Files:**
- Create: `e2e/touch-scales.spec.ts`, `e2e/touch-fingerings.spec.ts`
- Modify: `e2e/states.ts` (touch states for /scales and /fingerings, including the opened fold and the phone's Note sheet on Scales), `e2e/accessibility.spec.ts` (drop `scales`, `scales-*`, `fingerings` from `NO_PHASE_1_DESIGN` so their own controls are measured at 44 px on touch), `README.md` (the "Phone and tablet" section), `docs/open-points.md` (close the phase 1 checks on the doubled title)

- [ ] **Step 1:** e2e per Review Focus 1–5 and the design's §8: no sideways scroll on /scales and /fingerings in all three touch projects; chips and note cells ≥ 44 × 44; a key chip changes the caption; Play mode opens from the button and fills the width (Task 4 covers it, link it here); a preview tap opens the fingering; the fold changes the scale; Fingerings opened at `?inst=fl&note=C7` shows C7 in the phone's note row without a swipe; print emulation (`page.emulateMedia({ media: 'print' })`) shows the desktop-width scale (`[data-print-scale] [data-line-box]` width 860) and hides the preview.
- [ ] **Step 2:** `npx playwright test` (all projects) → PASS; `npx vitest run` → PASS; `npx tsc -b`; `npm run build && npm run check:bundle`.
- [ ] **Step 3:** README and open points; **Step 4: Commit** — `test: phone and tablet e2e for Scales and Fingerings; docs`.
