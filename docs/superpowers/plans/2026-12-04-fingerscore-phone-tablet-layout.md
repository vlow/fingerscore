# Phone and tablet layout, phase 1: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make a sheet readable and playable on a phone and a tablet, after the owner's iPhone and iPad boards, without changing the desktop.

**Architecture:** A `useFormFactor()` hook picks one of four layouts from width and primary pointer. The line breaker takes a line format (`{ systemWidth, maxBars }`), so touch layouts break two or four bars per line at the screen's width and scale the paper with CSS `zoom`. The sheet page builds its content once and hands it to one of three frames (desktop, phone, tablet); the phone and tablet frames load as lazy chunks. Play mode gets touch tap zones, controls on demand and a format from its own width.

**Tech Stack:** React 18, TypeScript, CSS modules, react-router 7, zustand store (`useApp`), Vitest + Testing Library (jsdom), Playwright.

**Spec:** `docs/superpowers/specs/2026-12-04-fingerscore-phone-tablet-layout-design.md`. Boards: the owner's "fingerscore" Design artifact on claude.ai, files `project/AppPhone.dc.html`, `project/AppIPad.dc.html`, `project/AppIPadPortrait.dc.html`. Read them with the artifact tools (`list_artifacts` query "fingerscore", then `read_file`); each board's `notes` list states its rules. Paddings, sizes and wording not fixed here come from the board.

## Global Constraints

- Desktop (`pointer: fine` and width ≥ 768) does not change: same DOM, same CSS, same download. Every existing unit and e2e test passes unchanged.
- Layout table (CSS px): under 768 → `phone` (and a coarse pointer whose shorter side is under 500 → `phone`, Task 1 ruling); 768–1023 → `tabletPortrait` if `(pointer: coarse)`, else `desktop`; ≥ 1024 → `tabletLandscape` if coarse, else `desktop`. Never the user agent.
- Line formats: `DESKTOP_FORMAT = { systemWidth: 860, maxBars: 4 }`, `NARROW_FORMAT = { systemWidth: 430, maxBars: 2 }`. Touch layouts use desktop format when the available system width is ≥ 480 px, else narrow.
- PDF, print and desktop always use `DESKTOP_FORMAT`.
- Touch paper padding: 24 px top, 16 px sides (desktop 48 / 40).
- Touch targets in touch layouts ≥ 44 px.
- Phone: no Edit button. Tablet: Edit enters today's Edit mode.
- No service worker, no share target, no two-page spread, no new runtime dependency.
- Zero SonarCloud issues before the branch is called ready (`CLAUDE.md`): push, wait for the scan, `SONAR_BRANCH=<branch> node scripts/check-sonar.mjs` until it prints `no open issues`.
- Shortcuts (`CLAUDE.md`): no new shortcut in phase 1. Every new control is a touch control; the tablet with a keyboard keeps today's sheet and Play mode keys. Say so in the final summary.
- Bundle: `npm run check:bundle` passes; new lazy chunks get entries in `bundle-budget.json`.
- Prose in UI copy follows the boards' wording.

## Review Focus

1. **Rotating or resizing across 480 px of available width** (iPad Split View drag, phone rotation): the sheet re-lays once, keeps the selected note and keeps the bar at the top in view. Test in Task 4.
2. **An iPad with a Magic Keyboard / trackpad**: `pointer` stays `coarse`, so it keeps the tablet layout, and today's keys still work there. Test in Task 1 (coarse + `any-pointer: fine` → tablet) and Task 7 (keyboard keys on the tablet sheet).
3. **A desktop window narrowed below 768 px** gets the phone layout and must still work with a mouse: a click on a note opens the Note sheet, sheets close with Esc. Test in Task 6.
4. **The Imprint is one step from every page on the phone**, including the sheet page where the tab bar hides. Test in Task 5 and Task 6.
5. **A sheet with no selection, or a rest selected**, in the inspector and Note sheet: "No note selected" / "Rest", no crash. Test in Task 7 and Task 6.

---

## File Structure

