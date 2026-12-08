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

import type { Address } from "viem";

import {
  ConfiguredRouter,
  configuredTokenRoute,
  readOraclePairPrice,
  readOraclePrice,
  validateOracleRound,
} from "../oracleRouter";
import { publicClientsFromIds, supportedChainIds } from "../publicClients";
import { getSupportedTokens } from "../supportedTokens";

const timestamp = BigInt(100_000);
const client = publicClientsFromIds[8453];

function routerFor(chainId: (typeof supportedChainIds)[number] = 8453) {
  const { sellTokens, buyToken } = getSupportedTokens(chainId);
  return new ConfiguredRouter({
    chainId,
    tokenSell: sellTokens[0].token,
    tokenBuy: buyToken.token,
  });
}

afterEach(() => jest.restoreAllMocks());

it("uses the same canonical route for every TEST-approved token on chain 8453", async () => {
  const { sellTokens, buyToken } = getSupportedTokens(8453);
  expect(sellTokens.length).toBeGreaterThan(0);
  for (const sell of sellTokens) {
    const args = {
      chainId: 8453 as const,
      tokenSell: sell.token,
      tokenBuy: buyToken.token,
    };
    const quote = sell.oracles.ETH && buyToken.oracles.ETH ? "ETH" : "USD";
    const route = {
      tokenSellOracle: sell.oracles[quote],
      tokenBuyOracle: buyToken.oracles[quote],
    };
    expect(configuredTokenRoute(args)).toEqual(route);
    await expect(new ConfiguredRouter(args).findRoute()).resolves.toEqual(
      route,
    );
  }
});

it("uses shared ETH before USD and uses USD when ETH is not shared", () => {
  const { sellTokens, buyToken } = getSupportedTokens(8453);
  const dual = sellTokens.find(({ oracles }) => oracles.ETH && oracles.USD)!;
  expect(
    configuredTokenRoute({
      chainId: 8453,
      tokenSell: dual.token,
      tokenBuy: buyToken.token,
    }),
  ).toEqual({
    tokenSellOracle: dual.oracles.ETH,
    tokenBuyOracle: buyToken.oracles.ETH,
  });
  const weth = sellTokens.find(({ token }) => token.symbol === "WETH")!;
  expect(
    configuredTokenRoute({
      chainId: 8453,
      tokenSell: weth.token,
      tokenBuy: buyToken.token,
    }),
  ).toEqual({
    tokenSellOracle: weth.oracles.USD,
    tokenBuyOracle: buyToken.oracles.USD,
  });
});

it("rejects an unsupported sell token", async () => {
  const router = routerFor();
  router.tokenSell = {
    address: "0x0000000000000000000000000000000000000001",
    symbol: "FAKE",
    decimals: 18,
  };
  await expect(router.findRoute()).rejects.toThrow("Unsupported sell token");
});

it.each(["symbol", "decimals", "address"] as const)(
  "rejects forged sell metadata: %s",
  async (field) => {
    const router = routerFor();
    router.tokenSell = {
      ...router.tokenSell,
      [field]:
        field === "decimals"
          ? 6
          : field === "symbol"
            ? "FAKE"
            : "0x0000000000000000000000000000000000000001",
    };
    await expect(router.findRoute()).rejects.toThrow("Unsupported sell token");
  },
);

it("rejects an arbitrary buy token", async () => {
  const router = routerFor();
  router.tokenBuy = {
    address: "0x0000000000000000000000000000000000000002",
    symbol: "FAKE",
    decimals: 6,
  };
  await expect(router.findRoute()).rejects.toThrow("Unsupported buy token");
});

it("normalizes feed decimals and pins pair reads to one block", async () => {
  const router = routerFor();
  const route = await router.findRoute();
  jest
    .spyOn(client, "getBlock")
    .mockResolvedValue({ number: BigInt(123), timestamp } as Awaited<
      ReturnType<typeof client.getBlock>
    >);
  jest
    .spyOn(client, "readContract")
    .mockImplementation(async ({ address, functionName }) => {
      const isSell =
        address?.toLowerCase() === route.tokenSellOracle.toLowerCase();
      if (functionName === "decimals") return isSell ? 8 : 18;
      return [
        BigInt(1),
        BigInt(isSell ? "250050000000" : "2000000000000000000"),
        BigInt(1),
        timestamp,
        BigInt(1),
      ];
    });
  await expect(router.calculatePrice(route)).resolves.toBe(1250.25);
  expect(client.getBlock).toHaveBeenCalledTimes(1);
  expect(client.readContract).toHaveBeenCalledTimes(4);
  for (const [request] of jest.mocked(client.readContract).mock.calls)
    expect(request.blockNumber).toBe(BigInt(123));
});

