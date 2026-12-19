# fingerscore: the start page on phone and tablet (phase 3) — design

Status: draft for the owner, 2026-12-13. Follows `2026-12-04-fingerscore-phone-tablet-layout-design.md` (phase 1) and `2026-12-13-fingerscore-scales-fingerings-touch-design.md` (phase 2), whose form factors, frames, touch rules and decisions hold here unless this document says otherwise. The boards are on the design canvas (Design artifact `ec462602-8504-4d9a-93b3-c8a3c1def966`, https://claude.ai/artifact/WBDUhsoYKye5cidfj9UUhK): "Sheets on the iPhone (phase 3)", "Landing page, three drafts" (B3), "Landing page B3 on the iPad" and "Sheets home on the iPad (phase 3)".

## 1. Intent

On a phone or an iPad the start page is today's desktop page reflowed: about 3100 px on an iPhone, with the hero, two numbered steps, key preferences, five tune cards and three feature cards before or around the saved sheets. On touch the owner uses fingerscore for two things (owner, 2026-12-13):

- **open a saved sheet and play it**, or
- **make a new one.**

So on touch "/" becomes an app's home screen: the saved sheets first, a New sheet button always in reach. A first-time visitor, who has no sheet yet, gets a landing page that says what fingerscore is and leads into the app (owner, 2026-12-13).

## 2. Goals, non-goals, anti-goals

**Goals**

1. A landing page on phone and tablet, shown at "/" until the first sheet is saved: board B3 (§4).
2. The Sheets home on phone and tablet: the instrument menu, Your sheets, New sheet, the tunes (§5).
3. New sheet as a bottom sheet on the phone and a popover on the tablet: files, a saved sheet or library, the samples, the key preferences; and Choose a part in the same sheet or popover, in place of the Tracks page (§6).
4. Show all: today's library view as its own page on touch (§7).

**Non-goals**

- The desktop start page. It stays as it is, and a desktop visitor sees no landing page (owner, 2026-12-13).
- Saved sheets in the tablet's sidebar (the December iPad board). Your sheets lead the home instead (my call, owner to confirm).
- Editing on touch, share target, offline cache: as in phase 1.

**Anti-goals**

- A desktop visitor sees a change, or downloads more (phase 1).
- A landing page that comes back once the visitor has a sheet, or that a returning visitor must click through every time.
- Demo pictures on the landing page that look like controls (owner, 2026-12-13: they are framed previews, §4).

## 3. Approach

As in phases 1 and 2 (owner's Approach 1, 2026-12-13, carried over): `Start.tsx` keeps the state, the import and the demo loading, and builds `StartParts`; `DesktopStart` renders today's markup unchanged; the lazy `TouchStart` renders the touch home, and the lazy `Landing` the landing page. The page branches once on `isTouchLayout(ff)`. The Tracks page's chooser becomes a component (`TrackChooser`) that the Tracks page and the touch New sheet both render.

Considered and left out:

- **The landing page at its own address (/welcome).** The owner chose "/" until the first sheet is saved; a second address adds a route to keep, for no gain.
- **Keeping the Tracks page on touch.** The import would jump to a page where the boards draw a sheet on the phone and a popover on the tablet.

## 4. The landing page (board B3)

Shown at "/" on a phone or tablet while **no sheet is saved and the visitor has not opened the app from it** (§4.3). The words are the owner's, from the board:

```
fingerscore                       Open the app        ← top: the name; the app link
Learn to play any song with finger scores.            ← headline
Create a finger score sheet for woodwinds from MIDI,
MusicXML, MuseScore or ABC files.
♡ Free and open source. No account, no ads.
1  Pick your instrument   Twelve woodwinds: saxophones, clarinet, flutes, recorders, the Xaphoon.   [framed preview]
2  Import a song          Import from any common format. All data stays on your device.          [framed preview]
3  Play it                Scores are set in an easy key, with the fingering under every note.
                          Play mode turns the pages for you.                                      [framed preview]
Also in fingerscore: Scales in any key, with fingerings · the fingering of any note · no account, no cloud, no upload
┌ ♡ Free. No price, no paid tier, no ads. Funded by donations.
│ </> Open source. The code is public on GitHub under the AGPL 3.0.
│ 🔒 Private. Everything stays in your browser. Nothing is uploaded.
└ [ View the source on GitHub ]
[ Open fingerscore ]                                  ← phone: fixed at the bottom; tablet: in the top bar
```

### 4.1 Layout

- **Phone:** one column, as board B3. "Open fingerscore" stays fixed at the bottom of the screen; the top has "fingerscore" and "Open the app".
- **Tablet:** the iPad board. A sticky top bar with "fingerscore", "Source" (GitHub mark) and an "Open fingerscore" button. Landscape: the headline block beside a framed Play mode sheet, the three steps side by side, "Also in fingerscore" and the three points in one band with the GitHub button at its end. Portrait: the headline over the framed sheet, the steps as rows (text left, picture right), the three points side by side with the button under them.
- **No frame chrome:** on the landing page the phone frame shows no large title and no tab bar, and the tablet frame no top bar; the page brings its own (my call: the board draws none, and a tab bar under a landing page reads as an app the visitor has not entered yet). The footer links and theme stay at the end of the page.

### 4.2 The previews

Instrument chips, file-type tags and a Play mode sheet, drawn as framed screenshots: scaled to about 90 %, tilted by 1–1.5°, a border and a shadow, no caption (owner, 2026-12-13). They are pictures: `aria-hidden`, no focus, no pointer events, no tap highlight. The Play mode picture is the hero's `MiniStaff` with charts on a dark ground.

### 4.3 Into the app

- **"Open fingerscore", "Open the app"** open the Sheets home (§5) and store on the device that the visitor has entered the app (`fingerscore.entered`, in localStorage with the other settings). From then on "/" shows the home, with or without sheets.
- **A saved sheet** also ends the landing page, and sets the same flag (my call): a visitor who later deletes every sheet keeps the home, as §2's anti-goal asks.
- **"View the source on GitHub", "Source"** link to `repositoryUrl` (`src/content/repository.ts`), as the footer does; a build without a repository URL shows neither.
- **Back** from the home to the landing page is not offered; the About page keeps its link to the source.

### 4.4 Words

The owner's text stays as written, "finger score(s)" included (owner, 2026-12-13). "No paid tier" and "Funded by donations" are the owner's.

## 5. The Sheets home

What "/" shows on touch once §4.3 lets the visitor in.

### 5.1 Phone (board "Sheets on the iPhone", screens 1 and 2)

```
Sheets                                   ← the frame's large title
I play Alto sax (E♭) ⌄                   ← the instrument menu (phase 2's), "I play" before it
YOUR SHEETS                    Show all
Auld Lang Syne       Alto sax · C major · today      (▭)   ← a tap on the row opens it; (▭) Play mode
Greensleeves         …
… the 4 newest
[ + New sheet ]
START WITH A TUNE                        ← swipe row with the fade and the teal pill
```

- **No sheet yet** (entered from the landing page with an empty library): in place of Your sheets and New sheet, "Import a song" (primary) and "Try a sample" side by side; the tunes follow.
- **The instrument menu** is phase 2's `InstrumentMenu` (large) with "I play" before it; it sets the preferred instrument, as the start page's picker does today.
- **A row** opens the sheet; the round screen button opens it in Play mode. The row shows the title, the instrument, the key and the save date as the library has them.
- **The missing-sheet alert** ("That sheet is no longer saved in this browser.") shows above Your sheets, as today.
- **Errors** of an import show in the New sheet (§6), and of a tune or the sample above the tunes, as today's alert.

### 5.2 Tablet (board "Sheets home on the iPad")

- **The toolbar** is Scales' (phase 2 §4.3): the sidebar button, "Sheets" with the instrument menu under it, and "+ New sheet" as the one filled button. The frame shows no top bar on "/" (`OWN_TOOLBAR` gains "/").
- **Your sheets** as cards: title, date, instrument and key, the sheet's first notes with fingerings (today's `Gallery` mini staff), Open and a Play mode pill. Three in landscape, four in portrait (two columns); Show all at the top right.
- **A drop area**, one slim dashed line: "Drop a song here, or drag one in from Files in Split View". A drop opens the New sheet popover and runs the import there, so its progress, errors and Choose a part have their place (my call). The phone has none: iOS does not drag files onto a page there.
- **The tunes** in a swipe row.
- **No sheet yet:** the cards give way to "Import a song" and "Try a sample", as on the phone.

## 6. New sheet and Choose a part

### 6.1 New sheet

A bottom sheet on the phone, a popover under the New sheet button on the tablet (`BottomSheet`, `TouchPopover`). "Import a song" opens the same.

- **Choose from Files:** the file input for songs (MIDI, MusicXML, MuseScore, ABC).
- **Open a saved sheet or library:** the file input for `.json`, as the drop zone takes it today: a sheet is added to the library and opens; a library adds its sheets and shows Show all; a sheet that cannot be stored opens unsaved with today's message.
- **The line:** "Nothing is uploaded. Only import songs you have the rights to." with the Terms of Use link.
- **Sample songs:** the tunes; a tap opens one as today.
- **Key:** today's two preferences, Easy register and Few ♯ and ♭.
- **Progress and errors:** "Reading …" while a file is parsed; an error shows in the sheet, with today's messages.

- **The header** (owner, 2026-12-19, board "New sheet header", option A): "Cancel" on the left, the title "New sheet" in the middle, nothing on the right, since picking a file or a song is the action. No "Done".

### 6.2 Choose a part

A song with one usable part goes straight to the sheet, as today. With more, the New sheet shows Choose a part in place of its list, with "‹ Back" (owner, 2026-12-13: board screen 4b):

```
‹ Back           Choose a part
auld-lang-syne.mid · 3 parts · 1:52. Pick the one you play on Alto sax.
◉ Melody   Flute · channel 1 · 32 bars   [Single notes][Lyrics]      (▶)
  ▁▃▅▃▂▅▇▅▃▁▃▅▃▂▅▇▅▃   ← the part's piano roll, full width, about 32 px tall
○ Harmony  Clarinet · channel 2 · 32 bars [Chords]                    (▶)
  ▂▂▄▄▂▂▄▄▂▂▄▄▂▂▄▄
OPTIONS  Lyrics from Melody · no chord symbols                         ▸
[ Make the sheet from Melody ]
```

- **Every part keeps what today's chooser shows:** the radio button, the name, the instrument and channel line, the tags (with "Below range" and "Can't be played"), the 8-second preview, and its piano roll, which on touch runs under the part across the full width; the picked part's roll in teal. Parts that cannot be played stay listed and cannot be picked, as today.
- **The options as settings rows** (owner, 2026-12-19, board "Choose a part, the options", A): "Lyrics" and "Chord symbols", and "From chords, keep" on a part with chords, each with its value in grey and a chevron; a tap opens the system's picker. The picked part's hints follow as quiet lines. This replaces the folded Options line below. ~~One Options line~~ folds today's Selected card (its hints and, for a part with chords, keep the top or the bottom note) and the Extras card (chord symbols from, lyrics from); its line says what is set. Folded by default.
- **The header** (owner, 2026-12-19, option A): "‹ Back" on the left, the title "Choose a part", and "Make" in bold on the right, named "Make the sheet from {part}" for screen readers; it builds the sheet and opens it. There is no button at the bottom, and the Options line comes before the parts.
- **Phone and tablet alike:** in the bottom sheet on the phone, in the popover on the tablet. The list scrolls inside the sheet when a song has many parts.
- **One component:** the chooser's rows, options and button become `TrackChooser`, which the desktop's Tracks page keeps rendering in today's layout and the touch New sheet renders in this one. The desktop keeps the Tracks page; a touch visitor who reaches /tracks by address sees it as today.

## 7. Show all

Today's library view (`Gallery`'s library mode: search, the instrument filter, the sort, delete with confirmation, Export all as JSON, Import sheets) as its own view on touch: "/?view=all", so Back returns to the home; "‹ Sheets" replaces today's Close. The phone shows "‹ Sheets" and "Edit" on a line above the large title "Your sheets" (board screen 5); the tablet a toolbar with "‹ Sheets", "Your sheets" and "Edit". On both, Edit shows each sheet's delete button and turns into Done; today's "Delete? [Delete] [Keep]" confirm stays. No swipe to delete (my call: one way, the one the board draws). Rows on the phone, cards on the tablet, as on the home.

