import type { Address } from "viem";

import type { Oracles } from "./oracleRouter";
import type { ChainId } from "./publicClients";
import {
  catalogUnavailableReason,
  findTokenOracleApprovals,
  findTokenOracles,
  type OracleApprovals,
  TOKEN_CATALOG,
  USD_TOKENS,
} from "./tokenCatalog";
import type { IToken } from "./types";

export interface TokenWithPriceFeed {
  token: IToken;
  oracles: Oracles;
  oracleApprovals?: OracleApprovals;
  priceFeed?: Address;
}

export interface SupportedTokens {
  sellTokens: TokenWithPriceFeed[];
  buyToken: TokenWithPriceFeed;
  unavailableReason?: string;
}

function configuredToken(
  token: IToken,
  oracles: Oracles,
  oracleApprovals: OracleApprovals,
): TokenWithPriceFeed {
  return { token, oracles, oracleApprovals, priceFeed: oracles.USD };
}

// Sepolia's fixed-test-feed sandbox and the historical Ethereum/Gnosis
// entries below are unreachable now that networks are restricted to Base
// only (see .scratch/stocks-maxxing-base/spec.md) — ChainId is just 8453, so
// these were deleted rather than kept as dead code with impossible keys.
const historicalTokens: Partial<Record<ChainId, IToken[]>> = {};

export function findKnownToken(
  chainId: ChainId,
  address: Address | string,
): IToken | undefined {
  return [
    ...TOKEN_CATALOG.filter((token) => token.chainId === chainId),
    ...(historicalTokens[chainId] ?? []),
  ].find((token) => token.address.toLowerCase() === address.toLowerCase());
}

export function getSupportedTokens(chainId: ChainId): SupportedTokens {
  const buyToken = USD_TOKENS[chainId];
  if (!buyToken) throw new Error("Unsupported chain");
  const buyOracles = findTokenOracles(chainId, buyToken.address);
  const configuredBuy = configuredToken(
    buyToken,
    buyOracles,
    findTokenOracleApprovals(chainId, buyToken.address),
  );
  const unavailableReason =
    catalogUnavailableReason(chainId) ??
    (!buyOracles.USD && !buyOracles.ETH
      ? "New orders are unavailable: the fixed buy token has no approved price feed."
      : undefined);
  if (unavailableReason)
    return { sellTokens: [], buyToken: configuredBuy, unavailableReason };
  const sellTokens = TOKEN_CATALOG.filter((token) => {
    if (
      token.chainId !== chainId ||
      token.address.toLowerCase() === buyToken.address.toLowerCase() ||
      token.assetClass !== "volatile"
    )
      return false;
    // This Stocks Maxxing demo only offers Coinbase tokenized stocks as sell
    // tokens, not Base's broader crypto catalog - marketHours is only ever
    // set on the stock-session (us_equities_24/5) oracle approvals.
    const isStockToken = Object.values(
      findTokenOracleApprovals(chainId, token.address),
    ).some((approval) => approval?.marketHours);
    if (!isStockToken) return false;
    const oracles = findTokenOracles(chainId, token.address);
    return Boolean(
      (oracles.ETH && buyOracles.ETH) || (oracles.USD && buyOracles.USD),
    );
  }).map((token) =>
    configuredToken(
      token,
      findTokenOracles(chainId, token.address),
      findTokenOracleApprovals(chainId, token.address),
    ),
  );
  sellTokens.sort(
    (a, b) =>
      Number(b.token.symbol === "WETH") - Number(a.token.symbol === "WETH"),
  );
  return {
    sellTokens,
    buyToken: configuredBuy,
    ...(sellTokens.length === 0
      ? {
          unavailableReason:
            "New orders are unavailable: no sell token has an approved oracle route.",
        }
      : {}),
  };
}
