# LUNA vs LUNC · Split Dashboard

Visual comparison of **LUNA** (Terra, phoenix-1) and **LUNC** (Terra Classic, columbus-5). The two are separate chains and do not redeem each other.

Live: https://sidtheslothx42.github.io/luna-lunc-split-dashboard/

Built to replace the Split page of luna-lunc-split.grok.me by being embedded in an iframe. DeepState look: black void, stencil headings, blood-red accent, grain and the octopus. LUNA gold and LUNC blue are used only as small chain markers.

## Tabs

- **Overview**: split banner with the spot ratio and the "separate chains, no redemption" statement; side-by-side chain cards (price, 24h/7d/30d change, 24h range, market cap, volume, circulating and total supply, staked %, staking APR, inflation, burn tax, validators, block); mirrored head-to-head bars; LUNA/LUNC ratio since the split; market-cap mix; staking vs the 67% goal; governance summary.
- **Prices**: zoomable price chart for both (scroll/pinch to zoom, drag to pan, 7D/30D/90D/1Y/since split, log/linear, USD dual axis or indexed), LUNA/LUNC price ratio since 28 May 2022, market-cap ratio (365 days), indexed performance, exchange prints with gross spread, spot value converter.
- **Supply & Stake**: supply breakdown (bonded, unbonding, community pool, rest), on-chain supply over time, circulating supply over 1 year, staking ratio and bonded tokens over time, inflation and burn, staking yield, community pool.
- **Chains**: chain facts (block, unbonding, IBC channels, burn tax), Terra Classic oracle, USTC, chain TVL, split timeline.
- **Validators**: active set, top 10, concentration comparison (top 1, top 10, Nakamoto coefficient, average commission).
- **Governance**: proposal counts, outcomes, recent proposals and monthly activity for both chains, linking to the Terra Governance Tracker.

All times are UTC. Read-only, no wallet.

## Embed mode

Turns on automatically when framed, or with `?embed=1`; `?embed=0` turns it off. It hides the big header, keeps the tabs as a slim bar with the octopus and an "Open full site ↗" link, and opens external links in a new tab.

## Data

- Browser reads public LCDs directly (CORS enabled), with fallbacks: terra-rest.publicnode.com, terra-lcd.publicnode.com, terra2-api.meshrpc.com (LUNA); terra-classic-lcd.publicnode.com, lcd.terra-classic.hexxagon.io (LUNC). Prices from CoinGecko, falling back to CoinPaprika. If live reads fail, the hourly snapshot is shown with a notice.
- Hourly GitHub Action (`.github/workflows/snapshot.yml`) writes:
  - `data/snapshot.json`: chain state, prices, exchange prints, DefiLlama TVL, governance summary from the tracker.
  - `data/history.json`: daily prices since 28 May 2022 (CoinGecko series terra-luna-2 and terra-luna, served by the DefiLlama coins API beyond CoinGecko's 365-day public limit), 365 days of CoinGecko market caps, supply and staking history (LUNA backfilled from the Polkachu archive, about 120 days; both chains recorded daily from snapshots).
  - `data/metrics.json`: hourly chain metrics.

## Checks

```
node scripts/build-data.mjs
node scripts/stamp-version.mjs
node test/shots.mjs [baseUrl] [tag]
node test/frame.mjs
```
