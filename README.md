# Crypto Generations ✳

**Every wallet has a story.** A responsive, interactive Ethereum history museum and a real multichain on-chain passport generator by TENITOKA Labs.

[Open the site](https://ross0nerii.github.io/crypto-generations/) · [TENITOKA on X](https://x.com/tenitoka_eth)

## What works

- Eight curated historical chapters, 2015–present, with primary-source links and original programmatic illustrations.
- Four keyless EVM mainnets: Ethereum, Avalanche and Mantle via [Routescan](https://docs.routescan.io/getting-started/supported-chains), and ZKsync Era via its [official explorer API](https://docs.zksync.io/zksync-network/zksync-era/ecosystem). Optional user-supplied [Etherscan API key](https://docs.etherscan.io/introduction) enables selection of Arbitrum, OP, Base, Polygon and BNB Chain subject to plan coverage. These five integrations are unit/browser-mock tested, not live-key verified. No wallet connection or signature.
- First and most recent observed normal transactions, transaction evidence links, and observed activity by era. Each point of personal evidence is linked to the explorer on its actual chain.
- Download a personalized 1200×900 PNG passport with a distinct geometric emblem for each period. Address hidden by default. Share via native OS sharing when supported or an X post composer. No gated engagement.
- English and Japanese user-facing text (primary-source event titles and PNG cards remain English); mobile layout; reduced-motion support; keyboard focus; errors and no-history states.

## Run locally

Requires Node 20+ for tests and Python 3 for static serving. No build step or secrets. Four networks are available without keys.

```sh
npm test
npm start
# http://localhost:8080
```

Deploy `docs/` to GitHub Pages (Settings → Pages → deploy from main /docs) or any static host. The site requests the selected explorers directly from the browser.

## Methodology and limitations

The first page of normal transactions is requested in ascending order (up to 100). If it is full, the latest 100 are also requested in descending order; duplicates are removed by network and transaction hash. The earliest observed normal transaction determines the address's generation. This does **not** establish when a wallet was created, identity or ownership, continuity of activity, proof of participation in ICOs/airdrops, portfolio performance, or transactions on unselected or unsupported chains. Incoming and unsuccessful normal transactions can establish observed activity. ERC-20-only transfers and internal transfers are not included. Individual networks show checked, empty, unavailable or API-key-required status. A passport based on incomplete selected networks is explicitly provisional. Missing middle years on active addresses are labelled as such; observed counts are not lifetime totals. No-history and provider errors are separate states. The public explorer's keyless quota and indexing coverage are external dependencies; high-traffic deployment needs a properly provisioned backend/indexer with provider permission, caching and monitoring. The documented keyless budget is 2 requests/second and 10,000 calls/day per IP; visitors use their own IPs, but upstream service reliability and limits still apply. The site has not been stress-tested for viral-scale traffic. No secret should be committed to this static frontend. No analytics, account creation or address storage are implemented; entered addresses are sent directly to selected explorer providers, which have their own data handling. Optional Etherscan key is sent to Etherscan only and never persisted. Never enter a wallet private key.

## Design comparison / direction

| Reference | What matters | Crypto Generations interpretation |
| --- | --- | --- |
| [Spotify Wrapped 2026](https://newsroom.spotify.com/2026-12-02/2026-wrapped-user-experience/) | Shareable personal narrative | Data-derived class, exportable card, optional share — no imitation assets or engagement gates |
| [British Museum / Google Museum of the World](https://artsandculture.google.com/experiment/the-museum-of-the-world/zgGAGPpSNAynjg?hl=en) | A timeline that creates context around artifacts | Eight navigable chapters, curated event links; personal evidence layered over historical events |
| [Getty Villa: Persepolis](https://www.asmezquita.com/getty-villa-persepolis) | Distinct immersive historical environments | Each era has a different accent and original geometric illustration; simple progressive navigation works on phones |

These are design references, not an assertion of equal awards, production scale or design quality. No third-party artwork or Spotify assets are reproduced. All visual assets are CSS, SVG and Canvas created for this project.

## Structure

`docs/index.html` — semantic UI; `style.css` — layout and original visual system; `eras.mjs` — cited content; `core.mjs` — provider client and deterministic classification; `app.mjs` — interaction, visual rendering, localization and PNG export; `test/core.test.mjs` — data, error, boundary and sample tests. GitHub Actions checks automated tests and mocked-provider browser flows at desktop and mobile widths on pushes and PRs. The browser test is separate from the live provider check.

Personal portfolio project. Not affiliated with Ethereum Foundation, Routescan, Spotify, Getty, or the British Museum. No investment advice.
