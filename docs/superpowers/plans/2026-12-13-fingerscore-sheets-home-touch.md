# The start page on phone and tablet (phase 3) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On phone and tablet, "/" shows a landing page (board B3) until the visitor enters the app or saves a sheet, then a Sheets home: your sheets first, New sheet (with Choose a part in place of the Tracks page) and Show all. The desktop start page stays as it is.

**Architecture:** As phases 1 and 2: `Start.tsx` keeps state and builds `StartParts`; `DesktopStart` is today's markup; lazy `TouchStart` (home, New sheet, Show all) and lazy `Landing` render on touch. Shared logic leaves three components so both layouts use it: the file import (`readImportFile`, from `DropZone`), the library view (`useLibrary`, from `Gallery`) and the part chooser (`useTrackChooser`, `TrackRows`, `TrackOptions`, from `Tracks`). A small shell module (`src/shell/landing.ts`) says whether "/" shows the landing page, for the page and the frames.

**Tech Stack:** React 18, TypeScript, Vite, CSS modules, react-router 7, zustand, Vitest (jsdom), Playwright (projects desktop, phone, tablet-landscape, tablet-portrait).

**Spec:** `docs/superpowers/specs/2026-12-13-fingerscore-sheets-home-touch-design.md` (builds on the phase 1 and phase 2 specs in the same folder). Boards: Design artifact `ec462602-8504-4d9a-93b3-c8a3c1def966` ("Sheets on the iPhone (phase 3)" incl. screen 4b, "Landing page, three drafts" B3, "Landing page B3 on the iPad", "Sheets home on the iPad (phase 3)").

## Global Constraints

- The desktop start page and Tracks page render and download as today: `DesktopStart` is today's markup moved; the Tracks page keeps its layout; existing desktop tests pass unchanged; no touch code in desktop chunks.
- Form factor only from `useFormFactor()` / `isTouchLayout()`; `Start.tsx` branches once.
- Landing copy is the owner's, verbatim (spec §4), "finger score(s)" included.
- Landing previews are pictures: `aria-hidden="true"`, no focusable element, `pointer-events: none`, framed (scale ≈ 0.9, rotate 1–1.5°, border, shadow), no caption.
- Touch targets ≥ 44 × 44 px; no sideways scroll of the page; swipe rows use phase 2's `SwipeRow`.
- The instrument menu is phase 2's `InstrumentMenu` (`src/ui/touch/TabletPage.tsx`); the tablet toolbar uses `TabletPage.module.css` (`p.top`, `p.toolbar`, `p.icon`, `TitleMenu`), New sheet as the one filled button styled like `TouchScales`' `button.playTool`.
- `Landing` imports nothing from `src/import` (first paint of a first-time touch visitor).
- Storage keys: library `fingerscore.library.v1` (unchanged), entered flag `fingerscore.entered` (`'1'` in localStorage).
- Zero SonarCloud issues (CLAUDE.md). No new keyboard shortcut (the start page has none); say so in the summary.
- Node 24 first in PATH; never `git stash`.

## Review Focus

1. Private browsing or blocked storage (`probe` fails): the entered flag cannot be stored — the landing page must still let the visitor in for this visit (in-memory flag), not loop back. Test in Task 4.
2. A visitor who deletes every sheet after entering: "/" stays the home (empty state), never the landing page. Test in Task 4.
3. A `.json` library dropped on the iPad drop area: it opens New sheet, adds the sheets, and the home's list refreshes. Test in Task 6.
4. A song whose parts are all unplayable (percussion only): Choose a part lists them disabled and Make the sheet is disabled, as on the desktop. Test in Task 7.
5. Rotating the iPad with New sheet open: the popover stays anchored to New sheet or closes cleanly; no stray scrim. Check in Task 10's e2e.

---

### Task 1: Split the start page into parts and the desktop layout

**Files:**
- Create: `src/pages/start/startParts.ts`, `src/pages/start/DesktopStart.tsx`
- Modify: `src/pages/Start.tsx`
- Test: `src/pages/Start.test.tsx` (unchanged, must pass)

