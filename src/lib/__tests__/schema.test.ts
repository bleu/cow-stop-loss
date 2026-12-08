// Opt in to simulated TEST approvals; production policy remains unchanged.
jest.mock("#/lib/supportedTokens", () => {
  const actual = jest.requireActual("#/lib/supportedTokens");
  const { TEST_SUPPORTED_TOKENS } = jest.requireActual("#/test/approvedRoutes");
  return {
    ...actual,
    getSupportedTokens: (chainId: import("#/lib/publicClients").ChainId) =>
      TEST_SUPPORTED_TOKENS[chainId] ?? actual.getSupportedTokens(chainId),
  };
});

import { type ChainId } from "../publicClients";
import { generateSwapSchema, VALID_TO_OPTIONS } from "../schema";
import { getSupportedTokens } from "../supportedTokens";

const ethereumSwap = {
  tokenSell: {
    address: "0x4200000000000000000000000000000000000006",
    symbol: "WETH",
    decimals: 18,
  },
  tokenBuy: {
    address: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
    symbol: "USDC",
    decimals: 6,
  },
  amountSell: "1",
  amountBuy: "1898.1",
  strikePrice: "1900",
  slippagePercent: "0.1",
  isSellOrder: true,
  validTo: VALID_TO_OPTIONS.DAY,
};