## 8. Modules, speed and tests

- **Chunks:** `TouchStart` and `Landing` load on touch only, each with a budget in `bundle-budget.json`; the desktop's start route loads no byte more (phase 1 anti-goal). `TrackChooser` stays in the Tracks chunk and loads with the New sheet on touch.
- **First paint:** the landing page is what a first-time touch visitor sees first: it must not wait for the import code. The import parsers load when a file is picked, as today.
- **Unit tests:** the landing page shows with no sheet and no `entered` flag, and not otherwise; Open fingerscore stores the flag and shows the home; the home lists the 4 newest, a row opens the sheet, the screen button Play mode; New sheet holds the four parts; a two-part song shows Choose a part with a roll under each part and the Options line folded, Make the sheet builds the picked part, a one-part song opens the sheet; Show all is `?view=all`.
- **e2e (phone, tablet portrait, tablet landscape):** a first visit shows the landing page, its previews take no focus and no tap; Open fingerscore leads to the home and a reload stays there; importing the sample from New sheet opens the sheet; a multi-part file offers Choose a part; with a saved sheet the home lists it and its Play mode button opens Play mode; nothing scrolls sideways; touch targets at least 44 px; the accessibility scans of the new states pass.
- **Desktop:** today's start page tests pass unchanged.

## 9. Decisions

- **On touch, "/" is for opening a saved sheet and playing it, or making a new one** (owner, 2026-12-13).
- **A welcome until the first sheet** (owner, 2026-12-13, option A), then **a landing page, draft B3** with framed previews and the free, open source and private points (owner, 2026-12-13).
- **The landing page shows on phone and tablet only; the desktop stays as it is** (owner, 2026-12-13).
- **The iPad Sheets home as on the board** (owner, 2026-12-13: "Great. Let's implement that for iPad and iPhone.").
- **Choose a part keeps the piano rolls, under each part, and folds its options into one line** (owner, 2026-12-13: board screen 4b).

## 10. Left to the builder

- The exact tilt, scale and shadow of the framed previews, within the board's look.
- How the tablet's cards and the phone's rows share code with `Gallery`.
- Whether `fingerscore.entered` joins an existing settings key or stands alone.
