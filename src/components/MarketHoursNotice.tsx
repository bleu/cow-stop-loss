import { configuredRouteMarketHours } from "#/lib/oracleRouter";
import { type ChainId } from "#/lib/publicClients";
import type { IToken } from "#/lib/types";

import { WarningNotice } from "./ui/warning-notice";

export function MarketHoursNotice({
  chainId,
  tokenSell,
  tokenBuy,
}: {
  chainId: ChainId;
  tokenSell?: IToken;
  tokenBuy?: IToken;
}) {
  // Not Robinhood-specific: Base's Coinbase Stock Tokens share the same
  // 24/5 session exception (see .scratch/stocks-maxxing-base/spec.md), so
  // this relies on configuredRouteMarketHours below rather than a
  // chain-specific early return.
  if (!tokenSell || !tokenBuy) return null;
  try {
    if (
      configuredRouteMarketHours({ chainId, tokenSell, tokenBuy }) !==
      "us_equities_24/5"
    )
      return null;
  } catch {
    return null;
  }
  return (
    <WarningNotice>
      This Stock Token feed does not update outside its 24/5 session.
    </WarningNotice>
  );
}
