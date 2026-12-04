<a href="https://records.xyz">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/readme/banner-dark.png">
    <img alt="records.xyz: level up your ENS name. Look up any name, dress up your profile, prove your wallets and keep your names, all from your phone." src=".github/readme/banner-light.png" width="100%">
  </picture>
</a>

<p align="center">
  <a href="https://records.xyz"><b>records.xyz</b></a>
  &nbsp;·&nbsp;
  <a href="#what-you-can-do">What you can do</a>
  &nbsp;·&nbsp;
  <a href="#how-it-fits-together">How it fits together</a>
  &nbsp;·&nbsp;
  <a href="#run-it-locally">Run it locally</a>
</p>

<p align="center">
  <img alt="Network: Ethereum, Base, Optimism, Arbitrum" src="https://img.shields.io/badge/network-Ethereum%20·%20Base%20·%20OP%20·%20Arbitrum-627eea?style=flat-square">
  <img alt="ENSv2 ready" src="https://img.shields.io/badge/ENS-v2%20ready-0080bc?style=flat-square">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-58c4dc?style=flat-square">
  <a href="https://github.com/wildcardlabs/ens-budget"><img alt="Built with ens-budget" src="https://img.shields.io/badge/built%20with-ens--budget-5b5bd6?style=flat-square"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-34c759?style=flat-square"></a>
</p>

<br>

**records.xyz** is the friendly way to look after an ENS name. Open any name to see who it is,
then make yours: a picture and a bio, wallets it can prove it owns, the name apps show for you on
every chain, and the years it stays yours. It's made for your phone, with quests and stickers along
the way.

<br>

## What you can do

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/tour-dark.png">
  <img alt="Four phones: a name's history, its profile, extending it, and the sticker book." src=".github/readme/tour-light.png" width="100%">
</picture>

<br>

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>Look up any name</h3>
      The profile, wallets, website and history of any ENS name or Basename. No wallet needed to look.
    </td>
    <td width="50%" valign="top">
      <h3>Dress it up</h3>
      A picture, header, bio, links and addresses. Upload a picture from your phone, then publish every change in one transaction.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Proven wallets</h3>
      List the accounts a name owns on any chain. Each one signs its consent, and anyone can check the proofs live in their browser.
    </td>
    <td width="50%" valign="top">
      <h3>Primary names everywhere</h3>
      Choose the name apps show for your wallet on Ethereum, Base, Optimism and Arbitrum, or one default for all of them.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Register and upgrade on ENSv2</h3>
      Reserve, wait a minute, register. Names still on ENSv1 upgrade with their profile. Wallets that batch do either in one step.
    </td>
    <td width="50%" valign="top">
      <h3>Extend by budget</h3>
      Name an amount or a number of years. The longest renewal it buys is confirmed against the contract, to the cent.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Redirects and history</h3>
      Send the name's website to any web address. Read everything that has happened to a name, month by month.
    </td>
    <td width="50%" valign="top">
      <h3>Keys and shared profiles</h3>
      On ENSv2, give another wallet a key to edit some records, or let several names show one profile.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Contract names</h3>
      Give a contract you own, or a Safe you sign for, its own primary name.
    </td>
    <td width="50%" valign="top">
      <h3>Quests and stickers</h3>
      Quests for every name, and 20 stickers to collect as you go.
    </td>
  </tr>
</table>

> [!NOTE]
> records.xyz never holds your names or your money. Every change is signed in your own wallet, and
> registrations and renewals pay the ENS contracts directly, naming records.xyz as the referrer.

<br>

## Made for your phone

Add it to your home screen and it opens like an app, with its own launch screen. Your home screen
and the names you've visited open instantly with what they showed last time, then refresh quietly. Every name has a share card,
so a link to it looks good on X, iMessage, Telegram or Slack.

It's a Safe App too. In Safe{Wallet}, or any wallet that opens Safe Apps, add `https://records.xyz`
as a custom app and it opens with your Safe already connected. Changes wait for your other owners to
sign, then go onchain.

<br>

## How it fits together

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/stack-dark.png">
  <img alt="The app reads through indexers and live from the chains, and writes through your wallet to Ethereum, Base, Optimism and Arbitrum." src=".github/readme/stack-light.png" width="100%">
</picture>

The app runs in your browser. It reads names quickly from indexers, checks what matters live on the
chains through ENS's Universal Resolver, and sends every change through your wallet.

| Part | Where |
| :-- | :-- |
| **Screens**: home, a name's pages, register, extend, primary names, stickers | [`src/features/`](src/features) |
| **ENS**: reads, publishing, registration, renewal, primary names, ENSv2 roles and links | [`src/lib/ens/`](src/lib/ens) |
| **Proven wallets**: ENSIP-28 keys, consents and live verification | [`src/lib/ensip28/`](src/lib/ensip28) |
| **Wallets**: browser wallets, and WalletConnect built for phones | [`src/lib/wagmi.ts`](src/lib/wagmi.ts), [`src/lib/wc/`](src/lib/wc) |
| **The kit**: the playful UI, from tiles and sheets to the mascot | [`src/kit/`](src/kit) |
| **Links**: page titles and share images for links | [`api/`](api) |
| **Pricing**: the longest renewal a budget buys | [`ens-budget`](https://github.com/wildcardlabs/ens-budget) |

<br>

## Built on open standards

| Standard | Used for |
| :-- | :-- |
| [ENSIP-28](https://docs.ens.domains/ensip/28) | Accounts a name owns, each with a signed consent |
| [ENSIP-24](https://docs.ens.domains/ensip/24) | The data records those listings live in |
| [ENSIP-19](https://docs.ens.domains/ensip/19) | Primary names on each chain, and the default |
| [EIP-5792](https://eips.ethereum.org/EIPS/eip-5792) | One approval for several steps, where the wallet allows |

<br>

## Run it locally

You need Node 22 or later.

```bash
npm install
npm run dev                      # http://localhost:5173
```

```bash
npm test                         # unit tests
LIVE=1 npm test                  # also reads mainnet, and rehearses a registration with eth_simulateV1
npm run lint && npm run typecheck && npm run build
```

Everything works out of the box on public RPCs. To use your own, set any of these in `.env`:

| Variable | What it does |
| :-- | :-- |
| `VITE_RPC_URL_1`, `VITE_RPC_URL_8453`, `VITE_RPC_URL_10`, `VITE_RPC_URL_42161` | An RPC for Ethereum, Base, Optimism or Arbitrum, tried first |
| `VITE_WALLETCONNECT_PROJECT_ID` | Your own WalletConnect project, or `off` to hide it |

<br>

## License

[MIT](LICENSE) © 2026 Namepass LLC
