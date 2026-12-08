import type { Address } from "viem";

import { ChainId, supportedChainIds } from "../publicClients";
import { generateSwapSchema, swapSchema, VALID_TO_OPTIONS } from "../schema";
import { findKnownToken, getSupportedTokens } from "../supportedTokens";
import * as catalog from "../tokenCatalog";

function validOrder(chainId: ChainId) {
  const { sellTokens, buyToken } = getSupportedTokens(chainId);
  return {
    tokenSell:
      sellTokens[0]?.token ??
      catalog.TOKEN_CATALOG.find(
        (token) =>
          token.chainId === chainId &&
          token.address.toLowerCase() !== buyToken.token.address.toLowerCase(),
      )!,
    tokenBuy: buyToken.token,
    amountSell: "2",
    amountBuy: "4",
    strikePrice: "3",
    slippagePercent: "1",
    isSellOrder: true,
    validTo: VALID_TO_OPTIONS.DAY,
  };
}

afterEach(() => jest.restoreAllMocks());

describe("fixed USD buy token policy", () => {
  it.each(supportedChainIds.filter((chainId) => chainId !== 11155111))(
    "rejects creation with a fixture unavailable reason on chain %s",
    (chainId) => {
      const unavailableReason =
        "TEST-only: network execution review is incomplete.";
      jest
        .spyOn(catalog, "catalogUnavailableReason")
        .mockReturnValue(unavailableReason);
      const configured = getSupportedTokens(chainId);
      expect(configured.sellTokens).toEqual([]);
      expect(configured.unavailableReason).toBe(unavailableReason);
      expect(swapSchema.safeParse(validOrder(chainId)).success).toBe(true);
      const result = generateSwapSchema(chainId).safeParse(validOrder(chainId));
      expect(result.success).toBe(false);
      if (!result.success)
        expect(result.error.issues.map(({ message }) => message)).toContain(
          unavailableReason,
        );
    },
  );

  it.each(supportedChainIds)(
    "accepts the designated buy token on chain %s",
    (chainId) => {
      expect(
        generateSwapSchema(chainId).safeParse(validOrder(chainId)).success,
      ).toBe(true);
    },
  );

  it("keeps exact-sell amounts and rejects exact-buy mode", () => {
    const parsed = generateSwapSchema(8453).parse(validOrder(8453));
    expect(parsed.isSellOrder).toBe(true);
    expect(parsed.amountSell).toBe("2");
    expect(
      generateSwapSchema(8453).safeParse({
        ...validOrder(8453),
        isSellOrder: false,
      }).success,
    ).toBe(false);
  });

  it("rejects another buy token even when the base schema accepts it", () => {
    const order = {
      ...validOrder(8453),
      tokenBuy: {
        address: "0x0000000000000000000000000000000000000002" as Address,
        decimals: 18,
        symbol: "OTHER",
      },
    };
    expect(swapSchema.safeParse(order).success).toBe(true);
    const result = generateSwapSchema(8453).safeParse(order);
    expect(result.success).toBe(false);
    if (!result.success)
      expect(result.error.issues[0].path).toEqual(["tokenBuy"]);
  });

  it("accepts a lowercase token address", () => {
    const order = validOrder(8453);
    order.tokenBuy = {
      ...order.tokenBuy,
      address: order.tokenBuy.address.toLowerCase() as Address,
    };
    expect(generateSwapSchema(8453).safeParse(order).success).toBe(true);
  });

  it("rejects a malformed buy address without throwing", () => {
    expect(
      generateSwapSchema(8453).safeParse({
        ...validOrder(8453),
        tokenBuy: { ...validOrder(8453).tokenBuy, address: 42 },
      }).success,
    ).toBe(false);
  });

  it.each(["decimals", "symbol"] as const)(
    "rejects modified buy token %s",
    (field) => {
      const order = validOrder(8453);
      expect(
        generateSwapSchema(8453).safeParse({
          ...order,
          tokenBuy: {
            ...order.tokenBuy,
            [field]: field === "decimals" ? 6 : "FORGED",
          },
        }).success,
      ).toBe(false);
    },
  );

  it("rejects selling the designated buy token regardless of address case", () => {
    const order = validOrder(8453);
    expect(
      generateSwapSchema(8453).safeParse({
        ...order,
        tokenSell: {
          ...order.tokenBuy,
          address: order.tokenBuy.address.toLowerCase(),
        },
      }).success,
    ).toBe(false);
  });

  it("rejects the exact WBTC token on Base, which has no approved oracle route", () => {
    const token = findKnownToken(
      8453,
      "0x0555e30da8f98308edb960aa94c0db47230d2b9c",
    );
    expect(token).toMatchObject({ symbol: "WBTC", decimals: 8 });
    expect(
      generateSwapSchema(8453).safeParse({
        ...validOrder(8453),
        tokenSell: token,
      }).success,
    ).toBe(false);
  });
});