**Interfaces:**
- Produces `StartParts`:
  `instId: InstId; instrumentName: string; setInstrument(id: InstId): void;`
  `prefs: { easyRegister: boolean; fewAccidentals: boolean }; setPrefs(p: Partial<StartParts['prefs']>): void;`
  `missingSheet: boolean; error: string | null; setError(e: string | null): void;`
  `acceptSong(song: ParsedSong): void;`
  `continueWith(song: ParsedSong, opts?: { play?: boolean; onChoose?(): void }): void` — one usable part: build and open the sheet; more: `onChoose` if given, else navigate to `/tracks`;
  `openDemo(file: string, opts?: { play?: boolean; onChoose?(): void }): Promise<void>`; `openSample(opts?)` (= `openDemo('Auld_Lang_Syne.mid', opts)`); `openTune(t: Tune, play: boolean): void`; `playSomething(): void`;
  `libraryVersion: number; bumpLibrary(): void; openUnsaved(doc: Doc, fileName: string): void`.
- `Start.tsx` builds the parts and returns `<DesktopStart parts={parts} />` (Task 5 adds the touch branch).

- [ ] **Step 1:** Move today's JSX into `DesktopStart` (it keeps its own `libraryOpen`, refs and ids); every class, id, label and data attribute unchanged.
- [ ] **Step 2:** `npx vitest run src/pages/Start.test.tsx src/shell/App.test.tsx` → PASS unchanged; `npx playwright test --project=desktop` → PASS (the start page is covered by acceptance, gallery and import specs); `npx tsc -b` clean.
- [ ] **Step 3: Commit** — `refactor: the start page builds parts; the desktop layout moves to DesktopStart`.

### Task 2: The file import as a function

**Files:**
- Create: `src/ui/importFile.ts`, `src/ui/importFile.test.ts`
- Modify: `src/ui/DropZone.tsx` (uses it; behaviour unchanged)

**Interfaces:**
- Produces `type ImportOutcome = { kind: 'song'; song: ParsedSong } | { kind: 'sheet'; entry: LibraryEntry } | { kind: 'library'; message: string } | { kind: 'unsaved'; doc: Doc; title: string; message: string } | { kind: 'error'; message: string }` and `readImportFile(file: File): Promise<ImportOutcome>` — `.json` goes through today's `addSheet`, anything else through `parseFile`, errors through `errorMessage`. Also export `ACCEPT_SONGS` (the song extensions) and `ACCEPT_SHEETS = '.json'` for the two touch file inputs.

