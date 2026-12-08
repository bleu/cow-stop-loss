import { base } from "viem/chains";

import { ChainId } from "../publicClients";

const COW_API_BASE_URL = "https://api.cow.fi/";

export const COW_API_URL_BY_CHAIN_ID = {
  [base.id]: COW_API_BASE_URL + "base",
} satisfies Record<ChainId, string>;
