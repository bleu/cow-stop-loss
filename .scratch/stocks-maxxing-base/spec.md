# Stocks Maxxing: Base-only tokenized-stock stop-loss

Branch: `feat/stocks-maxxing-base`. This file is the resumable plan/status for an
autonomous multi-session effort (via `/loop`). **Read this file first** after any
context reset before doing anything else — it records research that took real
on-chain/API calls to produce and should not be redone from scratch.

## Goal (from user request)

Adapt CoW Stop Loss for Base's "Stocks Maxxing" program:
1. Restrict supported networks to Base only (currently 10 mainnets + Sepolia + Robinhood).
2. Add tokenized-stock sell support on Base, following the repo's existing
   oracle/catalog review process (the same rigor used for the 33 Robinhood Stock
   Tokens — see `docs/token-catalog.md` and `scripts/catalog-policy.json`).
3. `thoughts/` ignored in git — **done**, committed as `a9caae7`.

## Status

- [x] Branch created: `feat/stocks-maxxing-base`
- [x] `.gitignore`: added `/thoughts/` (commit `a9caae7`)
- [x] Research: real Base tokenized-stock tokens + Chainlink feeds identified and
      on-chain/API verified (see below) — do not redo, data is final.
- [x] Code: generalized the `marketHours` 24/5 stock-feed exception in BOTH
      `src/lib/tokenCatalog.ts` (commit `13d8cbd`, part of the same commit as the
      data) AND, more importantly, `scripts/token_catalog/snapshot.py` +
      `expansion.py` (commit `fe3ad4e`) — the Python validator is what actually
      gates `scripts/catalog-policy.json`/CI, and it had the SAME Robinhood-only
      restriction duplicated, which the original plan almost missed.
- [x] Data: ran the real `scripts/catalog.py scan` + `stage` pipeline (not
      hand-edited JSON) against a hand-written evidence file. **11 of the
      original 18 candidates passed and are now live in `catalog-policy.json`**:
      AAPLc, AMZNc, CRCLc, INTCc, METAc, MSFTc, MSTRc, NVDAc, SNDKc, SPCXc, TSLAc.
      **7 were dropped** (AMD, ANT, GOOGL, NFLX, NOW, ORCL, PLTR) — live staging
      showed their actual current Base feed is a plain `RefPrice`/`low`-category
      reference, not the multiplier-inclusive `primaryTokenizedPrice`/`custom`
      feed the exception requires. This is a real, moving-target finding (Coinbase/
      Chainlink were visibly promoting feed categories between scans minutes
      apart during this session) — not a bug in the plan. Commit `13d8cbd`.
- [x] Pipeline: regenerated `src/lib/tokenCatalogData.json` via `scripts/catalog.py
      generate`; `scripts/catalog.py check` (the offline gate `pnpm catalog prepare
      --check` runs) and all 157 `scripts/test_catalog*.py` tests pass against the
      real updated data.
- [x] Images: the 11 new icons came from Coinbase's `icon_url` fields, downloaded
      and hashed automatically by `stage()` — not committed to git (`public/assets/
      tokens/*` is gitignored by design; regenerated via `scripts/catalog.py prepare`,
      which needs network access, same as every other token image).
- [x] Docs: updated `docs/token-catalog.md` (new "Base Stock Tokens" section,
      corrected counts: 242 approved sells / 371 catalog contracts / 278 feed rows)
      and `docs/supported-networks.md`. Commit `56d6c03`.
- [ ] **Not done / known gap**: `scripts/catalog-metadata-sources.json`'s pinned
      CoinGecko Base list (`cg8453`, sha256 `36d1b2f9...`) is now stale relative to
      live CoinGecko (which already lists symbols like `AAPLC` for these tokens with
      different casing than the live on-chain `AAPLc`). My `metadataOverrides`
      correct this per-token, which is correct and sufficient — just noting the
      pinned source itself could be refreshed separately if anyone wants to reduce
      override count later. Not a blocker, not touched further here.
- [ ] **Not verified**: TypeScript/Jest side. This sandbox has no `NPM_TOKEN` for
      the private `@bleu/ui` package, so `pnpm install` fails and `tsc`/`jest`/
      `lint`/`build` could not be run at all in this environment. The
      `src/lib/tokenCatalog.ts` change is small (added a `STOCK_SESSION_CHAIN_IDS`
      Set, replaced one `===` with `.has()`) and was reviewed by hand, but it has
      **not** been type-checked or test-run. Flag this explicitly to the user/in
      any PR description — don't claim it passed. If a future session has a working
      `NPM_TOKEN`, run `pnpm install && pnpm exec tsc --noEmit && pnpm test:jest
      --runInBand && pnpm lint && pnpm build` before considering this branch done.
