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
- [ ] Code: generalize the `marketHours` 24/5 stock-feed exception in
      `src/lib/tokenCatalog.ts` beyond `robinhood.id` to also cover Base.
- [ ] Data: add 18 new token approvals to `scripts/catalog-policy.json` for
      chainId 8453 (Base already has chain-level `status: "approved"`, no chain
      entry change needed).
- [ ] Data: add a Coinbase Base metadata source to `scripts/catalog-sources.json`
      analogous to the Robinhood registry source.
- [ ] Pipeline: regenerate `src/lib/tokenCatalogData.json` / `.cache/token-catalog`
      via `scripts/catalog.py` (need to read `scripts/token_catalog/*.py` first —
      not yet read in detail).
- [ ] Images: source/pin token icons for the 18 new tokens (Coinbase provides
      `icon_url` per token in its API response).
- [ ] Docs: update `docs/token-catalog.md` (new "Base Stock Tokens" section,
      mirroring the existing Robinhood Chain section) and `docs/supported-networks.md`.
- [ ] Network restriction: trim `src/lib/publicClients.ts` (`walletChains`,
      `chainNames`, `DRPC_NETWORKS`, `RPC_PROVIDERS`, `publicClientsFromNames/Ids`),
      `src/lib/chainInfo.ts` (`CHAIN_INFO`), `src/lib/chainAssets.ts` to Base only.
      Let `tsc --noEmit` find every downstream file that still references a
      removed chain (`satisfies Record<ChainId, ...>` patterns will force this).
  - **Decision**: "only Base" is read literally — Sepolia and Robinhood are also
    dropped, not just the other 8 mainnets. This breaks tests that use Sepolia's
    synthetic fixed-test-feed as a safe sandbox (README: "Sepolia offers only WETH
    into the existing 18-decimal USDC test token, with fixed test feeds"). Those
    tests will need Base-native fixtures instead. Flagging this trade-off; proceeding
    per literal instruction since it's all on an isolated branch.
- [ ] README.md: update the chain list / "Ten mainnets..." language.
- [ ] Run full check suite and fix fallout: `python3 -m unittest discover -s scripts
      -p 'test_catalog*.py'`, `pnpm exec tsc --noEmit`, `pnpm test:jest --runInBand`,
      `pnpm lint`, `pnpm build`.
- [ ] Final review pass before calling it done.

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

## Resuming after a context reset or session restart

Read this file, check `git log --oneline` on this branch for what's actually
landed (status checkboxes above may lag reality — trust git over this file's
checkboxes if they conflict, and fix the checkboxes), then continue from the
first unchecked item.
