import { base } from "viem/chains";

export const COW_PROTOCOL_LINK = "https://cow.fi/";

import { CHAIN_ASSETS } from "./chainAssets";
import { type ChainId } from "./publicClients";

export interface BaseChainInfo {
  readonly docs: string;
  readonly bridge?: string;
  readonly explorer: string;
  readonly infoLink: string;
  readonly name: string;
  readonly addressPrefix: string;
  readonly label: string;
  readonly urlAlias: string;
  readonly helpCenterUrl?: string;
  readonly explorerTitle: string;
  readonly color: string;
  readonly icon: string;
}

export type ChainInfoMap = Record<ChainId, BaseChainInfo>;

export const CHAIN_INFO: ChainInfoMap = {
  [base.id]: {
    docs: "https://docs.cow.fi",
    explorer: "https://basescan.org",
    infoLink: COW_PROTOCOL_LINK,
    label: "Base",
    name: "base",
    addressPrefix: "base",
    explorerTitle: "Basescan",
    urlAlias: "base",
    ...CHAIN_ASSETS[base.id],
  },
};

export const CHAIN_INFO_ARRAY: BaseChainInfo[] = Object.values(CHAIN_INFO);

export function getChainInfo(chainId: ChainId): BaseChainInfo {
  return CHAIN_INFO[chainId];
}
