# fingerscore: phone and tablet layout, phase 1 (reading and playing) — design

Date: 2026-12-04 · Status: approved by the owner in conversation on 2026-12-04

This document defines how fingerscore lays itself out on a phone and on a tablet, for reading a sheet and for Play mode. It is written for the builder. The design comes from the owner's boards on the fingerscore design canvas: "App · iPhone (390 × 844)" (`AppPhone.dc.html`), "App · iPad landscape (1180 × 820)" (`AppIPad.dc.html`) and "App · iPad portrait (820 × 1180)" (`AppIPadPortrait.dc.html`). The canvas is the owner's "fingerscore" Design artifact on claude.ai; the boards are its files `project/AppPhone.dc.html`, `project/AppIPad.dc.html` and `project/AppIPadPortrait.dc.html`. They are not in the repository: the builder reads them with the artifact tools, and each board's "notes" list states its rules. Where this document says "after the board", the board decides paddings, sizes and contents.

## 1. Intent

fingerscore is used today at a desk. The sheet paper is 940 px wide and scrolls sideways on anything narrower. A player who puts a phone or an iPad on the music stand cannot read the sheet without zooming and panning. Phase 1 makes a sheet readable and playable on those screens: the notes fit the width, a tap on a note shows its fingering, and Play mode turns pages by touch.

## 2. Goals, non-goals, anti-goals

**Goals**

1. Three layouts besides the desktop one, after the boards: phone, tablet portrait, tablet landscape (§4).
2. The sheet fits the screen width: fewer, wider bars per line instead of a sideways scroll (§5).
3. On the sheet page in View mode, every layout shows the selected note's fingering, the key with its − / + stepper and fit check, and the Show on sheet switches.
4. Play mode on a phone and a tablet: tap the edges to turn, the middle to show the controls (§7).
5. The desktop layout and its download do not change for a visitor with a mouse (§8).

**Non-goals (later phases)**

- The phone and tablet forms of editing (the docked note editor, the inspector as editor), import (the import sheet, drag and drop onto a drop area), the Sheets list of the phone board, Scales and Fingerings. Until then these pages keep today's reflowed layout inside the new frame (§4.4).
- Share target and offline cache (the boards' "share from Mail" and "offline cache"). The owner dropped both on 2026-12-04: no service worker (decision of 2026-11-26), and iOS Safari has no share target.
- App Store packaging. The app stays a web app.
- Edit on the phone. The Edit button is hidden in the phone layout until the touch editor comes (owner, 2026-12-04; §6.4).
- The two-page spread in Play mode on a tablet held sideways (owner, 2026-12-04; §7).

**Anti-goals**

- A desktop visitor sees a change, or downloads more.
- A sheet that scrolls sideways in any of the new layouts.
- A form factor guessed from the user agent string. iPadOS Safari presents itself as a Mac.
- Content components that branch on form factor throughout. A page picks its frame in one place (§3).

## 3. Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A** | **One component tree; a `useFormFactor()` hook picks the frame pieces (tab bar, sidebar, toolbar, inspector, bottom sheet); content components are shared** (chosen by the owner, 2026-12-04) | One sheet page to maintain; frame pieces can load as their own chunk per form factor. Risk: branching spreads into content; the rule in §2 holds it. |
| B | A page per form factor (`PhoneSheetPage`, `TabletSheetPage`, …) sharing store and hooks | Each layout reads cleanly, but page logic exists three times: duplication that SonarCloud flags, and every sheet feature lands three times. |
| C | CSS media queries only | Cannot change structure (tab bar against header, inspector against side cards), and the line width is computed in JavaScript (§5). |

## 4. Form factors and the frame

### 4.1 Detection

`useFormFactor()` returns `'phone' | 'tabletPortrait' | 'tabletLandscape' | 'desktop'` from two media queries, read with `matchMedia` before the first render and updated on change (rotation, Split View, window resize):

| Width (CSS px) | `pointer: coarse` | `pointer: fine` |
|---|---|---|
| under 768 | phone | phone |
| 768–1023 | tabletPortrait | desktop |
| 1024 and up | tabletLandscape | desktop |

The primary pointer decides. An iPad with a Magic Keyboard keeps `pointer: coarse` (the trackpad is a secondary pointer), so it keeps the tablet layout. A desktop window under 768 px gets the phone layout: it has nothing better today. A touch laptop has a fine primary pointer and keeps the desktop layout.

The names are the layouts, not devices: an Android tablet gets the tablet layouts, an iPad in narrow Split View gets the phone layout.

### 4.2 Phone frame (under 768)

- **Tab bar** at the bottom: Sheets (`/`) · Scales · Fingerings, icon over label, with the safe-area inset for the home indicator. It replaces the header's nav. It hides on the sheet page and in Play mode, as on the board.
- **Top:** a large title per page ("Sheets", "Scales", "Fingerings"). The header's brand and theme menu move: theme into the More sheet on the sheet page and to the end of the Sheets page, with the footer links.
- **Footer links** (About, Terms, Privacy, Imprint) stay reachable from every page: at the end of the content on pages with the tab bar, in the More sheet on the sheet page (§6.1).
- **Naming:** the header's "Songs" (which covers `/`, `/tracks` and `/sheet`) is "Sheets" in the tab bar, as on the board.

### 4.3 Tablet frame (768 and up, coarse pointer)

- **Sidebar**, 320 px: the instrument ("I play …"), Sheets · Scales · Fingerings, the footer links and the theme menu. The board's list of sheets in the sidebar comes with the library work of a later phase.
- **Both orientations:** the sidebar is hidden and slides in over the content from the sidebar button, over a dim layer, without changing the page's width. A tap on the dim layer or on a link closes it. The sidebar is used instead of the sheet, the inspector together with it, so only the inspector takes room from the paper (owner, 2026-12-12; the landscape board's fixed sidebar is dropped). The board's swipe from the left edge is left out: Safari uses that edge for Back.