- [x] Network restriction (on `demo/stocks-maxxing-base-only` only — see
      "Branch split" above): `walletChains` → `[base]` in
      `src/lib/publicClients.ts`, cascading `ChainId` to the literal `8453`.
      Trimmed every `Record<ChainId, ...>` map that needed it: `chainAssets.ts`,
      `chainInfo.ts` (`CHAIN_INFO`), `cowApi/api.ts`
      (`COW_API_URL_BY_CHAIN_ID`), and `publicClients.ts`'s `chainNames`/
      `DRPC_NETWORKS`/`RPC_PROVIDERS`/`createWalletRpcTransports`/
      `publicClientsFromNames`/`publicClientsFromIds`. Fixed `tokenCatalog.ts`
      to filter instead of throw (see "Branch split" above) so the untouched
      multi-chain catalog data doesn't crash the app. Commit `d4399b5`.
  - Deleted now-dead chain-gated code rather than leaving it broken: Sepolia's
    ENS-resolution branch in `schema.ts` (ENS was never offered on Base either),
    the Sepolia synthetic-test-token fixture and Ethereum/Gnosis historical-token
    entries in `supportedTokens.ts`. Generalized `MarketHoursNotice.tsx` to drop
    its Robinhood-only gate in favor of the already-chain-agnostic
    `configuredRouteMarketHours` check, since Base's new Stock Tokens share the
    same 24/5 exception and deserve the same notice.
  - Fixed `TokenLogo.tsx`'s mainnet-fallback logo URLs (`cowprotocolTokenLogoUrl`/
    `trustTokenLogoUrl`) by loosening their `chainId` parameter from `ChainId` to
    plain `number` — they deliberately also get called with the literal `1`
    (mainnet) as a last-resort fallback image source, unrelated to which chains
    are wallet-connectable.
  - **Still gap (not done)**: ~15 test files under `src/**/__tests__` import the
    now-removed multi-chain exports (`robinhood`, `plasma`, `mainnet`, `gnosis`,
    etc. from `publicClients.ts`) — see the full list captured via: `grep -rl
    "from .*publicClients" src --include="*.test.ts*" | xargs grep -l
    "robinhood\|plasma\|mainnet\|gnosis\|arbitrum\|avalanche\|bsc\|linea\|sepolia"
    -i`. These will fail to compile/run as-is. NOT fixed this session — no
    working `tsc`/`jest` here to verify changes against 15 files safely (see TS
    gap below); this is the single most important next step.
- [x] README.md / docs/supported-networks.md: added a Base-only demo banner at
      the top (not a full rewrite — the rest of supported-networks.md still
      accurately documents the multi-chain `main` app for context). Commit
      `d4399b5`.
- [ ] Run full check suite and fix fallout: `python3 -m unittest discover -s scripts
      -p 'test_catalog*.py'` (works here, already passing), `pnpm exec tsc
      --noEmit`, `pnpm test:jest --runInBand`, `pnpm lint`, `pnpm build` (none
      of these work in this sandbox — no `NPM_TOKEN` for the private `@bleu/ui`
      package, confirmed by trying `NPM_TOKEN=dummy pnpm install`: everything
      else installs, only `@bleu/ui` 401s. Try again if a future session has a
      real token; otherwise the next step has to be careful manual test-file
      editing plus re-reading, same discipline as the production-code pass above).
- [ ] Final review pass before calling it done, once the test files are fixed
      and (ideally) actually run.

## Why this isn't just data entry (read before touching the oracle code)

Robinhood's Stock Token feeds work because the published Chainlink price
(`productTypeCode: primaryTokenizedPrice`) **already bakes in the issuer
multiplier** — the feed value directly equals the token's per-unit USD price, so
the app's `assetRelationship: "exact-asset"` model (one feed price = one token's
USD value, no extra math) holds exactly. `docs/token-catalog.md` explicitly says
this exception "does not apply to other chains" — written when only Robinhood had
been reviewed, not as a permanent ban.

Coinbase's Base tokenized stocks (B20 standard) are architecturally similar but
described differently in Coinbase's own docs: "Token Price = Underlying Equity
Market Price × Multiplier," with the multiplier read from an on-chain registry
and adjusted over time for reinvested dividends/corporate actions. This reads
like the feed might be a *raw*, unmultiplied equity price — which would make it
unsafe to plug in directly (see Sandisk below, multiplier = 8).

**This was checked empirically, not assumed** (2026-12-07, Base block 67521913):
called `latestRoundData()` on Coinbase's Base Chainlink feeds directly via two
independent public RPCs (`mainnet.base.org`, `base-rpc.publicnode.com`) and
compared against real-world market prices from independent sources (web search).
For Sandisk (SNDK, multiplier 8 in Coinbase's API): real SNDK traded at $90.26
(Dec 7 2026, after an 11.9% drop that day); the Base feed reported $723.35 —
$90.26 × 8 = $722.08, matching within the day's price movement. For Apple (AAPL,
multiplier ~1.0005): real price $349.46 vs feed $349.69. For ServiceNow (NOW,
multiplier 1): real price ~$84 (early Dec) vs feed $83.40. **Conclusion: the
Base feed's published value already includes the multiplier**, exactly like
Robinhood's. The "Token Price = Market Price × Multiplier" language in Coinbase's
docs describes how Coinbase/Chainlink construct the feed internally, not an extra
step integrators must perform. Safe to treat as `assetRelationship: "exact-asset"`,
same as Robinhood.