describe("Supported stop loss order input", () => {
  it("accepts a direct price with a derived percent that has more than two decimals", () => {
    const result = generateSwapSchema(8453).safeParse({
      ...ethereumSwap,
      strikePrice: "95",
      limitPriceSource: "price",
      limitPrice: "94",
      slippagePercent: "1.052631578947368421",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.limitPriceSource).toBe("price");
      expect(result.data.limitPrice).toBe("94");
    }
  });

  it("does not validate a stale display percent in price authority", () => {
    expect(
      generateSwapSchema(8453).safeParse({
        ...ethereumSwap,
        limitPriceSource: "price",
        limitPrice: "1898.1",
        slippagePercent: "invalid",
      }).success,
    ).toBe(true);
  });

  it.each([
    undefined,
    "",
    "0",
    "-1",
    "1900.0000000000000000000001",
    "1.00000000000000000000001",
    "NaN",
    "1e3",
  ])(
    "maps invalid price %j to the limit field without clamping it",
    (limitPrice) => {
      const result = generateSwapSchema(8453).safeParse({
        ...ethereumSwap,
        limitPriceSource: "price",
        limitPrice,
      });
      expect(result.success).toBe(false);
      if (!result.success)
        expect(result.error.issues[0].path).toEqual(["limitPrice"]);
    },
  );

  it.each([undefined, "slippage"])(
    "maps invalid slippage to its field for source %j",
    (limitPriceSource) => {
      const result = generateSwapSchema(8453).safeParse({
        ...ethereumSwap,
        limitPriceSource,
        slippagePercent: "0.001",
        limitPrice: "1898.1",
      });
      expect(result.success).toBe(false);
      if (!result.success)
        expect(result.error.issues[0].path).toEqual(["slippagePercent"]);
    },
  );

  it("maps an invalid trigger to the trigger field in price authority", () => {
    const result = generateSwapSchema(8453).safeParse({
      ...ethereumSwap,
      limitPriceSource: "price",
      limitPrice: "94",
      strikePrice: "0",
    });
    expect(result.success).toBe(false);
    if (!result.success)
      expect(result.error.issues[0].path).toEqual(["strikePrice"]);
  });

  it("maps unknown authority to its field", () => {
    const result = generateSwapSchema(8453).safeParse({
      ...ethereumSwap,
      limitPriceSource: "unknown",
    });
    expect(result.success).toBe(false);
    if (!result.success)
      expect(result.error.issues[0].path).toEqual(["limitPriceSource"]);
  });
  it("rejects exact-buy configuration even when its amounts are valid", () => {
    expect(
      generateSwapSchema(8453).safeParse({ ...ethereumSwap, isSellOrder: false })
        .success,
    ).toBe(false);
  });

  it.each(["0", "0.1", "0.5", "1", "0.25", "99.99"])(
    "accepts %s%% slippage in the order configuration",
    (slippagePercent) => {
      expect(
        generateSwapSchema(8453).safeParse({ ...ethereumSwap, slippagePercent })
          .success,
      ).toBe(true);
    },
  );

  it.each(["-1", "100", "0.001", "", ".", "1e-1", "NaN", "Infinity"])(
    "rejects %j slippage at the configuration interface",
    (slippagePercent) => {
      expect(
        generateSwapSchema(8453).safeParse({ ...ethereumSwap, slippagePercent })
          .success,
      ).toBe(false);
    },
  );

  it.each(["0", "-1", "", "NaN"])(
    "rejects exact sell amount %j",
    (amountSell) => {
      expect(
        generateSwapSchema(8453).safeParse({ ...ethereumSwap, amountSell })
          .success,
      ).toBe(false);
    },
  );

  it("rejects an exact buy configuration whose sell amount rounds to zero", () => {
    expect(
      generateSwapSchema(8453).safeParse({
        ...ethereumSwap,
        tokenSell: getSupportedTokens(8453).sellTokens[1].token,
        isSellOrder: false,
        amountBuy: "0.000001",
        strikePrice: "2000",
      }).success,
    ).toBe(false);
  });

  it("accepts slippage configuration without an independently editable limit", () => {
    const result = generateSwapSchema(8453).safeParse(ethereumSwap);

    expect(result.success).toBe(true);
  });

  it("rejects an exact sell amount that cannot be represented by its token", () => {
    const result = generateSwapSchema(8453).safeParse({
      ...ethereumSwap,
      amountSell: "0.0000000000000000001",
    });

    expect(result.success).toBe(false);
  });

  it("accepts each TEST-approved pair on chain 8453", () => {
    const { sellTokens, buyToken } = getSupportedTokens(8453);
    expect(sellTokens.length).toBeGreaterThan(0);
    for (const { token } of sellTokens) {
      expect(
        generateSwapSchema(8453).safeParse({
          ...ethereumSwap,
          tokenSell: token,
          tokenBuy: buyToken.token,
        }).success,
      ).toBe(true);
    }
  });

  it("accepts token addresses regardless of letter case", () => {
    expect(
      generateSwapSchema(8453).safeParse({
        ...ethereumSwap,
        tokenSell: {
          ...ethereumSwap.tokenSell,
          address: ethereumSwap.tokenSell.address.toLowerCase(),
        },
        tokenBuy: {
          ...ethereumSwap.tokenBuy,
          address: ethereumSwap.tokenBuy.address.toLowerCase(),
        },
      }).success,
    ).toBe(true);
  });

  it("rejects an unsupported sell address even when its symbol is WETH", () => {
    const result = generateSwapSchema(8453).safeParse({
      ...ethereumSwap,
      tokenSell: {
        ...ethereumSwap.tokenSell,
        address: "0x1111111111111111111111111111111111111111",
      },
    });

    expect(result.success).toBe(false);
  });

  it("rejects a buy token other than the chain's fixed USD token", () => {
    const result = generateSwapSchema(8453).safeParse({
      ...ethereumSwap,
      tokenBuy: {
        address: "0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599",
        symbol: "WBTC",
        decimals: 8,
      },
    });

    expect(result.success).toBe(false);
  });


  it("rejects a reversed pair", () => {
    expect(
      generateSwapSchema(8453).safeParse({
        ...ethereumSwap,
        tokenSell: ethereumSwap.tokenBuy,
        tokenBuy: ethereumSwap.tokenSell,
      }).success,
    ).toBe(false);
  });

  it("rejects a USDC variant other than Base's designated buy token", () => {
    expect(
      generateSwapSchema(8453).safeParse({
        ...ethereumSwap,
        tokenSell: getSupportedTokens(8453).sellTokens[0].token,
        tokenBuy: {
          address: "0x2222222222222222222222222222222222222222",
          symbol: "USDC",
          decimals: 6,
        },
      }).success,
    ).toBe(false);
  });

  it("rejects token metadata that would encode the wrong sell amount", () => {
    const result = generateSwapSchema(8453).safeParse({
      ...ethereumSwap,
      tokenSell: { ...ethereumSwap.tokenSell, decimals: 6 },
    });

    expect(result.success).toBe(false);
  });
});