### 4.4 Pages without a phase 1 design

Start, Tracks, Scales, Fingerings and the static pages render their content as today inside the new frame. Their existing `max-width` queries already reflow them (`e2e/pages.spec.ts` checks no sideways scroll at 320 px for `/` and `/terms`, and `/imprint` in a test of its own). The phone frame adds the title and the tab bar; the tablet frame the sidebar.

## 5. The sheet at the screen's width

The line breaker (`breakSystems` in `src/render/layout.ts`) fills up to `MAX_BARS_PER_SYSTEM = 4` bars into `SHEET.systemWidth = 860` units. A bar of eighths or longer always takes a quarter of the line, so a narrower line with the same maximum would only squeeze the notes.

**Desktop keeps today's sheet:** 940 px paper, 4 bars, sideways scroll when the window is narrow. Everything in this section applies only in the touch layouts (anti-goal 1).

- `layoutSystems` (`src/render/layout.ts`) and `layoutSheet` (`src/render/sheetLayout.ts`) take a **line format** `{ systemWidth, maxBars }` instead of reading `SHEET.systemWidth` and `MAX_BARS_PER_SYSTEM`. Desktop, PDF (its own `UNITS = 860` in `src/pdf/pageModel.ts`) and print pass today's `{ 860, 4 }`; their output does not change (the existing layout tests pin it).
- Every other reader of the fixed width takes the format from the layout: `SystemView.tsx` (SVG width, viewBox, `pillCentres`), `Paper.module.css` (`.paper` 940 px, `.system` 860 px become custom properties), `useEditPanelSlot.tsx`, `useAltFingering.tsx`. `ScaleStaff.tsx` and Play mode's `fitZoom` stay as they are in phase 1 (§7, §4.4).
- **Paper in touch layouts:** side padding 16 px instead of 40, top 24 px instead of 48. The paper is as wide as its container.
- **Scale:** the whole system box (SVG and the HTML placed in it) scales with CSS `zoom` = available system width ÷ format width, as Play mode already scales its paper. Pills and charts stay aligned because they scale with the notes.
- **Format by available system width** (the paper's inner width, after padding), in two steps, so lines break the same way across small width changes:

  | Available system width | Format | Example |
  |---|---|---|
  | over 860 px | the full width at zoom 1, as many bars as get 215 px each (860 ÷ 4) | iPad landscape with the inspector hidden (≈ 1100 px, 5 bars); added after the owner tried it, 2026-12-12 |
  | 480 to 860 px | 860 units, 4 bars | iPad portrait (≈ 790 px, zoom 0.92); iPad landscape with the inspector open (≈ 800 px, zoom 0.93); iPhone sideways (≈ 700 px, zoom 0.81) |
  | under 480 px | 430 units, 2 bars | iPhone upright (≈ 326 px, zoom 0.76) |

  (Builder's call to move the boundary by up to 60 px after seeing it on the emulated devices.)
- **Touch targets on the paper:** in touch layouts the ⇅ pills are hidden; alternates are picked in the Note sheet or the inspector (§6). A tap anywhere in a note's column (head, stem, chart) selects that note, so the scaled note is not the only target.
- A change of format re-lays the sheet once. The selected note and the reading position (the system at the top of the view) stay: after the re-layout the page scrolls to the system that holds the bar that was at the top.

## 6. The sheet page in View mode

### 6.1 Phone

After the phone board:

- **Top bar:** "‹ Sheets", the title, and a More button (⋯).
- **Under the title:** "{instrument} · {key} Change". It opens the Key sheet.
- **Paper:** full width, two bars per line (§5).
- **Bottom toolbar** (blurred, safe-area inset): Key, Listen, Play mode (the board also shows Edit; see §6.4).
- **Tap a note:** selects it, as a click does today, and opens the **Note sheet**. A second tap on the selected note unselects it, as a click does on the desktop (owner, 2026-12-12); the same holds on the tablet. It starts from today's `FingeringPanel` (`src/ui/fingering/FingeringPanel.tsx`), which already becomes a bottom sheet under 768 px and already sets a picked alternate with `setFingering`, one undo step per pick. Changes against today's panel: title "{note} · fingering" after the board; the note's lyric under its name; the link reads "Open in Fingerings ↗", as on the desktop: the panel already shows the note on the instrument (owner, 2026-12-12; the board's "See it on the instrument" is dropped). It keeps its ‹ › buttons for stepping through the song.
- **Undo after a pick:** a toast "Fingering changed · Undo" after each pick in the Note sheet or inspector. On a tablet in Edit mode the toolbar also holds Undo and Redo (§6.4).
- **Key sheet** (from the Key button or the line under the title): the instrument, − key +, the "sounds" line, the fit check, key chips, Show on sheet switches. It reuses the Fingerings for, Key & transposition and Show on sheet card contents. The key chips are new: one chip per key that fits the instrument's range, after the board; a tap sets that key.
- **More sheet:** Save state, Share… (the Web Share API with the sheet's file, shown only where the browser can share files), Download (the fingerscore file, always), Save as PDF, Print, the imported file with "Change track" when the sheet came from a multi-part file, Detected in file, Delete sheet, the theme, and the footer links (About, Terms, Privacy, Imprint).
- **Tempo:** the Listen button plays as today; a long press, or the ▾ beside it, opens the tempo field of today's `Transport`.
- **Banners and the jump notice** stay above the paper, as today.
- **Edit:** hidden on the phone in phase 1 (§6.4).

### 6.2 Tablet landscape

After the iPad landscape board:

- **Toolbar:** sidebar button, "‹ Sheets", title, Listen, Edit, Play mode, Share and more (⋯), inspector button.
- **Paper:** four bars per line beside the inspector (§5: about 800 px, zoom 0.93). Hiding the inspector gives the paper the full width with five bars per line on an 11" iPad. The sidebar opens over the paper and leaves its width alone.
- **Share and more (⋯):** a popover with the More sheet's items (§6.1), plus the instrument and Show on sheet: settings made once a sheet.
- **Inspector**, 300 px on the right, toggled from the toolbar: only what is used while reading (owner, 2026-12-12). Every section is the same white card whose heading line folds and unfolds it and says what it holds: **Fingering** (open; the note's name on the line; its fingering inside, or "No note selected · Tap a note to see its fingering here.", with Keys by finger folded inside it the same way) and **Key** (folded; "Key · F major · every note fits", or the notes out of range, on the line; the key stepper, the keys that fit and the range inside). Selecting a note opens the Fingering card. A tap on a note fills it; no sheet opens.

### 6.3 Tablet portrait

After the iPad portrait board:

- **Toolbar:** as landscape; Play mode is an icon with its name as `aria-label`; the title truncates first.
- **Inspector:** 300 px on the right, as in landscape, with the same content top to bottom (option C of the portrait board, owner, 2026-12-07). The paper reflows beside it: about 470 px, two bars per line. The toolbar button hides it, and the paper then takes the full width with four bars per line. A note tapped while it is hidden brings it back.

### 6.4 Edit in phase 1

The touch forms of editing come later.

- **Phone:** no Edit button (owner, 2026-12-04). Today's 360 px edit panel does not fit a phone's line of about 326 px, and a squeezed desktop editor would be thrown away when the board's docked editor comes. A sheet opened on a phone can still be read, played, transposed and given alternate fingerings.
- **Tablet:** the Edit button enters today's Edit mode: the mode switch (Notes · Lyrics · Chords) appears under the title, Undo and Redo join the toolbar, Edit reads Done, and the 360 px edit panels open under the system as today.

### 6.5 The desktop side cards

The desktop sheet page shows six cards beside the paper. In the touch layouts:

| Card | Phone | Tablet |
|---|---|---|
| Fingerings for (instrument) | Key sheet, top row | More menu |
| Key & transposition | Key sheet | Inspector, folded to one line |
| Show on sheet | Key sheet | More menu |
| Range check | Key sheet, as the fit check | Inspector, inside the key line |
| Detected in file | More sheet | More menu |
| Lyrics & chords | not in phase 1 (an Edit card) | Edit mode only |

The page bar's controls: Undo and Redo go to the tablet's Edit toolbar; the Fingering button is replaced by the tap on a note; the shortcuts (Keys) button shows only when a keyboard is known (`useHasKeyboard`, as today); Open file and New live on the Sheets page (`/`), which keeps them today; Download and the file chip go to the More sheet.

## 7. Play mode

Play mode (`src/ui/PlayMode.tsx`) already keeps the screen awake (Wake Lock), turns pages on PageUp / PageDown (pedals), turns on a tap at the left or right edge, and scrolls by a share of the visible height. Phase 1 adds:

- **Controls on demand (phone and tablet):** today's toolbar, with all its controls (Done, page n of m, first, ‹ ›, last, auto-scroll, tempo, metronome, A− A+, paper), is hidden while playing. A tap in the middle zone shows it and a tap there again hides it. The boards' Listen button is left out: Play mode has no audio by design. Desktop keeps today's toolbar.
- **Tap zones:** today the edges are 12 % of the width (`EDGE` in `PlayMode.tsx`). In touch layouts they become a third on the phone and a quarter on the tablet, as on the boards; the rest is the middle zone. Desktop keeps 12 %.
- **Full width and zoom (touch layouts):** the paper always fills the screen's width. The zoom (75–200 %, steps of 25) sets only how big the score is. A line holds as many whole bars as fit at that size: a bar gets at least the width it has on the desktop's 4-bar line (860 ÷ 4 = 215 px of system), more when its sixteenths need it, and the line's spare width is shared among its bars. A bar never breaks over two lines. So zooming in mostly means fewer bars per line, zooming out more; A+ and A− work at every step up to the limits. Touch Play mode opens at 75 % on a phone (2 bars upright, 4 sideways) and 100 % on a tablet (3 bars portrait, 5 landscape on an 11" iPad); a zoom the player chose is kept per device. Desktop Play mode is unchanged.
- **Scales:** the Scales page uses the same `PlayMode`. Controls on demand and the tap zones apply there too; the scale's own staff keeps its width in phase 1.
- **Tablet, both orientations:** one column, today's scroll model. The board's two-page spread comes later (owner, 2026-12-04): it needs a second page model beside today's.
- **Hint line:** "Tap the edges to turn" on touch layouts; today's keys card stays on desktop.
- **How-to card (owner, 2026-12-12):** touch Play mode opens with a card in the keys card's design that says what a tap does: previous page (left side), next page (right side), controls and Exit (middle), scroll (swipe). A tap anywhere, the card included, closes it and does nothing else. Where no keyboard is known, the controls' ? button brings it back. A checkbox on the card, "Don't show this when Play mode opens. Tap the middle, then ?, to see it again.", turns the opening card off on this device (in `fingerscore.playmode`); the ? button still shows it, with the box ticked, so it can be turned on again (owner, 2026-12-13).

## 8. Modules, download and speed

- **Chunks.** The frame pieces load as one chunk per touch layout: `frame-phone` (tab bar, bottom sheet, toolbar) and `frame-tablet` (sidebar, inspector, toolbar). `useFormFactor()` knows the layout before the first render, so the shell requests only that chunk; desktop requests neither. The builder measures both with the bundle check and states their size against today's first visit; if a chunk is under about 3 KB brotli, bundling it into the shell may beat a separate request.
- **No new dependencies.** Touch handling, media queries, Wake Lock and the Web Share API are browser APIs.
- **Re-layout cost.** Lines break in two width steps (§5), so resizing a window or hiding the inspector re-lays the sheet only when it crosses a step. Rotating a tablet re-lays once.
- **More systems on a phone.** Two bars per line doubles the systems; the sheet renders all systems at once today. The builder measures a long sheet (the longest sample, and a 200-bar sheet) on a throttled phone profile: time to first paint of the sheet page and scroll smoothness. If it falls short, `content-visibility: auto` on systems is the first remedy.
  - **As built (owner, 2026-12-13):** in the touch layouts the sheet page draws its first 4 systems at once and the rest 12 at a time after each painted frame; the systems not drawn yet hold their place at their height, so the page is as tall as the whole sheet. The form factor is read from the window once per change, not on every render of every component, since each read could lay the page out. `e2e/touch-speed.spec.ts` simulates one slow phone on every machine: the reference Mac slowed 4 times, the slowdown scaled by a fixed benchmark (25 ms on the reference). On the reference the 200-bar sheet shows its first system in about 800 ms (limit 1000 ms).

## 9. Tests

- **Unit:** `useFormFactor()` for each cell of the table in §4.1, and on change; `breakSystems` with `{ 430, 2 }` and `{ 860, 4 }`; the format step for container widths at each boundary.
- **E2E (Playwright):** projects for a phone (390 × 844, touch, coarse) and a tablet in both orientations (1180 × 820, 820 × 1180, touch, coarse). For each: the sheet page has no sideways scroll; a tap on a note shows its fingering (sheet on phone, inspector on tablet); Play mode turns on edge taps and shows controls on a middle tap. Desktop specs run unchanged.
- **Accessibility:** the existing axe check runs on the new projects; touch targets are at least 44 px in the touch layouts (the boards' rule), against 36 px on desktop.
- **Not tested:** a real phone and a real iPad (open point 9 in `docs/open-points.md`). The emulated projects run in Chromium; WebKit projects are added where the CI image allows.

## 10. Decisions

- **Edit on the phone:** hidden in phase 1 (owner, 2026-12-04).
- **Two-page spread:** later, not phase 1 (owner, 2026-12-04).
- **Share target and offline cache:** dropped (owner, 2026-12-04).
- **Tablet inspector content:** the note and the key only, Keys by finger and the key folded; the instrument and Show on sheet move to the ⋯ menu (owner, 2026-12-12).
- **Tablet sidebar:** an overlay in both orientations; it never narrows the sheet (owner, 2026-12-12).
- **Full-width sheet on wide tablets:** above 860 px of room the paper stays at 1:1 and fills the width with more bars a line (owner, 2026-12-12).
- **Tablet portrait inspector:** on the right, as in landscape, instead of docked under the paper (owner, 2026-12-07).
- **Full-width touch Play mode:** bars per line follow the zoom, the paper always fills the width; opening zoom 75 % on a phone, 100 % on a tablet (owner, 2026-12-04, after trying the iPad).
- **Detection by touch:** the primary pointer decides between tablet and desktop (§4.1), as the owner asked on 2026-12-04.

## 11. Left to the builder

- Component and file names beyond `useFormFactor()`, and how the frame chunk is split.
- Exact paddings, blur and safe-area handling, after the boards.
- How the bottom sheet handles drag to close (the board shows a grabber).
