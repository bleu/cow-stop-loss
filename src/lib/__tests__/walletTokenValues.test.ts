import { supportedChainIds } from "#/lib/publicClients";
import { getSupportedTokens } from "#/lib/supportedTokens";
import { fetchWalletTokenValues } from "#/lib/walletTokenValues";
import {
  TOKEN_BLOCK_TIME,
  TOKEN_WALLET,
  walletTokenRpc,
} from "#/test/walletTokenRpc";

// The former "static zero-round feeds" test exercised Sepolia-only tolerance
// for a zero roundId/answeredInRound (see oracleRouter.ts's now-dead
// `staticFeed = chainId === sepolia.id` branch). Base gets no such exception,
// so a zero round is correctly treated as invalid here - that behavior is
// covered by "keeps the balance but omits a %s USD estimate" below
// ("missing round" case), and this test had no equivalent left to assert.

function expectPinnedReads(rpc: ReturnType<typeof walletTokenRpc>) {
  const [blockRead, ...batches] = rpc.calls;
  expect(blockRead?.method).toBe("eth_getBlockByNumber");
  expect(batches.length).toBeGreaterThan(0);
  for (const batch of batches) {
    expect(batch.method).toBe("eth_call");
    expect(batch.params[1]).toBe("0x1312d00");
  }
}

it("loads exact token balances and USD values at a pinned block", async () => {
  const rpc = walletTokenRpc();
  const { sellTokens } = getSupportedTokens(8453);
  const aaplc = sellTokens.find(({ token }) => token.symbol === "AAPLc")!;
  const tslac = sellTokens.find(({ token }) => token.symbol === "TSLAc")!;
  rpc.setBalance(aaplc.token.address, BigInt("245000001"));
  rpc.setBalance(tslac.token.address, BigInt("3500000"));
  rpc.setFeed(aaplc.oracles.USD!, BigInt("268000000000"));
  rpc.setFeed(tslac.oracles.USD!, BigInt("97240000000000000000000"), 18);

  const snapshot = await fetchWalletTokenValues({
    chainId: 8453,
    account: TOKEN_WALLET,
    client: rpc.client,
  });

  expect(
    snapshot.tokens.find(({ token }) => token.symbol === "AAPLc"),
  ).toMatchObject({ balance: BigInt("245000001"), usdPrice: 2680 });
  expect(
    snapshot.tokens.find(({ token }) => token.symbol === "AAPLc")?.usdValue,
  ).toBeCloseTo(6566);
  expect(
    snapshot.tokens.find(({ token }) => token.symbol === "TSLAc"),
  ).toMatchObject({ balance: BigInt("3500000"), usdPrice: 97240 });
  expect(
    snapshot.tokens.find(({ token }) => token.symbol === "TSLAc")?.usdValue,
  ).toBeCloseTo(3403.4);
  expectPinnedReads(rpc);
});

it.each(supportedChainIds)(
  "batches the chain %s catalog without repeated contract reads",
  async (chainId) => {
    const rpc = walletTokenRpc();
    const { sellTokens, buyToken } = getSupportedTokens(chainId);
    for (const { token, oracles } of [...sellTokens, buyToken]) {
      rpc.setBalance(token.address, BigInt(0));
      if (oracles.USD) rpc.setFeed(oracles.USD, BigInt(100000000));
    }
    const snapshot = await fetchWalletTokenValues({
      chainId,
      account: TOKEN_WALLET,
      client: rpc.client,
    });
    expect(snapshot.tokens).toHaveLength(sellTokens.length + 1);
    expect(snapshot.tokens.every(({ balance }) => balance === BigInt(0))).toBe(
      true,
    );
    const reads = rpc.contractCalls.map(
      ({ address, functionName }) => `${address.toLowerCase()}:${functionName}`,
    );
    expect(new Set(reads).size).toBe(reads.length);
    expectPinnedReads(rpc);
  },
);

