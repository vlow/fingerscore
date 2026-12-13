# fingerscore: Scales and Fingerings on phone and tablet — design

Status: draft for the owner, 2026-12-13. Follows `2026-12-04-fingerscore-phone-tablet-layout-design.md` (phase 1), whose form factors, frames, touch rules and decisions hold here unless this document says otherwise.

## 1. Intent

Phase 1 made the sheet page readable and playable on a phone and an iPad. Scales and Fingerings still render their desktop page inside the new frames. On a phone that means a long stack of controls before the music, a scale that scrolls sideways, and a Fingerings page about 2500 px tall. This phase gives both pages a phone and tablet layout built for how they are used there (owner, 2026-12-13):

- **Fingerings is a quick lookup while practising.** The instrument is in the player's hands and a note is in their head: its fingering must be on screen in a tap or two, large enough to read from the stand.
- **Scales is training.** The player picks a scale and plays it, from Play mode, often in several keys in a row. Picking must be fast, and the way into Play mode obvious.

## 2. Goals, non-goals, anti-goals

**Goals**

1. Scales on phone and tablet: instrument, scale type and key in reach; the rarely changed settings folded behind one line; a large Play mode button; the scale as a preview that fits the width (§4).
2. Play mode for a scale on phone and tablet fills the width with as many notes per line as fit at the zoom, as a sheet's Play mode does (§5).
3. Fingerings on phone and tablet: a swipeable row of notes, the fingering large below it, the rest folded or in a menu (§6).
4. The desktop pages and their download do not change (§7).

**Non-goals**

- New scale types, keys or fingering data. The domain stays as it is.
- Listening to a scale. Scales has no Listen today and gets none (owner, 2026-12-13).
- Start, Tracks and the static pages: they stay as phase 1 left them.

