import {
  type Chain,
  createPublicClient,
  http,
  type PublicClient,
} from "viem";
import { base } from "viem/chains";

// Stocks Maxxing demo: restricted to Base only. See
// .scratch/stocks-maxxing-base/spec.md for why this is a "hide, don't delete"
// restriction — the underlying catalog data for other chains (including the
// 33 Robinhood Stock Tokens) stays in scripts/catalog-*.json untouched;
// src/lib/tokenCatalog.ts filters it out rather than relying on this file's
// types to cover it.
export const walletChains = [base] as const;

export type WalletChainId = (typeof walletChains)[number]["id"];
export type ChainId = WalletChainId;
export type ChainType = Chain & { id: ChainId };
export type ChainName = keyof typeof publicClientsFromNames;

export const supportedChains = walletChains;
export const supportedChainIds = supportedChains.map((chain) => chain.id);

export function isSupportedChainId(
  chainId: number | undefined,
): chainId is ChainId {
  return supportedChainIds.some((id) => id === chainId);
}

export function assertOrderChainEnabled(chainId: number) {
  if (!isSupportedChainId(chainId))
    throw new Error("Stop-loss orders are unavailable on this network.");
}

export function isConfiguredChainId(chainId: number): chainId is ChainId {
  return walletChains.some(({ id }) => id === chainId);
}

export const chainNames: Record<ChainId, string> = {
  8453: "Base",
};

const DRPC_NETWORKS = {
  [base.id]: "base",
} as const satisfies Record<ChainId, string>;

const drpcKey = process.env.NEXT_PUBLIC_DRPC_KEY;

function rpcUrl(chainId: ChainId, defaultUrl: string): string {
  return drpcKey
    ? `https://lb.drpc.live/${DRPC_NETWORKS[chainId]}/${encodeURIComponent(drpcKey)}`
    : defaultUrl;
}

export const RPC_PROVIDERS = {
  [base.id]: rpcUrl(base.id, base.rpcUrls.default.http[0]),
} as const satisfies Record<ChainId, string>;

export function createRpcTransport(chain: ChainType) {
  return http(RPC_PROVIDERS[chain.id], { retryCount: 1, timeout: 10000 });
}

export function createWalletRpcTransports() {
  return {
    [base.id]: createRpcTransport(base),
  } satisfies Record<WalletChainId, ReturnType<typeof createRpcTransport>>;
}

export function createClientForChain(chain: ChainType): PublicClient {
  const clientChain: Chain = chain;
  return createPublicClient({
    chain: clientChain,
    transport: createRpcTransport(chain),
    cacheTime: 0,
  });
}

export const publicClientsFromNames = {
  base: createClientForChain(base),
};

export const publicClientsFromIds = {
  [base.id]: publicClientsFromNames.base,
} as const satisfies Record<ChainId, ReturnType<typeof createClientForChain>>;
