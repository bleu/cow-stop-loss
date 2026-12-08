import type { Address } from "viem";

import type { Oracles } from "./oracleRouter";
import {
  type ChainId,
  isConfiguredChainId,
  isSupportedChainId,
} from "./publicClients";
import data from "./tokenCatalogData.json";

// Robinhood Chain (4663) is not a wallet-selectable network in this Stocks
// Maxxing demo (see .scratch/stocks-maxxing-base/spec.md), but its catalog
// data is intentionally kept, not deleted, in tokenCatalogData.json. This
// numeric id lets the few checks below that still reference it compile
// without reintroducing a wallet-connectable Robinhood chain.
const ROBINHOOD_CHAIN_ID = 4663;

// Chains with a reviewed 24/5 tokenized-stock exception (see docs/token-catalog.md).
// This mirrors scripts/token_catalog/snapshot.py's STOCK_SESSION_CHAINS allowlist;
// keep both in sync. Each chain here has its own dated oracle review — this is an
// explicit allowlist, not a general bypass for any chain.
const STOCK_SESSION_CHAIN_IDS: ReadonlySet<number> = new Set([ROBINHOOD_CHAIN_ID, 8453]);

export type AssetClass =
  "volatile" | "usd-pegged" | "usd-linked" | "other-stable" | "unknown";

export type MarketHours = "us_equities_24/5";

export interface OracleApproval {
  maxAgeSeconds: number;
  marketHours?: MarketHours;
}

export type OracleApprovals = Partial<Record<keyof Oracles, OracleApproval>>;

export interface CatalogToken {
  assetClass: AssetClass;
  chainId: ChainId;
  address: Address;
  symbol: string;
  name: string;
  decimals: number;
  logoURI: string;
}

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function assetClass(value: unknown): AssetClass {
  return value === "volatile" ||
    value === "usd-pegged" ||
    value === "usd-linked" ||
    value === "other-stable"
    ? value
    : "unknown";
}

// tokenCatalogData.json intentionally still contains entries for chains this
// demo doesn't configure (e.g. the 33 Robinhood Stock Tokens and the other
// 8 mainnets) — hidden, not deleted, per .scratch/stocks-maxxing-base/spec.md.
// Filter here instead of asserting/throwing, since that data is expected and
// not an error.
export const TOKEN_CATALOG: CatalogToken[] = data.tokens
  .filter((token) => isConfiguredChainId(token.chainId))
  .map((token) => ({
    chainId: token.chainId as ChainId,
    address: token.address as Address,
    symbol: token.symbol,
    name: token.name,
    decimals: token.decimals,
    logoURI: token.logoURI,
    assetClass: assetClass(record(token).assetClass),
  }));

function reviewedDecision(value: unknown, decision: string): boolean {
  const review = record(value);
  if (
    review.decision !== decision ||
    typeof review.evidence !== "string" ||
    !review.evidence.trim() ||
    typeof review.reviewDate !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(review.reviewDate)
  )
    return false;
  const timestamp = Date.parse(`${review.reviewDate}T00:00:00Z`);
  return (
    Number.isFinite(timestamp) &&
    new Date(timestamp).toISOString().slice(0, 10) === review.reviewDate &&
    timestamp <= Date.now()
  );
}