This means the code fix needed is real but narrow: `src/lib/tokenCatalog.ts`'s
`parseOracleApprovals` hardcodes the 24/5 `marketHours` custom-category exception
to `token.chainId === robinhood.id`. Generalize this to also accept Base
(`8453`) — don't just delete the restriction (keep it an explicit allowlist of
reviewed stock-feed chains, not "any chain"), since loosening it for an
unreviewed chain would be the actual safety hole the original restriction guards
against.

## Verified Base tokenized-stock data (final — do not re-derive)

Source chain: **Coinbase's live, official APIs** (same evidentiary tier as
Robinhood's `api.robinhood.com/rhj/assets`):
- Token list + contract addresses + decimals + ISIN + multiplier:
  `https://api.coinbase.com/v1/tokenized-stocks` (paginated via `next_page_token`,
  478 tokens total as of 2026-12-07)
- Official token→price-feed mapping: `https://api.coinbase.com/v1/tokenized-stocks/nav-feeds`
  (`contract_address` → `nav_feed_address`)
- Chainlink's canonical Base feed directory (cross-check):
  `https://reference-data-directory.vercel.app/feeds-ethereum-mainnet-base-1.json`
- Methodology doc: `https://github.com/smartcontractkit/documentation/blob/main/src/content/data-feeds/tokenized-equity-feeds/coinbase.mdx`
- Identity/custody doc: `https://docs.base.org/base-chain/asset-issuance/tokenized-stocks-on-base`
  (B20 standard, bankruptcy-remote custody via Coinbase Onchain SPV Ltd / ADGM,
  "Coinbase tokenized stocks are only available to persons in eligible
  jurisdictions outside of the U.S." — consistent with Stocks Maxxing's own rule
  that in-scope projects must not enable trading for U.S. users)