| File | Responsibility |
|---|---|
| `src/shell/formFactor.ts` (create) | `FormFactor` type, `formFactorOf()`, `useFormFactor()` |
| `src/render/layout.ts` (modify) | `LineFormat`, the two formats, `formatFor()`, format-aware `breakSystems`/`layoutSystems` |
| `src/render/sheetLayout.ts` (modify) | `layoutSheet(..., format)`; `SheetLayout.format` |
| `src/render/SystemView.tsx`, `src/render/Paper.tsx`, `src/render/Paper.module.css` (modify) | read the width from `layout.format` |
| `src/pages/sheet/usePaperFit.ts` (create) | measure the paper, pick format and zoom, keep the reading position |
| `src/shell/frame/` (create) | `PhoneFrame.tsx`, `TabletFrame.tsx` and their CSS: tab bar, sidebar, titles |
| `src/ui/touch/` (create) | `BottomSheet.tsx`, `TouchPopover.tsx` and CSS: the shared touch primitives |
| `src/pages/sheet/sheetParts.ts` (create) | `SheetParts`: everything the sheet page hands to a frame |
| `src/pages/sheet/DesktopSheet.tsx` (create) | today's sheet page JSX, moved without change |
| `src/pages/sheet/PhoneSheet.tsx`, `TabletSheet.tsx` (create, lazy) | the touch sheet frames |
| `src/pages/sheet/KeySheet.tsx`, `MoreMenu.tsx`, `Inspector.tsx` (create) | the touch sheet's panels |
| `src/ui/PlayMode.tsx` (modify) | tap zones, controls on demand, format by width |
| `playwright.config.ts`, `e2e/touch-*.spec.ts` (modify/create) | phone and tablet projects |

---

### Task 1: Form factor

**Files:**
- Create: `src/shell/formFactor.ts`
- Test: `src/shell/formFactor.test.ts`

**Interfaces:**
- Produces: `type FormFactor = 'phone' | 'tabletPortrait' | 'tabletLandscape' | 'desktop'`; `formFactorOf(width: number, height: number, coarse: boolean): FormFactor`; `useFormFactor(): FormFactor`; `isTouchLayout(f: FormFactor): boolean` (true for the three non-desktop values).
- Ruling (controller, 2026-12-04): a coarse pointer whose shorter screen side is under 500 px is always `phone`, so an iPhone turned sideways (844 × 390) keeps the phone layout instead of tablet portrait. Width alone decides otherwise, as in the spec's table.

- [ ] **Step 1: Write the failing tests**

```ts
describe('formFactorOf', () => {
  it.each([
    [390, 844, true, 'phone'], [767, 900, false, 'phone'],
    [844, 390, true, 'phone'],                       // iPhone sideways
    [768, 1024, true, 'tabletPortrait'], [1023, 1180, true, 'tabletPortrait'], [768, 900, false, 'desktop'],
    [1024, 768, true, 'tabletLandscape'], [1180, 820, true, 'tabletLandscape'], [1024, 400, false, 'desktop'],
  ])('%i × %i, coarse %s → %s', (w, h, c, f) => expect(formFactorOf(w, h, c)).toBe(f));
});
describe('useFormFactor', () => {
  it('reads matchMedia before the first render and follows a change', () => { /* stub matchMedia for '(pointer: coarse)' and innerWidth; render a probe; assert first render text; fire resize to 1100; assert 'tabletLandscape' */ });
  it('keeps tablet when coarse and any-pointer: fine are both true (iPad with trackpad)', () => { /* stub both queries true at 1180 → 'tabletLandscape' */ });
});
```

