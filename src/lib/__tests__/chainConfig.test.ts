import { COW_API_URL_BY_CHAIN_ID } from "../cowApi/api";
import { getExplorerBaseUrl } from "../cowExplorer";
import { ChainId, supportedChainIds } from "../publicClients";

const expectedPaths = [
  [8453, "base", "/base"],
] as const satisfies ReadonlyArray<readonly [ChainId, string, string]>;

describe("chain endpoint configuration", () => {
  it("covers only the approved networks", () => {
    expect([...supportedChainIds].sort()).toEqual(
      expectedPaths.map(([id]) => id).sort(),
    );
  });

  it.each(expectedPaths)(
    "uses the CoW API and explorer paths for chain %s",
    (chainId, apiPath, explorerPath) => {
      expect(COW_API_URL_BY_CHAIN_ID[chainId]).toBe(
        `https://api.cow.fi/${apiPath}`,
      );
      const explorerBase =
        process.env.NEXT_PUBLIC_COW_EXPLORER_URL_PROD ||
        "https://explorer.cow.fi";
      expect(getExplorerBaseUrl(chainId)).toBe(
        `${explorerBase}${explorerPath}`,
      );
    },
  );
});