export function parseOracleApprovals(value: unknown): {
  oracles: Oracles;
  oracleApprovals: OracleApprovals;
} {
  const token = record(value);
  const oracles: Oracles = {};
  const oracleApprovals: OracleApprovals = {};
  for (const quote of ["USD", "ETH"] as const) {
    const proxy = record(token.oracles)[quote];
    const approval = record(record(token.oracleApprovals)[quote]);
    const marketHours =
      approval.marketHours === "us_equities_24/5" &&
      STOCK_SESSION_CHAIN_IDS.has(token.chainId as number) &&
      quote === "USD" &&
      token.assetClass === "volatile" &&
      approval.assetRelationship === "exact-asset" &&
      approval.maxAgeSeconds === 86400
        ? approval.marketHours
        : undefined;
    const categoryReview = record(approval.sourceCategorySuitability);
    if (
      typeof proxy !== "string" ||
      !/^0x[0-9a-fA-F]{40}$/.test(proxy) ||
      approval.chainId !== token.chainId ||
      typeof token.address !== "string" ||
      typeof approval.tokenAddress !== "string" ||
      approval.tokenAddress.toLowerCase() !== token.address.toLowerCase() ||
      approval.quote !== quote ||
      ("marketHours" in approval && !marketHours) ||
      ("sourceCategorySuitability" in approval &&
        (!reviewedDecision(categoryReview, "accepted") ||
          (categoryReview.category !== "medium" &&
            !(categoryReview.category === "custom" && marketHours)))) ||
      (approval.assetRelationship !== "exact-asset" &&
        approval.assetRelationship !== "native-wrapper" &&
        approval.assetRelationship !== "bridged-underlying") ||
      ("representationSuitability" in approval &&
        (approval.assetRelationship !== "bridged-underlying" ||
          !reviewedDecision(
            approval.representationSuitability,
            "accepted-underlying-feed",
          ) ||
          record(approval.representationSuitability).bridgeRisk !==
            "not-priced-by-feed")) ||
      typeof approval.proxyAddress !== "string" ||
      approval.proxyAddress.toLowerCase() !== proxy.toLowerCase() ||
      typeof approval.maxAgeSeconds !== "number" ||
      !Number.isSafeInteger(approval.maxAgeSeconds) ||
      approval.maxAgeSeconds <= 0 ||
      ![
        "path",
        "snapshotFingerprint",
        "identityEvidence",
        "representationEvidence",
        "assetRelationshipReason",
        "methodologyEvidence",
        "sourceEvidence",
        "expectedDescription",
      ].every(
        (field) =>
          typeof approval[field] === "string" &&
          (approval[field] as string).trim().length > 0,
      ) ||
      typeof approval.reviewDate !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(approval.reviewDate) ||
      typeof approval.expectedDecimals !== "number" ||
      !Number.isInteger(approval.expectedDecimals) ||
      approval.expectedDecimals < 0 ||
      approval.expectedDecimals > 18
    )
      continue;
    oracles[quote] = proxy as Address;
    oracleApprovals[quote] = {
      maxAgeSeconds: approval.maxAgeSeconds,
      ...(marketHours ? { marketHours } : {}),
    };
  }
  return { oracles, oracleApprovals };
}

export function catalogUnavailableReason(chainId: ChainId): string | undefined {
  const chain = record(record(record(data).chains)[String(chainId)]);
  if (!isSupportedChainId(chainId))
    return "Stop-loss orders are unavailable on this network.";
  // chainId is always 8453 here (see ChainId above); the "pilot-only" status
  // was Robinhood-specific and is unreachable now that Robinhood isn't a
  // configured chain. Kept as a plain "approved" check rather than a dead
  // chainId comparison, which TypeScript correctly flags as having no overlap.
  const expectedStatus = "approved";
  if (
    chain.status === expectedStatus &&
    ["executionEvidence", "arithmeticBoundsEvidence", "reviewDate"].every(
      (field) =>
        typeof chain[field] === "string" &&
        (chain[field] as string).trim().length > 0,
    )
  )
    return undefined;
  return typeof chain.unavailableReason === "string" && chain.unavailableReason
    ? chain.unavailableReason
    : "New orders are unavailable on this network: oracle route approval is incomplete.";
}

export const TOKEN_ORACLES: Partial<Record<ChainId, Record<string, Oracles>>> =
  {};
const TOKEN_ORACLE_APPROVALS: Partial<
  Record<ChainId, Record<string, OracleApprovals>>
> = {};
for (const token of data.tokens) {
  if (!isConfiguredChainId(token.chainId)) continue;
  const chainId = token.chainId;
  const parsed = parseOracleApprovals(token);
  (TOKEN_ORACLES[chainId] ??= {})[token.address.toLowerCase()] = parsed.oracles;
  (TOKEN_ORACLE_APPROVALS[chainId] ??= {})[token.address.toLowerCase()] =
    parsed.oracleApprovals;
}

export function findTokenOracleApprovals(
  chainId: number,
  address: Address | string,
): OracleApprovals {
  return (
    TOKEN_ORACLE_APPROVALS[chainId as ChainId]?.[address.toLowerCase()] ?? {}
  );
}

function requireCatalogToken(chainId: ChainId, address: string): CatalogToken {
  const token = TOKEN_CATALOG.find(
    (item) =>
      item.chainId === chainId &&
      item.address.toLowerCase() === address.toLowerCase(),
  );
  if (!token) throw new Error(`Missing catalog buy token on chain ${chainId}`);
  return token;
}

export const USD_TOKENS = {
  8453: requireCatalogToken(8453, data.usdTokens["8453"]),
} satisfies Record<ChainId, CatalogToken>;

export function findTokenOracles(
  chainId: number,
  address: Address | string,
): Oracles {
  return TOKEN_ORACLES[chainId as ChainId]?.[address.toLowerCase()] ?? {};
}
