---
version: "1.0"
name: "records.xyz"
description: "ENS as a friendly game on your phone: a cream page, white cards and pastel tiles, one indigo for the main action, chunky buttons that sink when pressed, 3D pictures doing the talking, and a mascot."
colors:
  ink: "#2a2550"
  soft: "#666283"
  faint: "#837da7"
  paper: "#fff6e8"
  cloud: "#ffffff"
  primary: "#5b5bd6"
  primary-d: "#4343b4"
  red: "#ff6b6b"
  alert: "#d43838"
  orange: "#ff9f43"
  sun: "#ffd23f"
  grass: "#62cf5c"
  sky: "#4dabff"
  purple: "#7c6cf0"
  pink: "#ff7eb6"
  teal: "#2ed3c6"
  lilac: "#dcd9ff"
  butter: "#ffe3a6"
  mint: "#cdf3d3"
  rose: "#ffd3e2"
  peach: "#ffdcc0"
  ice: "#cfe8ff"
  aqua: "#c7f2ee"
  sand: "#efe6d6"
  ok: "#267a37"
  ok-bg: "#dcf8dc"
  wait: "#956000"
  wait-bg: "#fff0c2"
  err: "#c62626"
  err-bg: "#ffe1e1"
typography:
  display: { fontFamily: "Fredoka", fontSize: 34px, fontWeight: 600 }
  title1: { fontFamily: "Fredoka", fontSize: 28px, fontWeight: 600, lineHeight: 1.08 }
  title2: { fontFamily: "Fredoka", fontSize: 24px, fontWeight: 600, lineHeight: 1.08, letterSpacing: -0.01em }
  title3: { fontFamily: "Fredoka", fontSize: 20px, fontWeight: 600, lineHeight: 1.15 }
  body: { fontFamily: "Fredoka", fontSize: 17px, fontWeight: 500, lineHeight: 1.4 }
  sub: { fontFamily: "Fredoka", fontSize: 15px, lineHeight: 1.45 }
  footnote: { fontFamily: "Fredoka", fontSize: 13px, lineHeight: 1.35 }
  caption: { fontFamily: "Fredoka", fontSize: 12px, fontWeight: 500, lineHeight: 1.3 }
  code: { fontFamily: "ui-monospace", fontSize: 0.88em }
rounded: { inner: 12px, box: 20px, card: 28px, full: 999px }
spacing: { gutter: "clamp(16px, 4.5vw, 28px)", column: 720px, tap: 44px, row: 64px, tab-bar: 96px }
---

# records.xyz design

> ENS as a friendly game on your phone. A cream page, white cards and pastel tiles, one indigo for
> the thing to do next, chunky buttons that sink when you press them, 3D pictures instead of icons,
> and a little tag-shaped mascot who cheers you on.

The goal is ENS management that even a child would find fun, without ever being vague about money or
signatures. Every feature is a **mini app**: one full screen with one job, reached from a tile.

## Where it lives in this repo

| Piece | File |
| --- | --- |
| Tokens, component classes, motion | `src/index.css` |
| The kit: every building block a screen uses | `src/kit/` (exported from `@/kit`) |
| How a screen is made, with copy rules | `src/kit/README.md` |
| The logo mark | `api/_lib/brand.ts`, drawn by `src/kit/Logo.tsx` |
| The mascot | `src/kit/Mascot.tsx` |
| 3D pictures | `public/art/` (fetched by `npm run art`) |
| Sounds | `src/game/sfx.ts` |
| Finished screens to copy from | `src/features/home/`, `src/features/name/NameHub.tsx`, `src/features/stickers.tsx` |

## Colors

| Role | Value | Use |
| --- | --- | --- |
| paper | `#fff6e8` | the page, behind everything |
| cloud | `#ffffff` | cards, rows, fields, round buttons |
| ink | `#2a2550` | headings and body text |
| soft | `#666283` | secondary text; at least 4.5:1 on white (5.8), cream (5.4) and sand (4.7) |
| faint | `#837da7` | icons, placeholders and disabled things only (3:1), never text to read |
| primary | `#5b5bd6` | the main action: the hero card, primary buttons, links, the search button |
| primary-d | `#4343b4` | the ledge under primary buttons, text on lilac |
| tints | lilac `#dcd9ff`, butter `#ffe3a6`, mint `#cdf3d3`, rose `#ffd3e2`, peach `#ffdcc0`, ice `#cfe8ff`, aqua `#c7f2ee`, sand `#efe6d6` | tile and card backgrounds, one per tile |
| brights | sun `#ffd23f`, grass `#62cf5c`, sky `#4dabff`, purple `#7c6cf0`, pink `#ff7eb6`, teal `#2ed3c6`, orange `#ff9f43`, red `#ff6b6b` | decoration: confetti, sunbursts, progress, the mascot's world |
| alert | `#d43838` | red with white text on it (badges, danger buttons): 4.7:1 |
| status | ok `#267a37` on `#dcf8dc`, wait `#956000` on `#fff0c2`, err `#c62626` on `#ffe1e1` | chips and notes: always the text colour on its own tint |

