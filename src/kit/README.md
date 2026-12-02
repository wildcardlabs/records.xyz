# records.xyz — the Bazoo rebuild: how every screen is made

records.xyz is being rebuilt to look and feel like **Bazoo** (a kids' play-and-learn app, source at
`/home/user/bazoo`, live at https://bazoo-games.vercel.app). The goal: **ENS management as a game
that even a child would find fun.** Mobile first. Each feature is a **mini app**: a full screen with
one job, reached from a tile.

Read this whole file before writing a screen. Then look at the finished examples:
`src/features/home/index.tsx`, `src/features/name/NameHub.tsx`, `src/features/stickers.tsx`,
`src/shell/*`. Match them.

## Look

- Cream page (`bg-paper`), white cards (`card`), pastel tiles, one indigo for the main action.
  Palette tokens only (see `src/index.css`): `ink soft faint paper primary primary-d sun grass red
  sky purple pink teal` and tints `lilac butter mint rose peach ice aqua sand`, status
  `ok/ok-bg wait/wait-bg err/err-bg`. Never hardcode a hex.
- Font is Fredoka everywhere. Addresses and hashes use `<Addr>` (mono, short, copy, explorer).
- **3D pictures do the talking.** Use `<Art e="🔑" />` (Microsoft Fluent Emoji 3D). Any emoji works;
  after adding new ones run `npm run art` to fetch their pictures into `public/art/` (commit them).
  Use lucide icons only inside small controls when there is no sensible picture; for glyph icons use
  `<Icon name="…">` (Bazoo's solid glyphs).
- Big tap targets (≥44px, rows 64px), rounded everything (corners of 12, 20 or 28px, see `design.md`), chunky buttons that sink
  when pressed (`<Btn>`). One `<Hero>` per screen at most: the one thing to do here.
- Motion: screens slide in (`<Screen>`), lists rise (`stagger` class, `Rail` does it), pictures
  float (`animate-floaty`), new things pop (`animate-popin`). Respect reduced motion (CSS does it).

## Copy (the user is picky: say less)

- Bazoo casing: **Title Case** for screen titles, tiles, shelf headings and hero titles
  ("Extend a Name", "Who Can Edit"). **Sentence case** for everything else ("Sign to verify it belongs
  to seg.eth", buttons "Extend it", "Try again").
- Warm and playful but short: "Yay!", "Nice one!", "Let's…". No blabbering, no filler, no
  explaining what the UI obviously does. One idea per line. Never vague; never wrong.
- Money and signatures are exact: before anything is signed or sent, show what it does, the exact
  amount/token, the contract or name it touches. Playful look, precise facts.
- Dangerous or irreversible actions (revoking the ENS App's access, removing the last editor…) use
  `<Danger>` (solid red card). They must feel different from the pastel calm.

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
| `Avatar src name seed size ring` | round avatar with gradient+letter fallback |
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
(`records` profile, `accounts` wallets, `access`, `links`). Read the file; it is the old record
page's logic, unchanged. Stage changes into `m.drafts` exactly as the old components did, then put
`<PublishDock group="…" />` at the bottom of the screen: it lists staged changes, publishes, shows
progress, celebrates and awards stickers. `<EditNote />` explains why the wallet can't edit (or
renders nothing).

The old UI (`src/pages/*`, `src/components/record/*`, `src/components/wallet/*`, `src/components/wrap/*`)
is the **reference for behaviour**: every capability it had must survive. Reuse its logic and
`src/lib`/`src/hooks` freely; rebuild its UI with the kit. Don't import old visual components
(`components/wrap`, `components/ui/button|badge|table|tabs`, `Figure`...) into new screens.

## Checking your work

```bash
npm run typecheck && npm run lint && npm test && npm run build
npx vite preview --port <your port> --strictPort &          # serve the build
node scripts/shot.cjs /seg.eth/profile out.png --base http://localhost:<port> \
     --wallet 0x1208a26FAa0F4AC65B42098419EB4dAA5e580AC6 --scale 2 [--full] [--click "text=Edit"]
```

`scripts/shot.cjs` prints page errors and the visible text; `--wallet` connects a fake wallet that
reads real mainnet and records (never sends) transactions and signatures (printed as `WALLET:`).
0x1208…0AC6 owns seg.eth (ENSv2, has roles and shared profile), enscodes.eth, safari.eth (expired) and
~29 names. Also try vitalik.eth, nick.eth, ens.eth, without a wallet, and at 390px and 1280px wide.
Look at every screenshot you take, with a critical eye: alignment, overflow, wrapping, empty and
loading states, error states. Fix what looks off.