**Excluded 24/5 feed found but NOT usable**: `COIN` (Coinbase's own stock) has a
Chainlink feed (`cbcoin-usd`) but Coinbase does not issue a `COINc` token (checked
across all 478 tokens — none match) — presumably a conflict-of-interest/compliance
exclusion. No token to route sell orders against, so skip it.

**Excluded by design**: every `*-247` feed path (e.g. `cbgoogl-usd-247`,
`cbnvda-usd-247`, `cbtsla-usd-247`) is Coinbase's smoothed 24/7 reference, which
`docs/token-catalog.md` already explicitly excludes ("does not... allow 24/7
smoothed references"). Confirmed the plain (non-`-247`) path is what Coinbase's
own `nav-feeds` endpoint maps to — e.g. GOOGL's `nav_feed_address` matches
`cbgoogl-usd`'s proxy, not `cbgoogl-usd-247`'s.

**18 approved candidates** — on-chain verified at Base block **67521913**
(2026-12-07, via `eth_getCode` + `decimals()` + `latestRoundData()` on both the
token and feed contract, from two independent public RPCs):

| Symbol | Token contract (Base) | Feed proxy (Base) | Decimals | Multiplier (at review) | Feed price at review |
|---|---|---|---|---|---|
| AAPL | `0xb200000000000000000000C2e324d24d7eEcd1fb` | `0x787f13dEa48Db0897CbCDD985de77809D837F988` | 8/8 | 1.0005003893019802 | 349.6949 |
| AMD | `0xB2000000000000000000000d8Ce462E99ee7A47B` | `0xCF5fc199F6Fd382c06268Eb68205C134E533baF1` | 8/8 | 1 | 428.0400 |
| AMZN | `0xb200000000000000000000d9192b6B456483C2E8` | `0x06A8E4b3aBB3B7543d8396FB2B763d22820cB295` | 8/8 | 1 | 255.6190 |
| ANT (Anthropic, PBC) | `0xb20000000000000000000016e38FD364d271Ba28` | `0xeEDc7412E991a3F2BD693eb2aC7fB0F27d4660dA` | 8/8 | 1 | 114.8234 |
| CRCL | `0xB20000000000000000000019f6E7C675b73C2e4D` | `0x0231cF2635D1E17bB5c2462cc7504Ba1fBd61f33` | 8/8 | 1 | 45.2064 |
| GOOGL | `0xb2000000000000000000002D0BA3164cc74f58B7` | `0x5bF49E0ffA937CE2FfF033c739aD7C634c4D34F2` | 8/8 | 1.0003771186767842 | 287.7536 |
| INTC | `0xB2000000000000000000004AFF16039bA04bdFBc` | `0xAB657C39bac0D5886250D70849e2E3E008F2EECB` | 8/8 | 1 | 55.7050 |
| META | `0xb2000000000000000000008bC8786B856E61707C` | `0x6526aE6797A76123638b863AeE4dD27Ba4E4b27D` | 8/8 | 1.0003137922895982 | 652.9498 |
| MSFT | `0xB200000000000000000000Ab99cFa739E253872B` | `0xeB10A6c9aa7E537aEd766C08c35Dae35B321b18c` | 8/8 | 1 | 457.6098 |
| MSTR (Strategy Inc.) | `0xb2000000000000000000004884b426556b92883d` | `0xB3cE282CD188b35DA0E38D8Bc7d58e33173D202a` | 8/8 | 1 | 63.7205 |
| NFLX | `0xb20000000000000000000058B8c947e44011dFE6` | `0x47B87f45bD4b579c39384BfDEc9B22aF43946E23` | 8/8 | 1 | 59.0573 |
| NOW (ServiceNow) | `0xB20000000000000000000082Cd2C7801305808Df` | `0x5DC18AD2c67B136f56B17352fFEC2B7685691269` | 8/8 | 1 | 83.4000 |
| NVDA | `0xb20000000000000000000078ee7ce2fE4908108C` | `0x04689a41629776563E6822F76f2e57D148d28513` | 8/8 | 1.0005379395763694 | 130.5602 |
| ORCL | `0xb200000000000000000000347AFbA223D7B6b63C` | `0xA38eE6B67F266FdAcAcf7555226C792c75104687` | 8/8 | 1.0000399883233386 | 94.8988 |
| PLTR | `0xb2000000000000000000007d16372840dF4dAbbe` | `0xe4A7ae370fbaed5B05F9bA1af56D2B5E10c8A0a5` | 8/8 | 1 | 177.4906 |
| SNDK (Sandisk) | `0xb200000000000000000000397293Cb8cda9a10c5` | `0x388b0dC46C0Fb05A74BeE0994fa5b02c6Fcca2eA` | 8/8 | 8 | 723.3479 |
| SPCX (SpaceX) | `0xb2000000000000000000007b9fcbd005511aCBd5` | `0x6A634B235903C4ad6376892180d6fF8612e3Fa68` | 8/8 | 1 | 128.7450 |
| TSLA | `0xb2000000000000000000001e800a7f5189430cD0` | `0xFaf869185383a24F8cb00e27BdA6b63B9905DCb4` | 8/8 | 1 | 365.2550 |

Raw verification data saved at `/tmp/base-stock-verification.json` on the machine
this was run on (not committed — regenerate if needed, or re-run the eth_call
script embedded in this plan's history; the table above is the durable record).
Chainlink feed heartbeat/maxAge: **86400 seconds** for all of these (`"heartbeat":
86400` in the reference-data-directory entries, same as Robinhood). `marketHours:
"us_equities_24/5"`, `feedCategory: "custom"`, `productTypeCode:
"primaryTokenizedPrice"` for every entry (checked on `cbtsla-usd`'s full JSON,
pattern holds for the group — same taxonomy Robinhood's feeds use).

Overlap with Robinhood's 33-token list: AAPL, AMD, AMZN, COIN(excluded), CRCL,
GOOGL, INTC, META, MSFT, MSTR, NVDA, ORCL, PLTR, SNDK, SPCX, TSLA already exist on
Robinhood too. Base-exclusive additions here: NFLX, ANT (Anthropic), NOW
(ServiceNow) — not in Robinhood's list.

## Status update (2026-12-08, later same day) — test-suite fix in progress

Used the `@bleu/ui`-removal trick below for real this time (not just to
verify — to actually run `jest` and fix test files against ground truth).
**Started at 38 failing suites / 258 failing tests** (after the production
code + catalog work was already solid). **Currently: 26 failing suites / 124
failing tests.** Progress, not done.

**Of the 26 remaining failing suites, 16 are not fixable in this sandbox at
all** — they're `src/components/__tests__/*.test.tsx` files whose components
import `@bleu/ui` directly, so removing that package (the only way to get a
working `node_modules` here) makes them fail to resolve modules entirely, independent
of anything chain-related:
```
AdvancedSettingsPanel, ApprovalRepair, CancelOrderDialog,
ConsolidatedOrdersTable, DataTable, landingPage, LimitPriceInputCard,
orderDetailsHealth, orderNotifications, PriceInputCard, ReviewOrderPanel,
SlippageInputCard, standaloneOrders, StopLossCreation, SwapForm, TokenSelect
```
These need a real `NPM_TOKEN` to ever verify. Don't attempt them blind in a
future session without one — reasoning-only edits to 16 component test files
is exactly the scale of risk this whole approach was meant to avoid. If a
future session has a real token, these are next.

**10 remaining files ARE fixable here** (don't import `@bleu/ui`, confirmed by
running them — they show real named test failures, not module-resolution
errors):
```
src/lib/__tests__/oraclePrice.test.ts       (module-load throw: "Unsupported chain")
src/lib/__tests__/oracleRouter.test.ts      (~20 failing tests, heavily multi-chain/Sepolia; not yet started this pass)
src/lib/__tests__/orderSizeLimit.test.ts    (module-load throw: "Unsupported chain")
src/lib/__tests__/runtimeOraclePolicy.test.ts
src/lib/__tests__/stopLossOrders.test.ts
src/lib/__tests__/stopLossPlacement.test.ts
src/hooks/__tests__/useDraftOrder.test.ts       (module-load throw: "Unsupported chain")
src/hooks/__tests__/useOraclePrice.test.tsx
src/hooks/__tests__/useOrderQuote.test.tsx
src/hooks/__tests__/useStopLossApprovalRepair.test.ts
```
Pick these up next, in roughly this order (smallest/clearest first). Use the
exact same method as everything already fixed this session:
1. Re-apply the `@bleu/ui` trick (see below) to get a working `node_modules`.
2. `node_modules/.bin/jest <file> --silent` to see real failures.
3. Fix by inspection: bare numeric `chainId: N` literals need to become `8453`
   (grep for `chainId: 1\b`, `chainId: 100\b`, etc. — don't trust a chain-name
   grep alone, several real bugs here only showed up as bare numbers). Tests
   that fundamentally need 2+ distinct configured chains to assert anything
   (e.g. "keeps caches separate for each chain") get deleted, not contorted.
   Tests whose *fixture* happens to no longer exist (e.g. referencing a
   deleted Sepolia/historical-token entry) get deleted too, not kept with a
   fake replacement.
4. Where a fix changes a derived hash/digest value (conditionalOrderHash,
   orderDigest, orderUid, paramsHash, scheduleId), don't hand-compute it —
   add a temporary `console.log` of the real function call with real inputs,
   run just that test (`jest <file> -t "<test name>"`, no `--silent`), copy
   the printed value into the expectation, then remove the console.log. This
   worked cleanly in `pollerStopLoss.test.ts` (3 hashes fixed this way) and is
   much safer than reasoning about keccak256 by hand.
5. Re-run the file, confirm green, commit with a specific message (what
   changed and why), **before moving to the next file** — small verified
   commits, not one giant unverified one. Every commit on this branch so far
   following this discipline has been individually safe to trust.
6. Periodically re-run the FULL suite (`jest --silent 2>&1 | grep "^Tests:\|^Test Suites:"`)
   to track the real aggregate count, and `grep "^FAIL"` to regenerate the
   remaining-files list — don't trust this document's counts once they're a
   few commits old, regenerate them.
7. **Before ending any session/turn**, revert `package.json`/`pnpm-lock.yaml`
   (`git checkout -- package.json pnpm-lock.yaml`) and `rm -rf node_modules`.
   Verify `git status --short` shows nothing unexpected before committing
   anything else. A silent multi-pathspec `git add` failure already bit this
   session once (see commit `d6bc535` — an earlier commit's message claimed
   three files were fixed, but a `git add` with one stale/renamed pathspec in
   the same command silently staged nothing for the other paths; always
   `git status --short` immediately after any multi-path `git add` and
   confirm what's actually about to be committed, don't trust the command
   succeeding silently).

Real bugs found and fixed this pass worth knowing about if debugging similar
symptoms later: `src/lib/contracts.ts`'s `POLLER_ADDRESS_BY_CHAIN_ID` and
`src/lib/tokenCatalog.ts`'s dead `chainId === ROBINHOOD_CHAIN_ID` comparison
(see the "real bugs tsc caught" commit) — both were missed by the original
chain-name grep sweep and would have shipped broken.

## IMPORTANT: a working tsc is available via a local-only hack (2026-12-08)

`@bleu/ui` is the only package that needs a real `NPM_TOKEN` (GitHub Packages).
Every other dependency installs fine from the public registry. Trick: **temporarily
delete the `"@bleu/ui": "^0.1.133",` line from `package.json`'s `dependencies`**,
then run `NPM_TOKEN=dummy corepack pnpm@9 install --no-frozen-lockfile`. This
links a real `node_modules` (confirmed: `node_modules/.bin/tsc` works, real
`pnpm exec jest` likely works too — not yet tried). Running the real
`node_modules/.bin/tsc --noEmit` against the real project, filtering out lines
containing `@bleu/ui` (the only package genuinely missing — everything that
imports it, mostly `src/components/*`, shows cascading "cannot find module"
and downstream implicit-`any` noise that is NOT a real bug), gives **real,
trustworthy signal** on every other file, including all of `src/lib/*` and
every test file.

**This is a local-only, uncommitted verification hack.** `package.json` and
`pnpm-lock.yaml` are modified on disk right now (as of writing this) to
support it — check `git status` before trusting anything else about repo
state, and **revert both files (`git checkout -- package.json pnpm-lock.yaml`)
before any commit that isn't specifically about re-documenting this trick**.
If you find `package.json` missing `@bleu/ui` and you didn't just do this
yourself, that's this hack left applied from an earlier turn — revert it,
don't assume it's intentional.

This materially changes the plan: the test-suite fixes below don't have to be
done by careful unverified reasoning anymore. Use this tsc loop — it already
caught one real bug my manual reasoning missed (`src/lib/tokenCatalog.ts`'s
`chainId === ROBINHOOD_CHAIN_ID` comparison: I'd assumed a plain `const x = N`
widens to `number`, but tsc infers the literal type for an unannotated numeric
const and correctly flagged "types '8453' and '4663' have no overlap") and a
real production bug my grep-by-chain-name sweep completely missed
(`src/lib/contracts.ts`'s `POLLER_ADDRESS_BY_CHAIN_ID`, keyed by bare numeric
literals with no chain names to grep for — already fixed, commit pending).

**Also found: far more test files are affected than the original ~15-file
estimate** (which only searched for chain *names* like "robinhood"/"sepolia").
A real `tsc --noEmit` run found **36 test files** with real errors — most from
bare numeric `chainId: 1`/`chainId: 100` literals my text search never caught.
Current full list + per-file error counts is in `/tmp/tsc-full-output2.txt` on
whatever machine ran this (not committed — regenerate with the command below
if it's gone; don't trust a stale copy).

To regenerate the check:
```
# from repo root, after the package.json edit + pnpm install above
node_modules/.bin/tsc --noEmit 2>&1 > /tmp/tsc-out.txt
grep -oE "^src/[^(]+\(" /tmp/tsc-out.txt | sed 's/($//' | sort | uniq -c | sort -rn
```

## Branch split (2026-12-08)

User decided: network restriction should **hide, not delete** the other
chains' reviewed catalog data, and must happen on a **separate, throwaway
branch that will never merge to main** — `feat/stocks-maxxing-base` (the
stock-token work) stays mergeable/clean; `demo/stocks-maxxing-base-only`
(branched from it) carries the Base-only network restriction on top. If you're
reading this from `demo/stocks-maxxing-base-only`, that's expected. If you're
on `feat/stocks-maxxing-base` and see network-restriction changes, something
went wrong — they don't belong there.

### What "hide, don't delete" meant architecturally

`ChainId` (in `src/lib/publicClients.ts`) is derived from `walletChains`,
which is now `[base]` — so `ChainId` is now the single literal type `8453`.
That cascades correctly through every `satisfies Record<ChainId, ...>` map
(chainNames, DRPC_NETWORKS, RPC_PROVIDERS, publicClientsFromNames/Ids,
CHAIN_INFO, CHAIN_ASSETS, COW_API_URL_BY_CHAIN_ID) — all trimmed to Base-only,
done.

The one place narrowing `ChainId` would have been actively destructive:
`src/lib/tokenCatalog.ts` processes `data.tokens` from `src/lib/
tokenCatalogData.json` **unconditionally at module load**, for every chain in
that file — including the 33 Robinhood Stock Tokens and ~230 other reviewed
approvals on 8 other mainnets, none of which I'm deleting. The original code
called `catalogChainId()`, which **threw** for any chain not in
`isConfiguredChainId` — i.e. it would have crashed the whole app at import
time the moment `ChainId` narrowed. Fixed by filtering (`.filter((token) =>
isConfiguredChainId(token.chainId))` before the `TOKEN_CATALOG` map, and an
early `continue` in the oracle-building loop) instead of asserting — that
data is now correctly treated as "present but not configured," not an error.
`USD_TOKENS` shrank to just `{8453: ...}` since `ChainId` no longer needs the
other 10 keys.

Don't re-litigate this split if resuming cold: it was a deliberate choice,
confirmed with the user, not a shortcut.

## Pipeline internals read so far (2026-12-07) — don't re-read these cold

Read in full: `scripts/token_catalog/expansion.py`, `scripts/token_catalog/
instruments.py`, `scripts/token_catalog/snapshot.py`. Not yet read:
`metadata.py`, `live.py`, `observations.py`, `assets.py`, and the
`scripts/test_catalog*.py` suite (~1800 lines) — read these before changing
`snapshot.py`/`instruments.py`, since that's where the safety invariants are
tested.

**The Robinhood-only restriction is duplicated in Python, not just TS.** Two
places enforce it, and both need a matching, deliberate generalization (not a
blanket loosening):

1. `src/lib/tokenCatalog.ts` (`parseOracleApprovals`) — the TS runtime check the
   app actually uses at request time.
2. `scripts/token_catalog/snapshot.py` (`approval_source_reason`) — the Python
   check that validates `scripts/catalog-policy.json` and regenerates
   `src/lib/tokenCatalogData.json`. This is the one that actually matters for
   whether `python3 -m unittest discover -s scripts -p 'test_catalog*.py'` and
   `pnpm catalog prepare --check` pass.

In `snapshot.py`, `approval_source_reason` detects a Robinhood stock approval
via `identity.get("robinhoodStockToken")` (a Robinhood-specific identity field
holding `{"uid": "0x<64 hex>", "feedBase": "<ticker>"}`, checked against the
token's live `uid()` getter) **and/or** `"marketHours" in approval`, then
requires `approval["chainId"] == ROBINHOOD_CHAIN` inside that branch. To extend
this to Base:
- Need a parallel identity marker for Coinbase tokens — e.g.
  `identity.get("coinbaseStockToken")` — since Coinbase's B20 tokens don't have
  Robinhood's `uid()` getter; identity instead comes from Coinbase's own
  `api.coinbase.com/v1/tokenized-stocks` listing (ISIN + live contract address),
  which is the identityEvidence we already have. Design a Coinbase-appropriate
  required-fields check analogous to the uid regex (e.g. require `isin` matching
  `^[A-Z]{2}[A-Z0-9]{9}[0-9]$` plus the exact `contract_address` match), not a
  literal copy of the uid scheme.
- Widen the `chainId == ROBINHOOD_CHAIN` check to an explicit allowlist of two
  chains (Robinhood, Base) — keep it an allowlist, not "any chain", since an
  unreviewed chain hitting this branch is the exact hole the original check
  prevents.
- `ROBINHOOD_FEED_ALIASES` is a narrow one-off (Dell's feed ticker differs from
  its symbol on Robinhood) — check whether any of the 18 Base symbols need an
  analogous alias (ANT is the one to double check: Coinbase's ANT = Anthropic,
  PBC, ticker collision risk with "Aragon Network Token (ANT)" if that's already
  in the general crypto catalog on Base — check `tokenCatalogData.json` for an
  existing Base `ANT` entry before adding this one, and disambiguate by address,
  not symbol, if so).
- `check_sell`/`stage()` reuse `assetRelationship: "exact-asset"` generically —
  no chain gate there, so no change needed in that part.

**The pipeline doesn't auto-generate stock approvals.** `discover_instruments`
(in `expansion.py`) only *reports* candidate stock feed rows (terminal reason
`"session-guard-required"` for rows that pass every structural check and are
just waiting on the manual 24/5-exception sign-off — confirmed by tracing
`stock_report()`'s branches against the real Coinbase Base feed JSON: it ends on
exactly that reason for e.g. `cbtsla-usd`). Someone hand-wrote the 33 Robinhood
stock approval entries (evidence fields, `assetRelationship`, etc.) and ran them
through `stage()` for live verification — that's why they carry
`"verificationBatch": "bulk-20261124T124809Z"` and a `snapshotFingerprint`.
**Do the same for the 18 Base entries**: hand-write them (template =
the Robinhood AAPL entry in `catalog-policy.json`, data = the verified table in
this file), then run them through the real `scripts/catalog.py stage` command
(need to read `catalog.py`'s CLI args and `live.py` to know the exact invocation
and what `live.verify_candidate_routes` re-checks on-chain before accepting them)
rather than hand-editing `tokenCatalogData.json` directly.

**`stock_report`'s issuer filter** (`instruments.issuer_stock_row`) matches
Robinhood by `asset.startswith("Robinhood ") or name.startswith("Robinhood ")
or "(Robinhood Tokenized" in asset`, and Ondo by `"(Ondo Tokenized" in asset or
"(Ondo API)" in name`. Coinbase's Base feeds have top-level `name: "Coinbase
TSLA"` and `assetName: "Tesla (Coinbase Tokenized Equity)"` (confirmed on the
live `cbtsla-usd` feed JSON) — add a third branch:
`name.startswith("Coinbase ") or "(Coinbase Tokenized Equity)" in asset`.

**Issuer snapshot pinning doesn't fit Coinbase's API as-is.** `instruments.
fetch_issuer` does one GET with an optional exact sha256 pin — fine for
Robinhood's single-document registry, but Coinbase's identity source is two
paginated REST endpoints (478 tokens across 5 pages for `/v1/tokenized-stocks`,
plus `/v1/tokenized-stocks/nav-feeds`) that changes as Coinbase lists more
stocks. Plan: write a small Coinbase-specific fetch function (not reusing
`fetch_issuer` literally) that paginates both endpoints fully, assembles a
canonical combined JSON blob, and pins *that* blob's sha256 as our own
point-in-time snapshot (write it to `scripts/catalog-sources.json` the same way
`ISSUER_SOURCES["ondo"]`/`["robinhood"]` do) — we choose the pin, same as every
other source's `(url, sha256)` tuple; it just can't be "the hash of one plain
HTTP GET" like the others.

## Next concrete steps (in order)

1. Read `scripts/token_catalog/metadata.py`, `expansion.py`, `snapshot.py` to
   understand exactly how `catalog-sources.json` + `catalog-policy.json` feed into
   `scripts/catalog.py prepare` and produce `src/lib/tokenCatalogData.json` +
   `.cache/token-catalog/` + pinned images in `public/assets/tokens/`. Do not
   hand-edit `tokenCatalogData.json` directly if the pipeline expects to regenerate
   it — follow whatever `docs/token-catalog.md`'s "steps to change and regenerate
   the catalog" actually says.
2. Add a Coinbase Base source entry to `scripts/catalog-sources.json` (URL +
   sha256 pin of `https://api.coinbase.com/v1/tokenized-stocks` and the nav-feeds
   endpoint, following the existing pinning convention).
3. Add the 18 token approvals to `scripts/catalog-policy.json` (chainId 8453),
   using the Robinhood AAPL entry as the literal template, substituting the
   verified addresses/evidence above. Evidence URLs to cite per entry:
   identityEvidence → Coinbase tokenized-stocks API; representationEvidence →
   docs.base.org tokenized-stocks page; methodologyEvidence → smartcontractkit
   coinbase.mdx; sourceEvidence → reference-data-directory Base feeds file +
   this session's `eth_call` cross-check against real market prices.
4. Generalize `src/lib/tokenCatalog.ts`'s marketHours/custom-category check to
   accept Base alongside Robinhood.
5. Run `scripts/catalog.py prepare` to regenerate the catalog, fetch/pin the 18
   token icons from Coinbase's `icon_url` fields.
6. Update `docs/token-catalog.md` with a "Base Stock Tokens" section.
7. Do the network-restriction trim (separate concern from the stock-token work;
   can be done before or after — doing it after is probably easier so the Base
   stock-token work still gets exercised by the fuller test suite while in
   progress, then trim at the end).
8. Update README.md and docs/supported-networks.md for the Base-only product.
9. Run full checks, fix fallout, commit incrementally with clear messages.

## Status update (2026-12-08, session end) — all sandbox-fixable work done

**Finished `stopLossOrders.test.ts`** (the last file from the "10 fixable"
list above): collapsed its two multi-chain tests to Base-only, bulk-replaced
remaining `chainId: 1` literals, fixed a literal `"1:stop-loss-1"` id string
the chain-pattern grep missed, and swapped the module-level `parent` fixture's
`sellToken`/`buyToken` from mainnet WETH/USDC contract addresses to their real
Base addresses (`0x4200...0006` / `0x833589fcd6edb6e08f4c7c32d4f71b54bda02913`)
— the mainnet addresses aren't in the Base-only catalog, so symbol/decimal
resolution was silently failing to "Unknown token"/`null` before this fix,
which jest's `toMatchObject` partial matching mostly papered over except for
4 assertions. 34/34 tests pass, 0 tsc errors. Commit `ced83fb`.

**Then re-swept the full test tree**, not just the two directories
(`src/lib/__tests__`, `src/hooks/__tests__`) tracked by the earlier status
section — also checked `src/utils/__tests__/*`, `src/lib/__tests__/
orderOrigin.test.ts`, and 6 `src/components/__tests__/*` files that were never
in the original "16 blocked" list (`AnalyticsProvider`, `catalogLogos`,
`pastureAnimation`, `pixelIcon`, `reviewPanelHeight`, `termsPage`) because
they don't import `@bleu/ui` and are therefore actually verifiable here.
8 of those 9 files needed zero changes. One — `catalogLogos.test.tsx` — had a
real `tsc`-only type error (three tests pass a deliberately-other chain id to
`TokenLogo`'s `chainId?: ChainId` prop to exercise its historical/unknown-chain
fallback path; `ChainId` is now the literal `8453`, so the bare `100`/`1`
literals no longer type-check). Fixed with the same `as unknown as ChainId`
cast-with-comment pattern used elsewhere this session. 7/7 tests pass, 0 tsc
errors. Commit `da6c744`.

**Full regression confirmation**: `jest src/lib/__tests__/ src/hooks/__tests__/`
→ 28 suites / 633 tests, all passing. Plus the 9 newly-checked files above →
all passing. A full `tsc --noEmit`, filtered for anything NOT mentioning
`@bleu/ui` and NOT inside `src/components/__tests__/` or the small set of
`src/components/*.tsx` production files whose prop/event types come from
`@bleu/ui`, shows **zero remaining real errors**.

**Everything verifiable in this sandbox is now done and committed.** The
only remaining gap is exactly what was already documented: the 16
`src/components/__tests__/*.test.tsx` files that import `@bleu/ui` directly
(`AdvancedSettingsPanel, ApprovalRepair, CancelOrderDialog,
ConsolidatedOrdersTable, DataTable, landingPage, LimitPriceInputCard,
orderDetailsHealth, orderNotifications, PriceInputCard, ReviewOrderPanel,
SlippageInputCard, standaloneOrders, StopLossCreation, SwapForm, TokenSelect`)
plus a handful of `src/components/*.tsx` production files whose implicit-`any`
errors under the `@bleu/ui`-removal hack are themselves artifacts of that
removal (their real types come from `@bleu/ui`'s exports) rather than real
bugs — both need a real `NPM_TOKEN` to verify safely. Don't attempt either
blind in a future session; this was deliberately treated as out of scope for
a sandbox with no working private-registry credentials, exactly as flagged
earlier in this document.

If a future session gets a real `NPM_TOKEN`: run `pnpm install && pnpm exec
tsc --noEmit && pnpm test:jest --runInBand && pnpm lint && pnpm build` with no
hack needed, fix whatever those 16 component test files (and any production
component type fallout) actually show, same careful-small-commits discipline
as everything else on this branch. Until then, this branch
(`demo/stocks-maxxing-base-only`, on top of `feat/stocks-maxxing-base`) is as
complete as it can get here.

## Resuming after a context reset or session restart

Read this file, check `git log --oneline` on this branch for what's actually
landed (status checkboxes above may lag reality — trust git over this file's
checkboxes if they conflict, and fix the checkboxes), then continue from the
first unchecked item.