- [ ] **Step 2: Run** `npx vitest run src/shell/formFactor.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement** in `src/shell/formFactor.ts`. The hook uses `useSyncExternalStore` over `matchMedia('(pointer: coarse)')` change events and `resize`; `getSnapshot` computes `formFactorOf(window.innerWidth, window.innerHeight, coarse)`. Only `pointer` decides, never `any-pointer`.
- [ ] **Step 4: Run** the test. Expected: PASS.
- [ ] **Step 5: Commit** `feat: form factor from width and primary pointer`.

---

### Task 2: Line format in the layout

**Files:**
- Modify: `src/render/layout.ts:8,131-180,228`, `src/render/sheetLayout.ts:14-19`
- Test: `src/render/layout.test.ts`

**Interfaces:**
- Produces:
  - `interface LineFormat { systemWidth: number; maxBars: number }`
  - `DESKTOP_FORMAT: LineFormat = { systemWidth: 860, maxBars: 4 }`, `NARROW_FORMAT: LineFormat = { systemWidth: 430, maxBars: 2 }`
  - `formatFor(availablePx: number): LineFormat`: `DESKTOP_FORMAT` at ≥ 480, else `NARROW_FORMAT`
  - `layoutSystems(doc: Doc, d: Derived, format: LineFormat = DESKTOP_FORMAT): BarsLayout`
  - `layoutSheet(doc: Doc, d: Derived, force: BandForce = {}, format: LineFormat = DESKTOP_FORMAT): SheetLayout`
  - `SheetLayout` gains `format: LineFormat`.

- [ ] **Step 1: Write the failing tests** in `layout.test.ts`:
  - `breaks at most two bars per line in NARROW_FORMAT`: an 8-bar doc of quarters → 4 systems of 2 bars; the bars' widths of each full system sum to `430 - headerWidth(sig, first)`.
  - `DESKTOP_FORMAT is the default`: `layoutSystems(doc, d)` deep-equals `layoutSystems(doc, d, DESKTOP_FORMAT)`.
  - `formatFor`: `formatFor(480)` is `DESKTOP_FORMAT`, `formatFor(479)` is `NARROW_FORMAT`.
  - `layoutSheet carries its format`: `layoutSheet(doc, d, {}, NARROW_FORMAT).format` is `NARROW_FORMAT`.
- [ ] **Step 2: Run** `npx vitest run src/render/layout.test.ts`. Expected: the four new tests FAIL.
- [ ] **Step 3: Implement.** `breakSystems` and `barWeight` take the format; replace `SHEET.systemWidth` and `MAX_BARS_PER_SYSTEM` there with `format.systemWidth` and `format.maxBars`. Remove `MAX_BARS_PER_SYSTEM`. Keep `SHEET.systemWidth` (the PDF and `ScaleStaff` still read it).
- [ ] **Step 4: Run** `npx vitest run src/render`. Expected: PASS, including `layoutSnapshot.test.tsx` and `layoutBands.snapshot.test.tsx` unchanged.
- [ ] **Step 5: Commit** `feat: line format for the line breaker`.

---

### Task 3: The paper draws at its layout's width

**Files:**
- Modify: `src/render/SystemView.tsx:260-268`, `src/render/Paper.tsx`, `src/render/Paper.module.css:2-5` and `.system`, `src/pages/sheet/useEditPanelSlot.tsx:102`, `src/pages/sheet/useAltFingering.tsx:43`
- Test: `src/render/Paper.test.tsx` (create if absent, else add)

**Interfaces:**
- Consumes: `SheetLayout.format` (Task 2).
- Produces: `Paper` sets `--system-w: {format.systemWidth}px` and `--paper-w: {format.systemWidth + 80}px` as inline style on `.paper`; CSS uses `width: var(--paper-w, 940px)` and `var(--system-w, 860px)`. `PaperProps` gains `touch?: boolean` (adds class `paperTouch`: padding `24px 16px 36px`, width 100 %) and `zoom?: number` (applied as `style.zoom` on the systems' wrapper, not on the heading).

- [ ] **Step 1: Write the failing tests:**
  - `draws systems at the narrow width`: render `Paper` with `layoutSheet(doc, d, {}, NARROW_FORMAT)`; every `[data-testid="system"]` has `width="430"` and `viewBox` starting `0 0 430 `.
  - `desktop paper is unchanged`: with the default layout, `.paper` has no `--system-w` other than 860 and systems have `width="860"`.
  - `touch paper scales the systems only`: with `touch` and `zoom={0.76}`, the systems' wrapper has `style.zoom === '0.76'` and the title input does not sit inside it.
- [ ] **Step 2: Run** `npx vitest run src/render/Paper.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.** `SystemView` reads `p.system`'s format through a new prop `systemWidth: number` passed by `Paper` from `layout.format.systemWidth`; `pillCentres(..., systemWidth)`. The two hooks clamp to `layout.format.systemWidth`; give `useAltFingering` the layout through its existing call in `SheetPage.tsx:111`.
- [ ] **Step 4: Run** `npx vitest run` and `npx playwright test e2e/core-path.spec.ts e2e/bands.spec.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: paper and systems take their width from the layout`.

---

### Task 4: Fit the paper to the screen

**Files:**
- Create: `src/pages/sheet/usePaperFit.ts`
- Test: `src/pages/sheet/usePaperFit.test.ts`