- [ ] **Step 1: Failing tests:** a `.mid` fixture → `{ kind: 'song' }`; a saved sheet `.json` → `{ kind: 'sheet' }` and `listEntries()` grows by 1; a library export → `{ kind: 'library', message: '2 sheets added.' }` (today's text); garbage `.json` → `{ kind: 'error' }`; a sheet when storage is full → `{ kind: 'unsaved' }`.
- [ ] **Step 2:** run → FAIL. **Step 3:** implement; `DropZone.readFile` maps the outcome to its states. **Step 4:** `npx vitest run src/ui` → PASS (DropZone tests unchanged).
- [ ] **Step 5: Commit** — `refactor: the file import is a function the drop zone and the touch New sheet share`.

### Task 3: The library view's logic as a hook

**Files:**
- Create: `src/ui/library/useLibrary.ts`, `src/ui/library/useLibrary.test.tsx`
- Modify: `src/ui/Gallery.tsx` (uses it; markup unchanged)

**Interfaces:**
- Produces `useLibrary({ version, view }: { version: number; view: 'strip' | 'all' })` returning `{ entries: LibraryEntry[]; shown: LibraryEntry[]; now: Date; query; setQuery; fam; setFam; families: { fam: Family; count: number }[]; sort; setSort; confirmId; ask(id): void; keep(): void; remove(id): void; undo: (() => void) | null; error: string | null; note: string; importSheets(file: File): Promise<void>; exportAll(): void }` — exactly today's Gallery behaviour (search, family filter dropped when its last sheet goes, sort, delete with confirm, the undo toast, the storage alert, import and export). `shown` is the four newest for `'strip'`, the filtered and sorted list for `'all'`.

- [ ] **Step 1: Failing tests** with three saved sheets: `shown` length 3 → strip; `setQuery('auld')` filters in `'all'`; `remove(id)` then `undo()` restores; deleting the last sheet of a family clears `fam`.
- [ ] **Step 2–4:** FAIL → implement (move code, do not rewrite) → `npx vitest run src/ui` PASS, Gallery tests unchanged.
- [ ] **Step 5: Commit** — `refactor: Gallery's library logic moves to useLibrary`.

### Task 4: Whether "/" shows the landing page

**Files:**
- Create: `src/shell/storageKeys.ts`, `src/shell/landing.ts`, `src/shell/landing.test.ts`
- Modify: `src/state/library.ts` (key from `storageKeys`; `saveEntry` and `addSheets` call `markEntered()` on success)

**Interfaces:**
- Produces `LIBRARY_KEY = 'fingerscore.library.v1'`, `ENTERED_KEY = 'fingerscore.entered'`; `landingWanted(): boolean` (no entered flag and no library entry, read raw via `readJSON('local', LIBRARY_KEY)`); `markEntered(): void` (stores `'1'`, keeps an in-memory flag when storage is blocked, notifies); `useLanding(): { landing: boolean; enter(): void }` via `useSyncExternalStore`. Only `src/shell/*` imports — the shell layer check must stay green.

- [ ] **Step 1: Failing tests:** empty storage → `landingWanted()` true; after `markEntered()` false; a library entry present → false; `saveEntry` sets the flag (then delete all → still false: Review Focus 2); with `localStorage.setItem` throwing, `markEntered()` still makes `landingWanted()` false in this session (Review Focus 1); `useLanding` re-renders on `enter()`.
- [ ] **Step 2–4:** FAIL → implement → `npx vitest run src/shell src/state` PASS; `npm run build && npm run check:bundle` (shell layer unchanged in size within a few bytes).
- [ ] **Step 5: Commit** — `feat: the shell knows whether the touch start page shows the landing page`.

### Task 5: The touch Sheets home

**Files:**
- Create: `src/pages/start/TouchStart.tsx`, `src/pages/start/TouchStart.module.css`, `src/pages/start/TouchStart.test.tsx`, `src/pages/start/SheetList.tsx` (rows on the phone, cards on the tablet)
- Modify: `src/pages/Start.tsx` (touch branch: `landing ? <Landing/> : <TouchStart/>`, Landing comes in Task 8 — until then the home), `src/shell/frame/TabletFrame.tsx` (`OWN_TOOLBAR` gains `'/'`), `bundle-budget.json`

**Interfaces:**
- Consumes `StartParts` (Task 1), `useLibrary` (Task 3), `InstrumentMenu`, `TitleMenu`, `SwipeRow`, `MiniStaff`/Gallery's incipit for the cards.
- Produces `export const touchStartModule = lazyModule(() => import('./start/TouchStart'))`; default `TouchStart({ parts, phone }: { parts: StartParts; phone: boolean })`; a `newSheet` state (`open: boolean`) that Tasks 6 and 7 fill.

Layout (spec §5): phone — "I play" + `InstrumentMenu large`, `YOUR SHEETS` with Show all (link to `/?view=all`), the 4 newest as rows (`<Link>` to the sheet, a 44 px round Play mode button `aria-label="Play mode: {title}"`), `+ New sheet`, the tunes in a `SwipeRow`; no sheet yet → "Import a song" and "Try a sample" in their place. Tablet — `p.top` toolbar: Sidebar, `TitleMenu title="Sheets"`, `+ New sheet`; cards (3 landscape, 4 portrait) with Open and a Play mode pill; the dashed drop line (text verbatim: "Drop a song here, or drag one in from Files in Split View"); the tunes. The missing-sheet alert above Your sheets; tune/sample errors above the tunes. `h1` "Sheets" for screen readers (the phone frame shows the title).

- [ ] **Step 1: Failing tests** (390 × 844 and 1180 × 820, coarse): with 5 saved sheets the phone lists 4 rows, newest first, each a link to `/sheet?id=…` and a "Play mode: …" button linking to `…&mode=play`; Show all links to `/?view=all`; with none, "Import a song" and "Try a sample" show and no "Your sheets"; the instrument menu changes `useApp().instId`; tablet toolbar buttons are Sidebar and New sheet and the frame adds no sidebar button; 3 cards in landscape.
- [ ] **Step 2–4:** FAIL → implement → `npx vitest run src/pages src/shell` PASS; build + `check:bundle` with `src/pages/start/TouchStart.tsx` at the measured size rounded up to the next KiB.
- [ ] **Step 5: Commit** — `feat: the Sheets home on phone and tablet`.

### Task 6: New sheet

**Files:**
- Create: `src/pages/start/NewSheet.tsx` (+ `.module.css`), test in `TouchStart.test.tsx`
- Modify: `src/pages/start/TouchStart.tsx`

**Interfaces:**
- Consumes `readImportFile`, `ACCEPT_SONGS`, `ACCEPT_SHEETS` (Task 2), `StartParts`, `BottomSheet`, `TouchPopover`.
- Produces `NewSheet({ parts, phone, open, onClose, anchor, dropped }: { …; dropped?: File | null })` — `dropped` runs the import at once (the tablet drop area).

Contents (spec §6.1, verbatim labels): "Choose from Files" (input `accept={ACCEPT_SONGS}`), "Open a saved sheet or library" (input `accept=".json"`), the line "Nothing is uploaded. Only import songs you have the rights to." with the Terms of Use link, "Sample songs" (`TUNES`, a tap = `parts.openTune(t, false)`), "Key" with Easy register and Few ♯ and ♭ (`parts.prefs`). Outcomes: song → `parts.acceptSong` then `parts.continueWith(song, { onChoose: showChooser })`; sheet → navigate to it; library → close and navigate to `/?view=all`, `parts.bumpLibrary()`; unsaved → `parts.openUnsaved`; error → shown in the sheet (`role="alert"`). "Reading {file}…" while parsing.

- [ ] **Step 1: Failing tests:** New sheet opens a dialog named "New sheet" with the four parts; a `.mid` with one part navigates to `/sheet`; a library `.json` goes to `/?view=all` and the list refreshes (Review Focus 3, via `dropped` on the tablet); a broken file shows the error inside the dialog.
- [ ] **Step 2–5:** FAIL → implement → PASS → commit `feat: New sheet on phone and tablet`.

### Task 7: Choose a part

**Files:**
- Create: `src/pages/tracks/useTrackChooser.ts`, `src/pages/tracks/TrackRows.tsx`, `src/pages/tracks/TrackOptions.tsx`, `src/pages/start/ChoosePart.tsx`
- Modify: `src/pages/Tracks.tsx` (composes the three; layout unchanged), `src/pages/start/NewSheet.tsx`, `src/ui/PianoRoll*` only if a `width`/fluid prop is missing

**Interfaces:**
- Produces `useTrackChooser(song: ParsedSong)` → `{ rows, selected, recommended, reasons, opts, setOpts, choose(id), make(): void, error, previewing, togglePreview(track), length, low, high, bandLo, bandHi, instLabel, otherSources, lyricSources }` (today's `TrackChooser` state, moved); `TrackRows({ chooser, layout }: { chooser; layout: 'side' | 'stacked' })` — `'stacked'` puts the piano roll under the row across the width; `TrackOptions({ chooser })` — today's Selected hints, "From chords, keep" and the Extras selects; `ChoosePart({ song, onBack })`.

Layout (spec §6.2, board 4b): "‹ Back", "Choose a part", the file line ("{file} · {n} parts · {clock}. Pick the one you play on {instLabel}."), `TrackRows layout="stacked"`, a `FoldCard title="Options"` whose value says what is set (e.g. "Lyrics from Melody · no chord symbols") holding `TrackOptions`, and "Make the sheet from {name}" (`chooser.make`).

- [ ] **Step 1: Failing tests:** `Tracks.test.tsx` unchanged must pass; ChoosePart with a two-part fixture lists 2 radios, a piano roll per part, the Options fold closed, "Make the sheet from Melody" builds and navigates to `/sheet`; picking Harmony changes the button text; a percussion-only song shows its rows disabled and the button disabled (Review Focus 4).
- [ ] **Step 2–5:** FAIL → implement → `npx vitest run src/pages` PASS → commit `feat: Choose a part in New sheet, with the piano rolls under the parts`.

### Task 8: The landing page

**Files:**
- Create: `src/pages/start/Landing.tsx`, `Landing.module.css`, `Landing.test.tsx`
- Modify: `src/pages/Start.tsx` (touch: `useLanding().landing ? <Landing/> : <TouchStart/>`), `src/shell/frame/PhoneFrame.tsx` (no large title and no tab bar while `landing` on "/"; no large title on "/" with `?view=all`), `src/shell/frame/TabletFrame.tsx` (no top bar on "/", already from Task 5), `bundle-budget.json`

**Interfaces:**
- Consumes `useLanding` (Task 4), `repositoryUrl`, `MiniStaff`.
- Produces `export const landingModule = lazyModule(() => import('./start/Landing'))`; default `Landing({ phone, portrait }: { phone: boolean; portrait: boolean })`.

Content and layout: spec §4 verbatim. Phone: one column, "Open fingerscore" fixed at the bottom, "fingerscore" and "Open the app" at the top. Tablet: sticky top bar ("fingerscore", "Source" with the GitHub mark when `repositoryUrl` is set, "Open fingerscore"); landscape two-column hero and three step cards side by side; portrait stacked hero and step rows. The trust block: "Free.", "Open source.", "Private." rows and "View the source on GitHub" (dark button, 44 px) when `repositoryUrl` is set. Every "Open …" calls `enter()` and keeps the visitor on "/" (the home renders). `h1` is the headline.

- [ ] **Step 1: Failing tests:** coarse 390 × 844 with empty storage → the headline "Learn to play any song with finger scores." is the `h1`, no tab bar (`navigation "Main"` absent), the previews are `aria-hidden` and contain no focusable element; "Open fingerscore" → the home renders and `localStorage['fingerscore.entered'] === '1'`; with a saved sheet → no landing; tablet shows "Source" and "View the source on GitHub" linking to `repositoryUrl`; desktop (fine pointer) never shows it.
- [ ] **Step 2–5:** FAIL → implement → PASS; build + `check:bundle` with `src/pages/start/Landing.tsx` added at the measured size rounded up to the next KiB → commit `feat: the landing page on phone and tablet`.

### Task 9: Show all

**Files:**
- Create: `src/pages/start/ShowAll.tsx` (+ `.module.css`)
- Modify: `src/pages/start/TouchStart.tsx` (`?view=all` renders `ShowAll`)

**Interfaces:** consumes `useLibrary({ view: 'all' })`, `SheetList`.

Spec §7: "‹ Sheets" (link to "/") and "Edit" (toggles each sheet's delete button; Edit becomes Done); phone: that line above the large heading "Your sheets"; tablet: a toolbar "‹ Sheets · Your sheets · Edit". Search ("Search titles or instruments"), the family filter as chips, the sort select, the list (rows/cards), "Export all as JSON", "Import sheets"; today's "Delete? [Delete] [Keep]" confirm and undo toast.

- [ ] **Step 1: Failing tests:** `/?view=all` with 6 sheets lists 6; search narrows; Edit shows 6 delete buttons, Delete → confirm → the row goes and Undo brings it back; "‹ Sheets" returns to "/".
- [ ] **Step 2–5:** FAIL → implement → PASS → commit `feat: Show all, the library on phone and tablet`.

### Task 10: End-to-end, accessibility states, docs

**Files:**
- Create: `e2e/touch-start.spec.ts`
- Modify: `e2e/states.ts` (touch states: landing, home empty, home with sheets, new sheet open, choose a part, show all), `e2e/accessibility.spec.ts` if the new states need exclusions (none expected), `README.md` (the "Phone and tablet" list: start page, landing page, New sheet, Show all), the spec's §9 if a decision changed.

- [ ] **Step 1:** `touch-start.spec.ts` (phone, tablet-portrait, tablet-landscape): first visit shows the landing page; its previews take no focus (Tab never lands inside) and a tap on one does nothing; Open fingerscore → home, reload stays home; New sheet → Sample songs → Auld Lang Syne opens the sheet; a two-part fixture via "Choose from Files" (`setInputFiles`) shows Choose a part with 2 piano rolls, Make the sheet opens the sheet; with a saved sheet the home lists it and its Play mode button opens Play mode; `/?view=all` deletes and undoes; no sideways scroll on every state; targets ≥ 44 px; rotating the iPad with New sheet open leaves no stray scrim (Review Focus 5).
- [ ] **Step 2:** `npx playwright test` → all PASS; `npx vitest run` → PASS; `npm run build && npm run check:bundle` → within budget.
- [ ] **Step 3: Commit** — `test: the start page on phone and tablet end to end; docs`.
