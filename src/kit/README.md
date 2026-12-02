# How a screen is made

Every feature is a **mini app**: a full screen with one job, reached from a tile. Read this before
writing a screen, then match the finished ones: `src/features/home/index.tsx`,
`src/features/name/NameHub.tsx`, `src/features/stickers.tsx` and `src/shell/*`. The look itself
(colours, type, corners, motion) is in [`design.md`](../../design.md).

## Look

- Cream page (`bg-paper`), white cards (`card`), pastel tiles, one indigo for the main action.
  Palette tokens only, never a hex.
- Fredoka everywhere. Addresses and hashes use `<Addr>` (mono, short, copy, explorer).
- **3D pictures do the talking:** `<Art e="🔑" />`. After using a new emoji, run `npm run art` to
  fetch its picture into `public/art/` and commit it.
- Big tap targets (at least 44px, rows 64px), chunky buttons that sink when pressed (`<Btn>`), and at
  most one `<Hero>` per screen: the one thing to do here.

## Copy

- **Title Case** for screen titles, tiles, shelf headings and hero titles ("Extend a Name", "Who Can
  Edit"). Sentence case for everything else, buttons included ("Extend it", "Try again").
- Warm and playful, but short: "Yay!", "Nice one!", "Let's…". One idea per line, no filler, nothing
  that explains what the screen already shows. Never vague, never wrong.
- Money and signatures are exact: before anything is signed or sent, show what it does, the exact
  amount and token, and the contract or name it touches.
- Dangerous or irreversible actions use `<Danger>` (a solid red card), so they feel different from
  the pastel calm.

## Kit (`@/kit`)

| Component | Use |
| --- | --- |
| `Screen` | every route's root. `enter="in"` (slide) default |
| `TopBar title art back sub right` | sticky header of a mini app with the round back button |
| `Shelf title art action` | section heading |
| `Rail` + `Tile art title sub tint badge hot to/onClick` | grid of mini-app tiles (3 across on phones) |
| `Hero title sub art visual tone to/onClick go` | the big card: the one thing to do |
| `Btn tone size block to/href` | chunky button. tones: primary green blue sun pink white danger soft-danger |
| `Round label size to/onClick` | white circle button |
| `Chip tone` | small status pill: ok wait err info white |
| `Rows` + `Row lead title sub end to/href/onClick more` | thumb-friendly list; `more` expands in place |
| `Facts items` | label/value pairs (inside an expanded row or card) |
| `Field`, `TextArea` | big rounded inputs with label/hint/error |
| `Segmented options value onChange` | pill toggle between views |
| `Sheet open onOpenChange title art sub tall` | **every dialog**: bottom sheet on phones, card on desktop |
| `Note tone art title action` | tinted callout (info ok wait err) |
| `Danger title action` | the red "careful" card |
| `Empty art title body action` | empty and error states |
| `Skel` | shimmer placeholder |
| `Dots total at` | step progress |
| `Meter value max` | how full something is (the sticker book): the one progress bar |
| `Avatar src name seed size ring pending` | round avatar: a placeholder until the final picture, which fades in once |
| `Addr value explorer kind chars` | short address/hash with copy + explorer |
| `TxSteps phase hash explorer` | sign → onchain → done progress for any transaction |
| `celebrate(el)` | confetti burst |

Shell: `useShell()` gives `openSearch()` and `openWallet()`. The tab bar is global.

## The game layer (`@/game`) — required in every mini app

- `cheer(el?)` = confetti + happy chime. Call it whenever something lands (tx mined, signature done).
- `sfx.pop() / sfx.yay() / sfx.fanfare() / sfx.oops()` — small sounds; `oops` on errors.
- `award(id)` gives a sticker (pops up automatically, only the first time). IDs and when to award:
  `explorer` `spotter` `hello` `collector` `upgraded` (already wired) ·
  `time` open a history · `picture` `story` `linked` (profile quests; auto-awarded for owners on the
  name hub, also award when the matching record is published) · `primary` primary name set ·
  `handshake` a wallet signed its consent · `launch` any publish mined (PublishDock does it) · `signpost` a redirect turned on ·
  `extender` any extension mined · `saver` extension ≥ 2 years · `six` ≥ 6 years ·
  `keys` access change mined (dock does it) · `sharer` link mined (dock does it) · `builder`
  contract named.
- Turn chores into quests: steps with `Dots`, a clear "you did it!" end state, stars, progress bars.
  Make waiting fun (TxSteps). Make empty states inviting.

## Name screens (`/:name/...`)

`useName()` (from `src/features/name/model.tsx`) gives the whole shared state of the current name:
record, owner, profile, drafts, wallet rows, links, roles, what the connected wallet may do, and
`publish[group]`, `pending[group]`, `can[group]`, `stateFor(group)` for the four publish groups
(`records` profile, `accounts` wallets, `access`, `links`). Stage changes
into `m.drafts`, then put
`<PublishDock group="…" />` at the bottom of the screen: it lists staged changes, publishes, shows
progress, celebrates and awards stickers. `<EditNote />` explains why the wallet can't edit (or
renders nothing).

## Checking your work

```bash
npm run typecheck && npm run lint && npm test && npm run build
```

Then look at the screen in the browser, as a phone (390px) and on a desktop (1280px), connected and
not, with a name that has everything set and one that has nothing. Check alignment, wrapping, long
names, and the loading, empty and error states.