Scheme: light only. Never hardcode a hex in a component: use the Tailwind names (`bg-paper`,
`text-soft`, `bg-lilac`) or the CSS variables. Text colours must reach 4.5:1 on what they sit on.

## Typography

- **Fredoka** everywhere, self-hosted (`public/fonts/fredoka.woff2`). Headings at 600, body at 500.
- **One scale, no sizes in between and none under 12:** caption 12, footnote 13, sub 15, body 17,
  title3 20, title2 24, title1 28, display 34. Tailwind: `text-caption` … `text-display`.
- Screen classes: `t-title` and `t-hello` 24 (28 from 640px up), `t-h2` 20 (24), `t-h3` 17,
  `t-body` 15 soft, `t-small` 13 soft, `t-tiny` 12.
- Addresses and hashes are mono (`<Addr>`, or `.mono` at 0.88em, never under 12px).
- Long ENS names are one long word: `<NameText>` wraps them after a dot rather than mid-word, and
  headings break anything longer rather than run off the screen.
- Casing: **Title Case** for screen titles, tiles, shelf headings and hero titles ("Extend a Name");
  sentence case for everything else, buttons included ("Extend it").

## Layout

- **One column** for every screen: `max-width: 720px`, centred, with a gutter of
  `clamp(16px, 4.5vw, 28px)` (`.col`).
- A **sticky top bar** (`TopBar`) on a frosted cream, with the round back button.
- A **floating tab bar** at the bottom: Home, a big indigo search button, You. Full width on phones,
  a 420px pill from 700px up. Screens keep 96px free for it.
- **Rails of tiles** (`Rail`): 3 across on phones, 4 on wide screens (2 or 3 for `two`/`three`). Rail
  picks the column count so no tile is left alone on the last row; if one is, it lies across it.
- **Side-scrolling rows** (`HScroll`) bleed to the screen edge, start and end with the same room,
  snap gently and fade an edge only while there's more that way. `wrapWide` wraps them on wide
  screens; `track` sets them in a sand track.
- Sections are a `Shelf`: a 20px title with a picture, then its content.

## Shapes

- **Three corner sizes and full:** inner 12, box 20, card 28, and fully round (`rounded-inner`,
  `rounded-box`, `rounded-card`, `rounded-full`).
- Cards, rows, heroes, sheets and tracks are 28. Tiles, standalone notes and toasts are 20. Anything
  nested inside a card or sheet is 12, the outer radius less the padding between them, so the corners
  stay concentric. Buttons, chips, pills and avatars are fully round.
- Tiles are slightly taller than wide (1 : 1.12) and size their picture and title to their own width.

## Elevation

Soft and friendly, never flat, never glassy except where content scrolls under.

- Cards and rows: white on cream with `--shadow`, a 2px ledge plus a soft blur
  (`0 2px 0 rgba(42,37,80,.05), 0 10px 24px rgba(42,37,80,.09)`). `--shadow-lg` for things that float.
- **Buttons have a solid ledge** under the face (`0 5px 0` in a darker shade of the button) and sink
  into it when pressed. This is the signature touch.
- The hero card is indigo with a soft indigo glow and two translucent circles in its corners.
- The top bar and tab bar are frosted (backdrop blur) so content can scroll under them.

## Pictures and icons

- **3D pictures do the talking:** `<Art e="🔑" />` draws Microsoft's Fluent 3D emoji from
  `public/art/`. Any emoji works; after adding one, run `npm run art` and commit its picture.
- **At 20px and under, a line icon stands in** for the 3D picture (inside chips, fact rows, tabs and
  short lines), in the text's own colour. Stars and warnings keep their colour wherever they sit.
- Glyph icons for controls: `<Icon name="…">`. lucide only inside small controls with no sensible
  picture.
- Avatars (`<Avatar>`): the name's picture, else a generated one, seeded with the name or address. A placeholder circle holds the place until the final
  picture loads, then it fades in once; a picture already shown this session appears at once.

## The logo and the mascot

- **The mark** is an R built from four pieces on a 2 × 2 grid: a triangle, a half-disc bowl and two
  quarter circles. Ink pieces with an indigo bowl, set slightly apart with softened corners. On black
  it's white with a purple (`#7c6cf0`) bowl. Source of truth: `api/_lib/brand.ts`.
- **The app and site icons** are the mark in white with a sun-yellow bowl on the dark stage gradient,
  the same picture the opening film and the phone launch images start on (`npm run icons`).