**Interfaces:**
- Consumes: `formatFor`, `LineFormat` (Task 2), `SheetLayout` (Task 2).
- Produces:
  - `fitOf(innerPx: number): { format: LineFormat; zoom: number }`, where `zoom = innerPx / format.systemWidth`, capped at 1.
  - `topBar(layout: SheetLayout, scrollTop: number, zoom: number): number`: the first bar of the system at the top of the view.
  - `systemTopOf(layout: SheetLayout, bar: number, zoom: number): number`: the scrollTop that puts the system holding `bar` at the top.
  - `usePaperFit(ref: RefObject<HTMLElement>, enabled: boolean): { format: LineFormat; zoom: number }`: a ResizeObserver on `ref`'s content box minus the touch padding (2 × 16); returns `{ DESKTOP_FORMAT, 1 }` when `!enabled`.

- [ ] **Step 1: Write the failing tests:**
  - `fitOf(326)` → `{ format: NARROW_FORMAT, zoom: 326 / 430 }`; `fitOf(790)` → `{ DESKTOP_FORMAT, 790 / 860 }`; `fitOf(1000).zoom === 1`.
  - `topBar` and `systemTopOf` round-trip: for a 16-bar doc laid out narrow, `topBar(L, systemTopOf(L, 9, 0.76), 0.76)` is the first bar of the system holding bar 9.
  - **Review Focus 1:** `re-layout keeps the reading position`: lay out 16 bars desktop, take `topBar` at the third system; lay out narrow; `systemTopOf(narrow, thatBar, z)` points at the system containing that bar.