it("deduplicates identical pair feeds in the low-level reader", async () => {
  jest
    .spyOn(client, "getBlock")
    .mockResolvedValue({ number: BigInt(123), timestamp } as Awaited<
      ReturnType<typeof client.getBlock>
    >);
  jest
    .spyOn(client, "readContract")
    .mockImplementation(async ({ functionName }) =>
      functionName === "decimals"
        ? 8
        : [BigInt(1), BigInt(100), BigInt(1), timestamp, BigInt(1)],
    );
  const oracle = getSupportedTokens(8453).buyToken.oracles.USD as Address;
  await expect(
    readOraclePairPrice({
      client,
      route: { tokenSellOracle: oracle, tokenBuyOracle: oracle },
    }),
  ).resolves.toBe(1);
  expect(client.readContract).toHaveBeenCalledTimes(2);
});

it.each([-1, 0.5, 256, NaN])(
  "rejects invalid feed decimals %s",
  async (decimals) => {
    const validRound = [
      BigInt(1),
      BigInt("1000000000000000"),
      BigInt(1),
      timestamp,
      BigInt(1),
    ] as const;
    jest
      .spyOn(client, "readContract")
      .mockImplementation(async ({ functionName }) =>
        functionName === "decimals" ? decimals : validRound,
      );
    await expect(
      readOraclePrice({
        client,
        oracle: getSupportedTokens(8453).sellTokens[0].oracles.USD!,
        blockNumber: BigInt(123),
        timestamp,
        maxAge: 86400,
      }),
    ).rejects.toThrow("Required price feed decimals are invalid");
  },
);

describe("Sepolia static feed validation", () => {
  const timestamp = BigInt(1795541964);
  const round = [
    BigInt(0),
    BigInt("1000000000000000"),
    BigInt(0),
    BigInt(1721741040),
    BigInt(0),
  ] as const;

  it.each([
    { round },
    { round: [BigInt(2), round[1], round[2], round[3], BigInt(1)] as const },
  ])(
    "accepts old Sepolia feeds without complete round metadata: %#",
    ({ round }) => {
      expect(() =>
        validateOracleRound({ round, timestamp, maxAge: 1, chainId: 11155111 }),
      ).not.toThrow();
    },
  );

  it.each([1, 100, 42161, undefined])(
    "keeps round and age checks on chain %s",
    (chainId) => {
      expect(() =>
        validateOracleRound({ round, timestamp, maxAge: 86400, chainId }),
      ).toThrow("Required price feed is invalid");
      expect(() =>
        validateOracleRound({
          round: [BigInt(1), round[1], round[2], round[3], BigInt(1)],
          timestamp,
          maxAge: 86400,
          chainId,
        }),
      ).toThrow("Oracle price data is stale");
    },
  );

  it.each([
    [BigInt(0), round[3]],
    [BigInt(-1), round[3]],
    [round[1], BigInt(0)],
    [round[1], timestamp + BigInt(1)],
  ])(
    "rejects invalid Sepolia answers or timestamps: %#",
    (answer, updatedAt) => {
      expect(() =>
        validateOracleRound({
          round: [round[0], answer, round[2], updatedAt, round[4]],
          timestamp,
          maxAge: 86400,
          chainId: 11155111,
        }),
      ).toThrow("Required price feed is invalid");
    },
  );
});

it("retains round and freshness checks for pair prices", async () => {
  const router = routerFor();
  const route = await router.findRoute();
  jest
    .spyOn(client, "getBlock")
    .mockResolvedValue({ number: BigInt(123), timestamp } as Awaited<
      ReturnType<typeof client.getBlock>
    >);
  const read = jest
    .spyOn(client, "readContract")
    .mockResolvedValue([
      BigInt(1),
      BigInt(100),
      BigInt(1),
      timestamp - BigInt(3601),
      BigInt(1),
    ]);
  await expect(router.calculatePrice(route, 3600)).rejects.toThrow(
    "Oracle price data is stale",
  );
  read.mockResolvedValue([
    BigInt(2),
    BigInt(100),
    BigInt(1),
    timestamp,
    BigInt(1),
  ]);
  await expect(router.calculatePrice(route)).rejects.toThrow(
    "Required price feed is invalid",
  );
});