- **The lockup** (`<Logo>`): the mark at 1.15em beside "records**.xyz**" in Fredoka 600, `.xyz` in
  primary. 1.15em puts the mark just above the letters (top of the "d" to the bottom of the "y" is
  0.95em).
- **The mascot** is a yellow, tag-shaped character with a purple loop (`<Mascot mood>`): idle, wave,
  happy, think, point, sleep, sad. It springs up in the opening film, fills empty states and cheers on
  celebrations. It stands in the scene with its own shadow rather than inside a frame.

## Components

The kit (`@/kit`). Props, and how a screen is put together, are in `src/kit/README.md`.

| Component | Use |
| --- | --- |
| `Screen` | every route's root; slides in |
| `TopBar` | the sticky header of a mini app, with the round back button |
| `Shelf` | a section: title, picture, optional action |
| `Rail` + `Tile` | the grid of mini-app tiles, each on its own tint |
| `Hero` | the big card at the top: the one thing to do next (at most one per screen) |
| `Btn` | the chunky button. Tones: primary, green, blue, sun, pink, white, danger, soft-danger |
| `Round` | the white circle button (back, settings, share) |
| `Chip` | a small status pill: ok, wait, err, info, white |
| `Rows` + `Row`, `Facts` | thumb-friendly lists (64px rows), and label/value pairs |
| `Field`, `TextArea`, `Segmented`, `Switch` | inputs: big, rounded, 56px tall |
| `Sheet` | every dialog: a bottom sheet on phones, a card on desktop |
| `Note`, `Danger`, `Empty` | callouts; the solid red "careful" card; empty and error states |
| `Skel`, `HeroSkel`, `Loading` | placeholders while data or code arrives |
| `Avatar`, `Addr`, `NameText` | a name's picture; an address (short, copy, explorer); a long name |
| `HScroll`, `Meter`, `Dots`, `TxSteps` | side-scrolling rows; progress bars and dots; a transaction's steps |
| `Logo`, `Mascot`, `Art`, `Icon` | the brand and the pictures |
| `ShareButton`, `ShareWin` | share a page; share a win after registering or extending |
| `celebrate` | confetti from a point on screen |

## Motion

- Easing: `--ease` `cubic-bezier(.22,.8,.24,1)` for most things, `--spring`
  `cubic-bezier(.3,1.6,.5,1)` for things that pop.
- Screens slide in sideways (0.34s) or up (0.3s); lists rise in turn (`stagger`, 40ms apart); new
  things pop (`animate-popin`, 0.38s spring); buttons and tiles shrink a little when pressed.
- **Decorative motion plays a few times and rests** (WCAG 2.2.2): pictures float 3 times, the
  hero's arrow nudges 3 times, the mascot breathes, blinks and waves a few times, sunbursts turn
  twice. Only loading shimmers keep going, because they mean "still loading".
- `prefers-reduced-motion` turns it all off.
- **Nothing jumps on load:** a section that will appear holds its place with a placeholder, answers
  from last visit show at once and refresh in place, and a picture arrives once.
- **The opening film** (`src/shell/Splash.tsx`), first visit to the home page only, about 3 seconds:
  the R sits on a dark stage (the same frame as the phone's launch image), its four pieces pull apart
  and snap back, and the snap opens the indigo world of shapes through a growing circle. The mark
  rises into the logo, the mascot springs up, the line arrives, then one button: Let's go. It never
  asks for a wallet. A tap skips to the end. Each element's resting style is its last frame, so
  skipping and reduced motion land on the same screen.

## Sound

Tiny synthesized sounds, no files (`src/game/sfx.ts`): a soft pop for taps that matter, a happy chime,
and a fanfare for a new sticker. Browsers only allow sound after a tap, so the splash's "Let's go"
switches it on. Settings can mute it.

## Do's and Don'ts

- Do give every screen one job, and at most one `Hero`: the thing to do next.
- Do let 3D pictures carry meaning; keep words short.
- Do keep tap areas at least 44 × 44 (`.hit` reaches it without looking bigger) and rows 64px.
- Do use the three corner sizes, nesting at the inner size.
- Do show exact amounts, tokens, names and contracts before anything is signed.
- Do make dangerous actions look different: `Danger`, solid red, not a pastel.
- Do hold a placeholder's place instead of letting content pop in and push things around.

- Don't hardcode a colour, a font size or a corner radius outside the tokens.
- Don't use a size under 12px, or `faint` for text people need to read.
- Don't loop decorative animation forever.
- Don't put a 3D picture at text size; let the line icon stand in.
- Don't show a stand-in picture that then gets swapped for the real one.
- Don't explain what the UI obviously does; no filler.