- [ ] **Step 2: Run** `npx vitest run src/pages/sheet/usePaperFit.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the three pure functions and the hook. The hook only re-renders when the format or the zoom (rounded to 0.01) changes.
- [ ] **Step 4: Run** the test. Expected: PASS.
- [ ] **Step 5: Commit** `feat: fit the paper to its container in touch layouts`.

---

### Task 5: Touch frames for the app

**Files:**
- Create: `src/shell/frame/PhoneFrame.tsx`, `src/shell/frame/TabletFrame.tsx`, `src/shell/frame/Frame.module.css`, `src/shell/frame/frameModules.ts`
- Modify: `src/shell/App.tsx`, `src/shell/Footer.tsx` (export `LINKS` as `FOOTER_LINKS`), `bundle-budget.json`
- Test: `src/shell/frame/frames.test.tsx`, `e2e/touch-frame.spec.ts`

**Interfaces:**
- Consumes: `useFormFactor`, `isTouchLayout` (Task 1).
- Produces:
  - `phoneFrameModule`, `tabletFrameModule`: `lazyModule(() => import(...))` in `frameModules.ts`.
  - `PhoneFrame({ children }: { children: ReactNode })`: large title per route, tab bar Sheets (`/`) · Scales · Fingerings with the board's icons, footer links and theme at the end of the content. Tab bar hidden on `/sheet`.
  - `TabletFrame({ children, portrait }: { children: ReactNode; portrait: boolean })`: sidebar (320 px) with "I play {instrument}", the three sections, footer links, theme. Landscape: fixed, hideable. Portrait: hidden, slides over a dim layer, closes on dim tap, link tap or Esc.
  - `useSidebar(): { open: boolean; toggle(): void }` (context from `TabletFrame`), for the sheet toolbar's sidebar button.
  - App: `desktop` renders today's tree unchanged; a touch layout renders the frame chunk around `<Routes>`, without `Header` and `Footer`. While the chunk loads, render the routes bare (no flash of the desktop header).

- [ ] **Step 1: Write the failing tests:**
  - `desktop keeps Header and Footer`: with matchMedia stubbed to fine pointer at 1300, `App` renders `banner` and `contentinfo` roles, no tab bar.
  - `phone shows the tab bar with three tabs`, `Sheets` is current on `/`; `tab bar hidden on /sheet`.
  - **Review Focus 4:** `phone: Imprint reachable on /`: a link named "Imprint" is in the document on `/`, `/scales`, `/fingerings`.
  - `tablet portrait: sidebar closed, opens over the content, closes on Esc`.
  - E2E `touch-frame.spec.ts` (projects from Task 9): no sideways scroll at 390 × 844 on `/`, `/scales`, `/fingerings`, `/terms`.
- [ ] **Step 2: Run** `npx vitest run src/shell/frame`. Expected: FAIL.
- [ ] **Step 3: Implement** after the boards: safe-area insets with `env(safe-area-inset-*)`, controls ≥ 44 px. Add `viewport-fit=cover` to the viewport meta in `index.html`. Add budget entries for both frame chunks (measure, then `npm run check:bundle -- --propose` for the numbers).
- [ ] **Step 4: Run** `npx vitest run`, `npm run build && npm run check:bundle`. Expected: PASS; the shell's size within 1 KB of before.
- [ ] **Step 5: Commit** `feat: phone tab bar and tablet sidebar frames`.

---

### Task 6: Sheet page parts and the phone sheet

**Files:**
- Create: `src/pages/sheet/sheetParts.ts`, `src/pages/sheet/DesktopSheet.tsx`, `src/pages/sheet/PhoneSheet.tsx`, `src/pages/sheet/PhoneSheet.module.css`, `src/pages/sheet/KeySheet.tsx`, `src/pages/sheet/MoreMenu.tsx`, `src/ui/touch/BottomSheet.tsx`, `src/ui/touch/BottomSheet.module.css`
- Modify: `src/pages/SheetPage.tsx`, `src/ui/fingering/FingeringPanel.tsx`, `bundle-budget.json`
- Test: `src/pages/sheet/PhoneSheet.test.tsx`, `src/ui/touch/BottomSheet.test.tsx`

**Interfaces:**
- Consumes: `useFormFactor` (1), `usePaperFit` (4), `Paper` `touch`/`zoom` (3), `layoutSheet(..., format)` (2).
- Produces:
  - `SheetParts` in `sheetParts.ts`: the values `SheetPage` computes today and every frame needs: `doc`, `derived`, `layout`, `paper: ReactNode`, `cards: { instrument, key, range, show, detected, text: ReactNode }`, `listen: { playing: boolean; toggle(): void; tempo: ReactNode }`, `enterPlayMode(): void`, `undo: { can: boolean; run(): void }`, `redo: { can: boolean; run(): void }`, `file: ReturnType<typeof useFileActions>`, `banners: ReactNode`, `selectedId: string | null`, `select(id: string | null): void`, `fingeringPanel(variant: 'sheet' | 'inspector'): ReactNode | null`, `mode`, `changeMode`.
  - `SheetPage` computes `SheetParts` and renders `<DesktopSheet parts>`, or the lazy `PhoneSheet` / `TabletSheet`. This is the page's only branch on form factor.
  - `BottomSheet({ title, open, onClose, children }: { title: string; open: boolean; onClose(): void; children: ReactNode })`: `role="dialog"`, `aria-modal`, grabber, Done button, scrim, Esc closes, focus returns to the opener.
  - `FingeringPanelProps` gains `variant?: 'panel' | 'sheet' | 'inspector'` and `lyric?: string`. `'sheet'`: title "{note} · fingering", lyric under the name, link text "See it on the instrument". `'panel'` is today's output.
  - `KeySheet({ parts })`: instrument, key stepper and "sounds" line (from `KeyBridge`), fit check (Range card content), key chips (one per key from `rankShifts` whose shift fits the range; tap applies it as `KeyBridge`'s `onShift` does), Show on sheet switches.
  - `MoreMenu({ parts, onClose })`: Save state, Share… (only when `navigator.canShare?.({ files: [file] })`), Download, Save as PDF, Print, Change track (when today's `changeTrack`), Detected in file, Delete sheet, theme, footer links. Used inside `BottomSheet` on the phone and `TouchPopover` on the tablet (Task 7).

- [ ] **Step 1: Write the failing tests:**
  - `DesktopSheet renders today's page`: the existing `SheetPage` tests pass unchanged with a fine pointer (run them; no new assertions).
  - Phone (matchMedia coarse at 390): top bar has "Sheets" back link, the title and a "More" button; the line "{instrument} · {key}" with "Change"; bottom toolbar has exactly Key, Listen, Play mode (no Edit).
  - `tap a note opens the Note sheet`: click a note column → a dialog titled "{note} · fingering" with the alternates and "See it on the instrument".
  - `picking an alternate shows an undo toast`: pick "Alternate 1" → toast "Fingering changed" with action "Undo"; running it restores the fingering.
  - **Review Focus 5:** `a rest selected shows Rest`; `‹ › skip rests`.
  - **Review Focus 3:** `mouse at 700 px wide`: with a fine pointer at 700, a click on a note opens the Note sheet; Esc closes it and focus returns to the paper.
  - **Review Focus 4:** `More sheet holds the Imprint link`.
  - `Share hidden without file sharing`: `navigator.canShare` undefined → no "Share…"; "Download" present.