**Anti-goals** (phase 1's hold, and):

- A Play mode button that reads as "play the sound". The button is called **Play mode** and carries the screen icon it has on the sheet page and the start page (owner, 2026-12-13).
- A scale or a page that scrolls sideways on a phone or a tablet.

## 3. Approach

Three ways were considered (owner chose 1, 2026-12-13):

| | Approach | Trade-off |
|---|---|---|
| **1** | **Shared page logic, touch layouts as their own components**, as the sheet page does since phase 1 | A moderate refactor of `Scales.tsx` and `Fingerings.tsx`; the desktop markup and download stay as they are |
| 2 | CSS only: restyle today's pages for touch | Cheapest at first; a swipe row, a folded line and a large button change structure, so both layouts would ship to everyone |
| 3 | Separate touch pages | Cleanest markup; URL state, picks, the Fingering panel and the PDF written twice |

So each page splits like the sheet page (`SheetPage.tsx` → `sheetParts.ts`, `DesktopSheet`, `PhoneSheet`, `TabletSheet`):

- **`Scales.tsx`** keeps the state, the stored settings, the picks, Play mode, the Fingering panel and the PDF, and builds `ScalesParts`: the ready pieces (instrument select, scale-type picker, key chips, the settings cards, the paper, the notices, the actions). It renders `DesktopScales` (today's markup, moved as it is) or, in a touch layout, the lazy `TouchScales`.
- **`Fingerings.tsx`** likewise: state from the URL, the keys, `FingeringsParts` (instrument select, note row, fingering view, alternates, the settings), and `DesktopFingerings` or the lazy `TouchFingerings`.
- One touch component per page serves phone and tablet; CSS and the form factor set the differences (§4.3, §6.3). Each is its own chunk with a budget, like the phase 1 frames.

## 4. Scales on phone and tablet

### 4.1 Phone

```
Scales                                   ← the frame's large title
Alto sax (E♭) ⌄                     ⋯    ← the instrument menu, and More
SCALE
[ Major ][ Natural minor ][ Harmonic … ]  ← scale type: one row, swipes sideways
KEY
[ C ][ D♭ ][ D ][ E♭ ][ E ][ F ] …       ← key chips: one row, swipes sideways, the current one scrolled into view
  sounds E♭                               ← on a transposing instrument, under each chip as today
1 octave · up                        ▸   ← folded settings (§4.2)
┌─────────────────────────────────────┐
│  ▭  Play mode                        │  ← large, primary; opens Play mode on this scale
└─────────────────────────────────────┘
[ the scale, fitted to the width ]        ← preview (§4.4)
                                    ⋯    ← Save as PDF, Print (in the toolbar row or under the preview)
```

- **Instrument:** a menu under the frame's large title, as the tablet's toolbar has it under its title (§4.3): the instrument's name with a chevron, the system's select over it, 44 px tall. ⋯ ends the line. It stays Scales' own setting, as today (owner, 2026-12-13, direction A of the canvas board "iPhone Scales and Fingerings, one top").
- **The rows** have the tablet's small headings, Scale and Key, and its fade and teal pill (§4.3); no hairline between them on the phone.
- **Scale type:** the eight types as a segmented row that scrolls sideways when it does not fit, with the current one scrolled into view. Labels as today ("Major", "Natural minor", …).
- **Key:** today's chips (`keyChips`), one row that scrolls sideways, at least 44 × 44 px each. On a transposing instrument each chip keeps its second line, by the "Name keys by" setting.
- **Play mode button:** full width, at least 52 px tall, the primary colour, the screen icon and the words "Play mode". It does what today's Play mode button does.
- **No Fingering button on the phone** (my call): a tap on a note in the preview opens its fingering (§4.4). With a keyboard, I still opens it, as today; the shortcut list does not change.
- **⋯ menu:** Save as PDF and Print, in a popover or bottom sheet like the sheet page's More (phase 1 §6.1). PDF progress and errors show as today.
- **The page's heading:** the frame shows the large title "Scales"; the page's own `h1` ("Scales with fingerings") is kept for screen readers only, so the title is not shown twice. This closes phase 1's open check on /scales.

### 4.2 The folded settings

One line in the same white card style as the tablet inspector's cards (phase 1, owner 2026-12-12): what it holds at a glance, a chevron at the right, a tap unfolds it. Folded by default; whether it is open is kept per device with the other Scales settings.

- **The line:** range and direction, and on a transposing instrument the key naming when it is "Sounds in": "1 octave · up", "2 octaves · up & down · sounds in".
- **Inside:** Range, Direction, Name keys by (transposing instruments), Charts (saxophone and clarinet), Fingering system (recorder), Show alternate fingerings, Note names, and the line "n notes have alternate fingerings · m changed by you" with Reset all to auto. All as today's controls, at least 44 px tall.

### 4.3 Tablet

The sheet page's tablet pattern (`TabletSheet`, phase 1 §6.2–6.3): a toolbar, the page in a column, the inspector on the right (owner, 2026-12-13).

```
[▯]  Scales                        (▭ Play mode)  [⋯]  [◫]
     Alto sax (E♭) ⌄
──────────────────────────────────────────────────────────┬──────────────────
SCALE                                                     │ FINGERING  C4  ▾
[Major][Natural minor][Harmonic minor][Melodic mi░░       │  ‹   C4   ›
━                                                         │  chart · drawing
─────────────────────────────────────────────────         │
KEY                                                       │
[C][D♭][D][E♭][E][F░░                                     │
━                                                         │
SETTINGS  1 octave · up                              ▸    │  alternates …
[ scale preview, fitted to the column ]                   │
```

- **The toolbar** is the sheet's, sticky at the top: the sidebar button on the left, then "Scales" with the instrument under it as a menu (the system's select, its tap area 44 px tall), then Play mode, the one filled button (the screen icon and its name, in both orientations), ⋯ (Save as PDF, Print) and the inspector button. The frame shows no top bar of its own on /scales, as on /sheet: the toolbar's button opens the sidebar.
- **The column** holds the scale types and the keys, each under a small heading ("Scale", "Key") with a hairline between them, the folded settings (folded by default, as on the phone, with the alternates line inside) and the preview.
- **The inspector**, 300 px on the right, shows by default. It holds one card, Fingering, open, with the note's name on its line: the Fingering panel as the sheet's inspector has it, or "No note selected" until a note is tapped. The inspector button hides and shows it.
- **The page's heading** "Scales with fingerings" is for screen readers; the toolbar shows "Scales".
- **Scale types and keys swipe**, one row each, on the tablet as on the phone. A row that scrolls fades out at a side with more choices, and a short teal pill under it (28 × 4 px, no rail) slides along as it scrolls; a row that fits shows neither.
- Tablet portrait and landscape differ only in how many chips are in view.

### 4.4 The preview

The scale on the page, to glance at before playing: the caption, the staves with their charts, the legend, as today. It fits the column's width with the line rule of §5, so it never scrolls sideways.

- **A tap on a note** opens its fingering: on the phone in the Note sheet, on the tablet in the inspector's Fingering card (§4.3), which opens; a hidden inspector comes back (owner, 2026-12-13). The player picks alternates there; the ⇅ pills are hidden on touch, as on the sheet (phase 1 §5). The panel works as Scales' panel does today (my call): ‹ › step through the scale's notes, "Open in Fingerings ↗" stays, a pick changes the scale with no Undo toast (Scales has "Reset all to auto" instead of an undo history). A tap on another note shows that note; the Note sheet closes with Done or Esc; in the inspector, Esc clears the card to "No note selected". With a keyboard, I shows or hides the fingering; on the tablet it shows in the inspector and brings a hidden inspector back. When the inspector hides or shows, the preview's column widens or narrows and its lines reflow by §5.
- **A tap anywhere in a note's column** (its head, its name, its chart) selects it, with the sheet's selection mark, and opens its fingering; a tap on the selected note unselects it (owner, 2026-12-13). As on the sheet, a tap on a chart always opens the fingering and selects its note; closing the Note sheet keeps the note selected; unselected, the inspector keeps the last note; ‹ › move the selection with the panel; a change of scale, key, range, direction, instrument or recorder system clears it. The selection is not stored.
- **Printing and the PDF** keep today's desktop-width scale (my call): on touch the page also renders the desktop-format scale, hidden on screen and shown only in print, and the preview is hidden in print. The PDF is drawn from the scale's data, as today, and does not change.

## 5. A scale's line format

Today a scale's line is 860 units wide and holds 15 notes (`NOTES_PER_LINE` in `src/render/ScaleStaff.tsx`); on touch Play mode keeps that width (phase 1 §7, "a scale keeps its width in phase 1"). On a phone that makes the notes tiny.

- **Format:** `ScaleStaff` and `scaleLines` take a line width and a number of notes per line, as `layoutSystems` takes a `LineFormat`. Desktop, PDF and print pass today's 860 and 15; their output does not change.
- **Notes per line:** as many as give each note at least the share it has on the desktop line, `(860 − header) ÷ 15`, never fewer than 4. The spare width is shared out, as bars are on a sheet line.
- **Play mode on touch:** the scale takes Play mode's format function, as a sheet does since phase 1 (`children(format)` returning `{ node, lines }`, with `scaleLines` built for that format): the paper fills the width, the zoom sets the size, and the notes per line follow. A tap in Play mode turns the page or shows the controls, as for a sheet; it opens no fingering. The phone's opening zoom (75 %), the tablet's (100 %), the zoom cap and the how-to card apply unchanged.
- **The preview** uses the same rule at zoom 1 when the column is at least the width of 8 notes; below that it shows 8 notes per line and scales down to fit.
- **Play mode lines** (`scaleLines` → `PlayLine`) count notes per line as today, so auto-scroll keeps one note per beat.

## 6. Fingerings on phone and tablet

### 6.1 Phone

```
Fingerings                               ← the frame's large title
Alto sax (E♭) ⌄                          ← the instrument menu, as on Scales
NOTE  a dot marks notes with more than one fingering
[ B♭3 ][ B3 ][ C4 ][ C♯4 ][ D4 ] …       ← the whole range: one row, swipes sideways, the current note centred
You read                             ▸   ← folded settings (§6.2)
C5  written · sounds E♭4 · Standard
[ chart ]  [ drawing, with finger tags ] ← side by side, as in the tablet inspector
Fingerings 2: ● Standard  ○ Alternate 1  ← today's list
▸ Keys by finger                          ← folded, as in the inspector
```

- **The instrument** is the same menu as on Scales (§4.1).
- **The note row** is the tablet's (§6.3), out to the screen's edges: every note as a chip at least 44 × 44 px, in one row that swipes, with the fade and the teal pill and no page buttons; the current note is scrolled into view when the page opens and when the note changes by another way (a key, the URL). The dot that marks notes with more than one fingering stays. It comes before the folded settings, as on the tablet.
- **The staff picker and ♭ ♮ ♯ / octave buttons** (`StaffPicker`, `Accidentals`) are not shown on the phone: the note row replaces them. The page's keys (↑ ↓, Ctrl/⌘ ↑ ↓, A–G) keep working with a keyboard.
- **The fingering** is today's `FingeringView` as the phone's Note sheet shows it: the chart and the drawing side by side, the drawing one view of the instrument at a time with the view switch above it; Keys by finger folded (`foldKeys`).
- **The page's heading** as on Scales: the frame's large title shows, the page's `h1` is for screen readers. This closes phase 1's open check on /fingerings.

### 6.2 The folded settings

The same card line as on Scales. Folded by default.

- **The line:** the note naming and, where they apply, the recorder system or the soprano shape: "You read", "It sounds · German fingering".
- **Inside:** Name notes as (You read / It sounds, transposing instruments), Recorder system (recorder), Soprano saxophone shape (soprano saxophone), as today's controls.

### 6.3 Tablet

The board's layout (`AppIPad`, `AppIPadPortrait`, "fingerings"):

- **The toolbar** is Scales' (§4.3): the sidebar button, then "Fingerings" with the instrument under it as a menu. There is no Play mode and no ⋯. The frame shows no top bar of its own on /fingerings; the heading "Fingerings" is for screen readers (owner, 2026-12-13).
- **The note row** comes first, under the heading "Note" with the hint "a dot marks notes with more than one fingering": every note of the range as a chip in Scales' style, in one row that swipes, with the fade and the teal pill of §4.3. The current note scrolls into view; there are no page buttons. Notes above the normal range are shaded.
- **The folded settings** follow the note row.
- **Below it, two columns:** on the left the note's name and the fingering (chart and drawing, both views of the instrument where they fit); on the right, 300 px, the alternates and Keys by finger, unfolded.
- **The staff picker** stays on the tablet, at the top of the right column: on an iPad with room it is a second way to pick a note, by its place on the staff.

## 7. Desktop, modules and speed

- **Desktop:** `DesktopScales` and `DesktopFingerings` are today's markup, moved; the e2e and unit tests of the desktop pages pass unchanged. The desktop downloads nothing more: the touch components are their own chunks, and the shared parts are code the pages already run.
- **Chunks:** `TouchScales` and `TouchFingerings` load on a touch layout only, like phase 1's `PhoneSheet` and `TabletSheet`, each with a budget in `bundle-budget.json`.
- **Speed:** the pages are small; no target beyond phase 1's (a page shows within the time the sheet page does).

## 8. Tests

- **Unit:** the parts and the folded lines' text (`ScalesParts`, `FingeringsParts`), the notes-per-line rule (§5) with the desktop's 860 → 15 pinned, the touch components' structure per form factor, the note row's scroll to the current note.
- **e2e (phone, tablet portrait, tablet landscape):** no sideways scroll on /scales and /fingerings; key and note chips at least 44 × 44 px; a key chip changes the scale; Play mode opens from the button and its scale fills the width with the expected notes per line at the opening zoom; a tap on a preview note opens its fingering, and a tap on a note's head selects it with the sheet's mark and a second tap unselects it; the folded settings open and change the scale; the note row picks a note and scrolls to it.
- **Accessibility:** the touch states join the touch projects' state checks (scan, 44 px targets, focus).
- **Desktop:** today's Scales and Fingerings tests pass unchanged.

## 9. Decisions

- **Fingerings is a quick lookup, Scales is training from Play mode** (owner, 2026-12-13).
- **Approach 1:** shared page logic, touch layouts as their own components (owner, 2026-12-13).
- **The button is "Play mode", with its screen icon, not "Play"** (owner, 2026-12-13).
- **No Listen on Scales** (owner, 2026-12-13).
- **The tablet's Scales page follows the sheet's tablet layout:** a toolbar, the inspector with the Fingering card, no Fingering button (owner, 2026-12-13).
- **A calmer tablet toolbar, "A2" on the design canvas:** the instrument as a menu under the title, Play mode the one filled button; scale types and keys swipe in one row each, under headings, with a hairline between; the scroll shows by a fade and a teal pill, no button and no scrollbar (owner, 2026-12-13).
- **The tablet's Fingerings page takes the same toolbar and a note row that swipes** (owner, 2026-12-13, from the canvas board "Fingerings on the iPad, the Scales top bar").

## 10. Left to the builder

- The exact share of a note on a line (§5) and the preview's minimum of 8 notes, within reason after seeing them on the emulated phone.
- Where the ⋯ button sits on the phone's Scales (the row of the instrument, or under the preview).
- Whether the folded line's open state is kept per device (§4.2) or resets on each visit, if keeping it gets in the way of the settings' storage.
