import { configuredTokenRoute } from "../oracleRouter";
import { getSupportedTokens } from "../supportedTokens";

const weth = {
  address: "0x4200000000000000000000000000000000000006",
  symbol: "WETH",
  decimals: 18,
} as const;
const usdc = {
  address: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
  symbol: "USDC",
  decimals: 6,
} as const;

it("offers the reviewed Base sell set, including Coinbase tokenized stocks, in a normal build", () => {
  const { sellTokens, buyToken, unavailableReason } = getSupportedTokens(8453);
  expect(unavailableReason).toBeUndefined();
  expect(buyToken.token).toMatchObject(usdc);
  expect(sellTokens.map(({ token }) => token.symbol).sort()).toEqual(
    [
      "AAPLc",
      "AAVE",
      "AERO",
      "AMP",
      "AMZNc",
      "AVNT",
      "AXL",
      "axlOP",
      "axlWBTC",
      "cbADA",
      "cbBTC",
      "cbDOGE",
      "cbLTC",
      "cbXRP",
      "cbZEC",
      "COMP",
      "CRCLc",
      "DEGEN",
      "HOME",
      "INTCc",
      "LINK",
      "METAc",
      "MLN",
      "Mog",
      "MORPHO",
      "MSFTc",
      "MSTRc",
      "NVDAc",
      "PEPE",
      "RSR",
      "SNDKc",
      "SNX",
      "SOL",
      "SPCXc",
      "tBTC",
      "TSLAc",
      "VIRTUAL",
      "VVV",
      "WELL",
      "WETH",
      "YFI",
      "ZRO",
    ].sort(),
  );
  expect(
    configuredTokenRoute({
      chainId: 8453,
      tokenSell: weth,
      tokenBuy: usdc,
    }),
  ).toMatchObject({
    tokenSellOracle: "0x50015f8b17fb2c290dde41fdc246ed0dcee93a8b",
    tokenBuyOracle: "0x7e860098f58bbfc8648a4311b374b1d669a2bc6b",
  });
});
