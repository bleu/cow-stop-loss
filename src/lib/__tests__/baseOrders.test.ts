import { configuredTokenRoute } from "../oracleRouter";
import { getSupportedTokens } from "../supportedTokens";

const aaplc = {
  address: "0xb200000000000000000000c2e324d24d7eecd1fb",
  symbol: "AAPLc",
  decimals: 8,
} as const;
const usdc = {
  address: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
  symbol: "USDC",
  decimals: 6,
} as const;

it("offers only the reviewed Coinbase tokenized stocks as sell tokens in a normal build", () => {
  const { sellTokens, buyToken, unavailableReason } = getSupportedTokens(8453);
  expect(unavailableReason).toBeUndefined();
  expect(buyToken.token).toMatchObject(usdc);
  expect(sellTokens.map(({ token }) => token.symbol).sort()).toEqual(
    [
      "AAPLc",
      "AMZNc",
      "CRCLc",
      "INTCc",
      "METAc",
      "MSFTc",
      "MSTRc",
      "NVDAc",
      "SNDKc",
      "SPCXc",
      "TSLAc",
    ].sort(),
  );
  expect(
    configuredTokenRoute({
      chainId: 8453,
      tokenSell: aaplc,
      tokenBuy: usdc,
    }),
  ).toMatchObject({
    tokenSellOracle: "0x787f13dea48db0897cbcdd985de77809d837f988",
    tokenBuyOracle: "0x7e860098f58bbfc8648a4311b374b1d669a2bc6b",
  });
});