- [ ] **Step 2: Run** `npx vitest run src/pages/sheet src/ui/touch`. Expected: new tests FAIL.
- [ ] **Step 3: Implement.** Move today's return JSX of `SheetPage` into `DesktopSheet` unchanged first, run the suite, then build `SheetParts` and the phone frame. In touch layouts pass `renderUnderChart={undefined}` (no ⇅ pills) and `touch`/`zoom` to `Paper`. A tap on a note column selects it and opens the Note sheet. Listen's tempo field opens from a ▾ beside Listen.
- [ ] **Step 4: Run** `npx vitest run`, `npx playwright test`. Expected: PASS; desktop specs unchanged.
- [ ] **Step 5: Commit** in two commits: `refactor: sheet page content as SheetParts with DesktopSheet` (the move), then `feat: phone sheet page with Key, Note and More sheets`.

---

### Task 7: The tablet sheet and inspector

**Files:**
- Create: `src/pages/sheet/TabletSheet.tsx`, `src/pages/sheet/TabletSheet.module.css`, `src/pages/sheet/Inspector.tsx`, `src/ui/touch/TouchPopover.tsx`
- Modify: `bundle-budget.json`
- Test: `src/pages/sheet/TabletSheet.test.tsx`

**Interfaces:**
- Consumes: `SheetParts`, `MoreMenu`, `FingeringPanel` variant `'inspector'` (6), `useSidebar` (5), `useFormFactor` (1).
- Produces:
  - `TabletSheet({ parts, portrait }: { parts: SheetParts; portrait: boolean })`.
  - `Inspector({ parts, placement }: { parts: SheetParts; placement: 'side' | 'bottom' })`: `'side'` 300 px on the right (landscape); `'bottom'` three columns under the paper (portrait): note, key, Show on sheet with instrument. Note column: `fingeringPanel('inspector')`, or "No note selected" with "Tap a note to see its fingering here." when nothing is selected.
  - `TouchPopover({ anchor, open, onClose, children })`: the tablet's "Share and more" menu.