it("keeps zero, missing balances, and missing prices distinct", async () => {
  const rpc = walletTokenRpc();
  const { sellTokens } = getSupportedTokens(8453);
  const aaplc = sellTokens.find(({ token }) => token.symbol === "AAPLc")!;
  const msftc = sellTokens.find(({ token }) => token.symbol === "MSFTc")!;
  const tslac = sellTokens.find(({ token }) => token.symbol === "TSLAc")!;
  rpc.setBalance(aaplc.token.address, BigInt(0));
  rpc.setFeed(aaplc.oracles.USD!, BigInt("268000000000"));
  rpc.setFeed(msftc.oracles.USD!, BigInt("1420000000"));
  rpc.setBalance(tslac.token.address, BigInt("3500000"));
  const snapshot = await fetchWalletTokenValues({
    chainId: 8453,
    account: TOKEN_WALLET,
    client: rpc.client,
  });
  expect(
    snapshot.tokens.find(({ token }) => token.symbol === "AAPLc"),
  ).toMatchObject({ balance: BigInt(0), usdValue: 0 });
  expect(
    snapshot.tokens.find(({ token }) => token.symbol === "MSFTc"),
  ).toMatchObject({ balance: undefined, usdPrice: 14.2, usdValue: undefined });
  expect(
    snapshot.tokens.find(({ token }) => token.symbol === "TSLAc"),
  ).toMatchObject({
    balance: BigInt("3500000"),
    usdPrice: undefined,
    usdValue: undefined,
  });
});

it("omits balance calls without a wallet and still reads approved USD prices", async () => {
  const rpc = walletTokenRpc();
  const aaplc = getSupportedTokens(8453).sellTokens.find(
    ({ token }) => token.symbol === "AAPLc",
  )!;
  rpc.setFeed(aaplc.oracles.USD!, BigInt("268000000000"));
  const snapshot = await fetchWalletTokenValues({
    chainId: 8453,
    client: rpc.client,
  });
  expect(
    snapshot.tokens.find(({ token }) => token.symbol === "AAPLc"),
  ).toMatchObject({ balance: undefined, usdPrice: 2680, usdValue: undefined });
  expect(
    rpc.contractCalls.some(({ functionName }) => functionName === "balanceOf"),
  ).toBe(false);
});

it.each([
  ["stale", BigInt(100), TOKEN_BLOCK_TIME - BigInt(86401), BigInt(1), BigInt(1)],
  ["future", BigInt(100), TOKEN_BLOCK_TIME + BigInt(1), BigInt(1), BigInt(1)],
  ["missing timestamp", BigInt(100), BigInt(0), BigInt(1), BigInt(1)],
  ["zero answer", BigInt(0), TOKEN_BLOCK_TIME, BigInt(1), BigInt(1)],
  ["negative answer", BigInt(-1), TOKEN_BLOCK_TIME, BigInt(1), BigInt(1)],
  ["missing round", BigInt(100), TOKEN_BLOCK_TIME, BigInt(0), BigInt(1)],
  ["incomplete round", BigInt(100), TOKEN_BLOCK_TIME, BigInt(2), BigInt(1)],
] as const)(
  "keeps the balance but omits a %s USD estimate",
  async (_label, answer, updatedAt, roundId, answeredInRound) => {
    const rpc = walletTokenRpc();
    const aaplc = getSupportedTokens(8453).sellTokens.find(
      ({ token }) => token.symbol === "AAPLc",
    )!;
    rpc.setBalance(aaplc.token.address, BigInt("100000000"));
    rpc.setFeed(
      aaplc.oracles.USD!,
      answer,
      8,
      updatedAt,
      roundId,
      answeredInRound,
    );
    const snapshot = await fetchWalletTokenValues({
      chainId: 8453,
      account: TOKEN_WALLET,
      client: rpc.client,
    });
    expect(
      snapshot.tokens.find(({ token }) => token.symbol === "AAPLc"),
    ).toMatchObject({
      balance: BigInt("100000000"),
      usdPrice: undefined,
      usdValue: undefined,
    });
  },
);