- [ ] **Step 1: Write the failing tests** (matchMedia coarse at 1180 and at 820):
  - Toolbar order: Sidebar, Sheets, title, Listen, Edit, Play mode, Share and more, Inspector. At 820 the Play mode button is icon-only with `aria-label="Play mode"`.
  - `tap a note fills the inspector, no dialog opens`.
  - **Review Focus 5:** `no selection shows "No note selected"`.
  - `Edit enters today's Edit mode`: Edit → mode switch Notes · Lyrics · Chords visible, Undo and Redo in the toolbar, the button reads Done.
  - **Review Focus 2:** `keyboard keys work on the tablet sheet`: with a note selected, ArrowRight moves the selection (today's `useSheetKeys`).
  - `inspector button hides and shows the inspector`; `portrait docks it under the paper`.
- [ ] **Step 2: Run** `npx vitest run src/pages/sheet/TabletSheet.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement** after the iPad boards. The paper's available width follows the sidebar and inspector (`usePaperFit` observes the paper column). The shortcuts (Keys) button shows in the toolbar only when `useHasKeyboard()` is true, as today. The Lyrics & chords card shows in the inspector only in Edit mode.
- [ ] **Step 4: Run** `npx vitest run`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: tablet sheet page with inspector`.

---

### Task 8: Play mode on touch

**Files:**
- Modify: `src/ui/PlayMode.tsx:20-24,54,111-117,263-267,317`, `src/ui/PlayMode.module.css`, `src/pages/SheetPage.tsx:220-223` (or `sheetParts.ts`), `src/pages/Scales.tsx:209`
- Test: `src/ui/PlayMode.test.tsx`

**Interfaces:**
- Consumes: `useFormFactor`, `isTouchLayout` (1), `formatFor`, `layoutSheet(..., format)` (2).
- Produces:
  - `Props.children` becomes `ReactNode | ((format: LineFormat) => { node: ReactNode; lines: PlayLine[] })`, and `lines` becomes optional (required when `children` is a node). The sheet passes a function that lays out with the given format and returns `Paper` with `sheetLines(...)`; Scales keeps passing a node and its lines.
  - `edgeOf(f: FormFactor): number`: `0.12` desktop, `1/3` phone, `0.25` tablet.
  - In touch layouts the format is `formatFor(width / (zoom / 100) - 24)`.

- [ ] **Step 1: Write the failing tests:**
  - `edgeOf` values.
  - Touch (coarse at 390): the toolbar is hidden at start; a tap at x = 50 % shows it; another hides it. A tap at x = 30 % turns back; at x = 70 % turns forward.
  - Desktop: the toolbar shows at start; a tap at x = 30 % does nothing (today's 12 % edges).
  - `format follows zoom`: phone 390 wide, zoom 125 → children called with `NARROW_FORMAT`; phone 844 wide, zoom 100 → `DESKTOP_FORMAT`.
  - `no Listen button in Play mode` on touch.
  - Scales Play mode on touch: controls on demand work with a node child.
- [ ] **Step 2: Run** `npx vitest run src/ui/PlayMode.test.tsx`. Expected: new tests FAIL.
- [ ] **Step 3: Implement.** On touch the hint reads "Tap the edges to turn"; the keys card stays desktop-only. The scroll position survives a format change via `topBar`/`systemTopOf` (Task 4).
- [ ] **Step 4: Run** `npx vitest run`, `npx playwright test e2e/play-mode.spec.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: Play mode tap zones, controls on demand and format on touch`.

---

### Task 9: Touch e2e projects, speed check and docs

**Files:**
- Modify: `playwright.config.ts`, `e2e/accessibility.spec.ts`, `README.md`, `docs/open-points.md`
- Create: `e2e/touch-sheet.spec.ts`, `e2e/touch-play.spec.ts`

**Interfaces:**
- Consumes: everything above.

- [ ] **Step 1: Add projects** to `playwright.config.ts`: `desktop` (today's default, all specs), `phone` (390 × 844, `hasTouch: true`, `isMobile: true`), `tablet-landscape` (1180 × 820, `hasTouch: true`), `tablet-portrait` (820 × 1180, `hasTouch: true`). Touch projects run only `touch-*.spec.ts` and `accessibility.spec.ts` (`testMatch`). Chromium reports `(pointer: coarse)` only with `isMobile: true`, and `page.emulateMedia` cannot set the pointer, so set `isMobile: true` on the tablet projects too. A first test in each touch project asserts the form factor it gets.
- [ ] **Step 2: Write** `touch-sheet.spec.ts`: open the sample; no sideways scroll; a tap on a note shows its fingering (dialog on phone, inspector on tablets); the Key sheet/inspector − + changes the key; **Review Focus 1:** `setViewportSize` from 390 × 844 to 844 × 390 keeps the selected note selected and its bar in view.
- [ ] **Step 3: Write** `touch-play.spec.ts`: enter Play mode; edge taps turn; middle tap shows the controls; Done exits.
- [ ] **Step 4: Accessibility:** run the axe check on the touch projects; add a check that every button in touch layouts is ≥ 44 × 44.
- [ ] **Step 5: Speed check:** with the phone project and CPU throttled 4× (CDP `Emulation.setCPUThrottlingRate`), open the longest sample and a generated 200-bar sheet; record time to the first system and scroll frame time in the PR description. If the first system takes over 1 s, add `content-visibility: auto; contain-intrinsic-size: auto {systemHeight}px` to `.system` in touch layouts and measure again.
- [ ] **Step 6: Docs:** README gets a "Phone and tablet" section (layouts, what phase 1 covers, Edit hidden on phones); `docs/open-points.md` point 9 notes the emulated projects and that a real-device session is still open.
- [ ] **Step 7: Run** `npm run build && npm run check:bundle && npx vitest run && npx playwright test`. Expected: all PASS.
- [ ] **Step 8: Commit** `test: phone and tablet e2e projects; docs`.
- [ ] **Step 9: Sonar:** push, wait for CI's SonarCloud job, run `SONAR_BRANCH=claude/mobile-tablet-layout-e2b474 node scripts/check-sonar.mjs`, fix, repeat until `no open issues`.
