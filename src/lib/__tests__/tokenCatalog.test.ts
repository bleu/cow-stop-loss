import { existsSync, readFileSync } from "fs";
import path from "path";
import { isAddress, zeroAddress } from "viem";

import { networkFor, networkIdFor } from "../../utils";
import { CHAIN_INFO } from "../chainInfo";
import { COW_API_URL_BY_CHAIN_ID } from "../cowApi/api";
import { getExplorerOrderLink } from "../cowExplorer";
import { ConfiguredRouter } from "../oracleRouter";
import {
  publicClientsFromIds,
  RPC_PROVIDERS,
  walletChains,
} from "../publicClients";
import { getSupportedTokens } from "../supportedTokens";
import { findTokenOracles, TOKEN_CATALOG, USD_TOKENS } from "../tokenCatalog";

type Identity = {
  chainId: number;
  address: string;
  localLogo: string;
  logoSource: string;
  logoSha256: string;
};
type MetadataFields = { symbol: string; name: string; decimals: number };
type MetadataOverride = Pick<Identity, "chainId" | "address"> & {
  metadata: Partial<MetadataFields>;
  expected?: Partial<MetadataFields>;
  reason: string;
};
type Feed = { path: string; proxyAddress: string };
type Approval = Feed & {
  chainId: number;
  tokenAddress: string;
  quote: string;
  assetRelationship: string;
  sourceCategorySuitability?: unknown;
  boundedPriceSuitability?: unknown;
};

function read<T>(filename: string): T {
  return JSON.parse(
    readFileSync(path.join(process.cwd(), "scripts", filename), "utf8"),
  ) as T;
}

function key(token: { chainId: number; address: string }): string {
  return `${token.chainId}:${token.address.toLowerCase()}`;
}

// This Stocks Maxxing demo restricts configured chains to Base (8453) only,
// but the pinned catalog files below still carry every chain's reviewed data
// unchanged ("hide, don't delete" - see .scratch/stocks-maxxing-base/spec.md).
// Filter to Base here so these integration checks compare the Base subset of
// each file against the Base-only TOKEN_CATALOG, rather than the whole file.
const identities = {
  tokens: read<{ tokens: Identity[] }>("catalog-identities.json").tokens.filter(
    (token) => token.chainId === 8453,
  ),
};
const byIdentity = new Map(
  identities.tokens.map((token) => [key(token), token]),
);
const overrides = {
  tokens: read<{ tokens: MetadataOverride[] }>(
    "catalog-metadata-overrides.json",
  ).tokens.filter((token) => token.chainId === 8453),
};
const sources = read<{
  revision: string;
  sources: { id: string; url: string; sha256: string }[];
}>("catalog-metadata-sources.json");
const reviewedFeeds = read<Record<string, Feed[]>>("catalog-feeds.json");
const policy = read<{ approvals: Approval[] }>("catalog-policy.json");

const configuredChainIds = walletChains.map(({ id }) => id);

it("covers the requested CoW EVM networks", () => {
  expect([...configuredChainIds].sort((a, b) => a - b)).toEqual([8453]);
  expect(
    Object.keys(USD_TOKENS)
      .map(Number)
      .sort((a, b) => a - b),
  ).toEqual([...configuredChainIds].sort((a, b) => a - b));
});

it.each(configuredChainIds)(
  "has complete configuration for chain %s",
  (chainId) => {
    const info = CHAIN_INFO[chainId];
    expect(info.label).toBeTruthy();
    expect(existsSync(path.join(process.cwd(), "public", info.icon))).toBe(
      true,
    );
    expect(publicClientsFromIds[chainId].chain?.id).toBe(chainId);
    expect(new URL(RPC_PROVIDERS[chainId]).protocol).toBe("https:");
    expect(new URL(COW_API_URL_BY_CHAIN_ID[chainId]).protocol).toBe("https:");
    if (chainId !== 4663)
      expect(Number(networkIdFor(networkFor(chainId)))).toBe(chainId);
    expect(getExplorerOrderLink(chainId, "0x1234")).not.toContain("undefined");
  },
);

it("has unique, valid token contracts and local images", () => {
  const keys = TOKEN_CATALOG.map(
    (token) => `${token.chainId}:${token.address.toLowerCase()}`,
  );
  expect(new Set(keys).size).toBe(keys.length);
  for (const token of TOKEN_CATALOG) {
    expect(configuredChainIds).toContain(token.chainId);
    expect(isAddress(token.address)).toBe(true);
    expect(token.address.toLowerCase()).not.toBe(zeroAddress);
    expect(Number.isInteger(token.decimals)).toBe(true);
    expect(token.decimals).toBeGreaterThanOrEqual(0);
    expect(token.decimals).toBeLessThanOrEqual(36);
    expect(token.symbol).toBeTruthy();
    expect(token.name).toBeTruthy();
    expect(token.logoURI.startsWith("/assets/tokens/")).toBe(true);
    const identity = byIdentity.get(key(token));
    expect(identity?.localLogo).toBe(token.logoURI);
    expect(identity?.logoSha256).toMatch(/^[a-f0-9]{64}$/);
    expect(token.logoURI).toContain(identity!.logoSha256.slice(0, 20));
    expect(new URL(identity!.logoSource).protocol).toBe("https:");
  }
});

it.each(configuredChainIds)(
  "offers the exact reviewed sell contracts on mainnet %s",
  async (chainId) => {
    const { sellTokens, buyToken, unavailableReason } =
      getSupportedTokens(chainId);
    expect(unavailableReason).toBeUndefined();
    expect(buyToken.token).toEqual(USD_TOKENS[chainId]);
    const expectedSells = {
      8453: [
        "0x0b3e328455c4059eeb9e3f84b5543f74e24e7e1b",
        "0x1a35ee4640b0a3b87705b0a4b45d227ba60ca2ad",
        "0x22e6966b799c4d5b13be962e1d117b56327fda66",
        "0x236aa50979d5f3de3bd1eeb40e81137f22ab794b",
        "0x23ee2343b892b1bb63503a4fabc840e0e2c6810f",
        "0x2da56acb9ea78330f947bd57c54119debda7af71",
        "0x311935cd80b76769bf2ecc9d8ab7635b2139cf82",
        "0x4200000000000000000000000000000000000006",
        "0x4bfaa776991e85e5f8b1255461cbbd216cfc714f",
        "0x4ed4e862860bed51a9570b96d89af5e1b0efefed",
        "0x63706e401c06ac8513145b7687a14804d17f814b",
        "0x696f9436b67233384889472cd7cd58a6fb5df4f1",
        "0x6985884c4392d348587b19cb9eaaf157f13271cd",
        "0x7c298664bd6582f6f264c2cb5a4b9cc09b6e3889",
        "0x88fb150bdc53a65fe94dea0c9ba0a6daf8c6e196",
        "0x940181a94a35a4569e4529a3cdfb74e38fd98631",
        "0x994ac01750047b9d35431a7ae4ed312ee955e030",
        "0x9e1028f5f1d5ede59748ffcee5532509976840e0",
        "0x9eaf8c1e34f05a589eda6bafdf391cf6ad3cb239",
        "0xa88594d404727625a9437c3f886c7643872296ae",
        "0xab36452dbac151be02b16ca17d8919826072f64a",
        "0xacfe6019ed1a7dc6f7b508c02d1b04ec88cc21bf",
        "0xb20000000000000000000019f6e7c675b73c2e4d",
        "0xb2000000000000000000001e800a7f5189430cd0",
        "0xb200000000000000000000397293cb8cda9a10c5",
        "0xb2000000000000000000004884b426556b92883d",
        "0xb2000000000000000000004aff16039ba04bdfbc",
        "0xb20000000000000000000078ee7ce2fe4908108c",
        "0xb2000000000000000000007b9fcbd005511acbd5",
        "0xb2000000000000000000008501b13360000cb2ec",
        "0xb2000000000000000000008bc8786b856e61707c",
        "0xb200000000000000000000ab99cfa739e253872b",
        "0xb200000000000000000000c2e324d24d7eecd1fb",
        "0xb200000000000000000000d9192b6b456483c2e8",
        "0xb358489d5d92641edb4d8ee8063f8005964346ba",
        "0xb4fde59a779991bfb6a52253b51947828b982be3",
        "0xbaa5cc21fd487b8fcc2f632f3f4e8d37262a0842",
        "0xcb17c9db87b595717c857a08468793f5bab6445f",
        "0xcb585250f852c6c6bf90434ab21a00f02833a4af",
        "0xcbada732173e39521cdbe8bf59a6dc85a9fc7b8c",
        "0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf",
        "0xcbd06e5a2b0c65597161de254aa074e489deb510",
      ],
    };
    const addresses = sellTokens.map(({ token }) =>
      token.address.toLowerCase(),
    );
    expect(addresses.sort()).toEqual(
      expectedSells[chainId as keyof typeof expectedSells].sort(),
    );
    expect(new Set(addresses).size).toBe(addresses.length);
    if (chainId === 1) expect(sellTokens.length).toBeGreaterThanOrEqual(5);
    for (const { token } of sellTokens) {
      expect(token.address.toLowerCase()).not.toBe(
        buyToken.token.address.toLowerCase(),
      );
      expect(
        TOKEN_CATALOG.find(
          (known) =>
            known.chainId === chainId && known.address === token.address,
        )?.assetClass,
      ).toBe("volatile");
    }
    if (chainId === 8453)
      expect(sellTokens[0].token.address).toBe(
        "0x4200000000000000000000000000000000000006",
      );
    for (const sell of sellTokens) {
      const quote = sell.oracles.ETH && buyToken.oracles.ETH ? "ETH" : "USD";
      expect(sell.oracles[quote]).toBeDefined();
      expect(buyToken.oracles[quote]).toBeDefined();
      await expect(
        new ConfiguredRouter({
          chainId,
          tokenSell: sell.token,
          tokenBuy: buyToken.token,
        }).findRoute(),
      ).resolves.toEqual({
        tokenSellOracle: sell.oracles[quote],
        tokenBuyOracle: buyToken.oracles[quote],
      });
    }
  },
);

it("pins reviewed underlying-feed approvals and the historical source-category review", () => {
  const approvalKey = (approval: Approval) =>
    `${approval.chainId}:${approval.tokenAddress.toLowerCase()}:${approval.quote}`;
  expect(
    policy.approvals
      .filter(
        ({ chainId, assetRelationship }) =>
          chainId !== 4663 && assetRelationship === "bridged-underlying",
      )
      .map(approvalKey)
      .sort(),
  ).toEqual([
    "100:0x2995d1317dcd4f0ab89f4ae60f3f020a4f17c7ce:USD",
    "100:0x3a00e08544d589e19a8e7d97d0294331341cdbf6:USD",
    "100:0x4537e328bf7e4efa29d05caea260d7fe26af9d74:USD",
    "100:0x4ecaba5870353805a9f068101a40e0f32ed605c6:USD",
    "100:0x6a023ccd1ff6f2045c3309768ead9e68f978f6e1:USD",
    "100:0x712b3d230f3c1c19db860d80619288b1f0bdd0bd:USD",
    "100:0x8e5bbbb09ed1ebde8674cda39a0c169401db4252:USD",
    "100:0x9c58bacc331c9aa871afd802db6379a98e80cedb:USD",
    "100:0xbf65bfcb5da067446cee6a706ba3fe2fb1a9fdfd:USD",
    "100:0xdf613af6b44a31299e48131e9347f034347e2f00:USD",
    "100:0xdf6ff92bfdc1e8be45177dc1f4845d391d3ad8fd:USD",
    "100:0xe2e73a1c69ecf83f464efce6a5be353a37ca09b2:USD",
    "100:0xfadc59d012ba3c110b08a15b7755a5cb7cbe77d7:USD",
    "137:0x0b3f868e0be5597d5db7feb59e1cadbb0fdda50a:USD",
    "137:0x11cd37bb86f65419713f30673a480ea33c826872:USD",
    "137:0x1280830f690d0e65195b3c61b028244c3a49f26d:USD",
    "137:0x172370d5cd63279efa6d502dab29171933a610af:USD",
    "137:0x1bfd67037b42cf73acf2047067bd4f2c47d9bfd6:USD",
    "137:0x36b77a184be8ee56f5e81c56727b20647a42e28e:USD",
    "137:0x3cef98bb43d732e2f285ee605a8158cde967d219:USD",
    "137:0x4257ea7637c355f81616050cbb6a9b709fd72683:USD",
    "137:0x50b728d8d964fd00c2d0aad81718b71311fef68a:USD",
    "137:0x53e0bca35ec356bd5dddfebbd1fc0fd03fabad39:USD",
    "137:0x5d49c278340655b56609fdf8976eb0612af3a0c3:USD",
    "137:0x5fe2b58c013d7601147dcdd68c143a77499f5531:USD",
    "137:0x61bdd9c7d4df4bf47a4508c0c8245505f2af5b7b:USD",
    "137:0x6f8a06447ff6fcf75d803135a7de15ce88c1d4ec:USD",
    "137:0x7bb11e7f8b10e9e571e5d8eace04735fdfb2358a:USD",
    "137:0x7ceb23fd6bc0add59e62ac25578270cff1b9f619:USD",
    "137:0x8505b9d2254a7ae468c0e9dd10ccea3a837aef5c:USD",
    "137:0x9a71012b13ca4d3d0cdc72a177df3ef03b0e76a3:USD",
    "137:0x9c2c5fd7b07e95ee044ddeba0e97a665f142394f:USD",
    "137:0xa1c57f48f0deb89f569dfbe6e2b7f46d33606fd4:USD",
    "137:0xb33eaad8d922b1083446dc23f610c2567fb5180f:USD",
    "137:0xb7b31a6bc18e48888545ce79e83e06003be70930:USD",
    "137:0xbbba073c31bf03b8acf7c28ef0738decf3695683:USD",
    "137:0xd6df932a45c0f255f85145f286ea0b292b21c90b:USD",
    "137:0xd93f7e271cb87c23aaa73edc008a79646d1f9912:USD",
    "137:0xecdcb5b88f8e3c15f95c720c51c71c9e2080525d:USD",
    "137:0xf1938ce12400f9a761084e7a80d37e732a4da056:USD",
    "1:0x137ddb47ee24eaa998a535ab00378d6bfa84f893:USD",
    "1:0x2260fac5e5542a773aa44fbcfedf7c193bc2c599:USD",
    "1:0x3432b6a60d23ca0dfca7761b7ab56459d9c964d0:USD",
    "1:0x418d75f65a02b3d53b2418fb8e1fe493759c7605:USD",
    "1:0x85f138bfee4ef8e540890cfb48f620571d67eda3:USD",
    "1:0xb50721bcf8d664c30412cfbc6cf7a15145234ad1:USD",
    "1:0xd31a59c85ae9d8edefec411d448f90841571b89c:USD",
    "42161:0x06bee9e7238a331b68d83df3b5b9b16d5dba83ff:USD",
    "42161:0x0c880f6761f1af8d9aa9c466984b80dab9a8c9e8:USD",
    "42161:0x11cdb42b0eb46d95f990bedd4695a6e3fa034978:USD",
    "42161:0x13ad51ed4f1b7e9dc168d8a00cb3f4ddd85efa60:USD",
    "42161:0x1b896893dfc86bb67cf57767298b9073d2c1ba2c:USD",
    "42161:0x23ee2343b892b1bb63503a4fabc840e0e2c6810f:USD",
    "42161:0x25d887ce7a35172c62febfd67a1856f20faebb00:USD",
    "42161:0x2f2a2543b76a4166549f7aab2e75bef0aefc5b0f:USD",
    "42161:0x354a6da3fcde098f8389cad84b0182725c6c91de:USD",
    "42161:0x3e6648c5a70a150a88bce65f4ad4d506fe15d2af:USD",
    "42161:0x40bd670a58238e6e230c430bbb5ce6ec0d40df48:USD",
    "42161:0x41b94c5867f7f6217c9a30520cb3e793b1ee1b97:USD",
    "42161:0x4d1d7134b87490ae5eebdb22a5820d7d0e1980bf:USD",
    "42161:0x4edef400ede5309240814b5fc403f224504604e9:USD",
    "42161:0x5033833c9fe8b9d3e09eed2f73d2aaf7e3872fd1:USD",
    "42161:0x539bde0d7dbd336b79148aa742883198bbf60342:USD",
    "42161:0x565609faf65b92f7be02468acf86f8979423e514:USD",
    "42161:0x58538e6a46e07434d7e7375bc268d3cb839c0133:USD",
    "42161:0x6314c31a7a1652ce482cffe247e9cb7c3f4bb9af:USD",
    "42161:0x6c84a8f1c29108f47a79964b5fe888d4f4d0de40:USD",
    "42161:0x7af00405916d823edb1121546efa6f4972b51b84:USD",
    "42161:0x7f9fbf9bdd3f4105c478b996b648fe6e828a1e98:USD",
    "42161:0x82e3a8f066a6989666b031d916c43672085b1582:USD",
    "42161:0x8ea3156f834a0dfc78f1a5304fac2cda676f354c:USD",
    "42161:0x9623063377ad1b27544c965ccd7342f7ea7e88c7:USD",
    "42161:0x9c1a1c7ba9c2602123fd7ef3eb41a769edf6c53a:USD",
    "42161:0xaafcfd42c9954c6689ef1901e03db742520829c5:USD",
    "42161:0xb74da9fe2f96b9e0a5f4a3cf0b92dd2bec617124:USD",
    "42161:0xba5ddd1f9d7f570dc94a51479a000e3bce967196:USD",
    "42161:0xc87b37a581ec3257b734886d9d3a581f5a9d056c:USD",
    "42161:0xca5ca9083702c56b481d1eec86f1776fdbd2e594:USD",
    "42161:0xcafcd85d8ca7ad1e1c6f82f651fa15e33aefd07b:USD",
    "42161:0xcba56cd8216fcbbf3fa6df6137f3147cbca37d60:USD",
    "42161:0xcf79d86b8a830030af6d835737d6eac3be823fd7:USD",
    "42161:0xd4d42f0b6def4ce0383636770ef773390d85c61a:USD",
    "42161:0xf97f4df75117a78c1a5a0dbb814af92458539fb4:USD",
    "42161:0xfa7f8980b0f1e64a2062791cc3b0871572f1f7f0:USD",
    "43114:0x152b9d0fdc40c096757f570a51e494bd4b943e50:USD",
    "43114:0x37b608519f91f70f2eeb0e5ed9af4061722e4f76:USD",
    "43114:0x442f7f22b1ee2c842beaff52880d4573e9201158:USD",
    "43114:0x49d5c2bdffac6ce2bfdb6640f4f80f226bc10bab:USD",
    "43114:0x50b7545627a5162f82a992c33b87adc75187b218:USD",
    "43114:0x5947bb275c521040051d82396192181b413227a3:USD",
    "43114:0x63a72806098bd3d9520cc43356dd78afe5d386d9:USD",
    "43114:0x8b82a291f83ca07af22120aba21632088fc92931:USD",
    "43114:0x8ebaf22b6f053dffeaf46f4dd9efa95d89ba8580:USD",
    "43114:0x98443b96ea4b0858fdf3219cd13e98c7a4690588:USD",
    "43114:0x9eaac1b23d935365bd7b542fe22ceee2922f52dc:USD",
    "43114:0xbec243c995409e6520d7c41e404da5deba4b209b:USD",
    "43114:0xc3048e19e76cb9a3aa9d77d8c03c29fc906e2437:USD",
    "43114:0xf2f13f0b7008ab2fa4a2418f4ccc3684e49d20eb:USD",
    "56:0x0555e30da8f98308edb960aa94c0db47230d2b9c:USD",
    "56:0x0d8ce2a99bb6e3b7db580ed848240e4a0f9ae153:USD",
    "56:0x0eb3a705fc54725037cc9e008bdede697f62f335:USD",
    "56:0x111111111117dc0aa78b770fa6a738034120c302:USD",
    "56:0x16939ef78684453bfdfb47825f8a5f714f12623a:USD",
    "56:0x1ce0c2827e2ef14d5c4f29a091d735a204794041:USD",
    "56:0x1d2f0da169ceb9fc7b3144628db156f3f6c60dbe:USD",
    "56:0x1fa4a73a3f0133f0025378af00236f3abdee5d63:USD",
    "56:0x2170ed0880ac9a755fd29b2688956bd959f933f8:USD",
    "56:0x2859e4544c4bb03966803b044a93563bd2d0dd4d:USD",
    "56:0x2ed9a5c8c13b93955103b9a7c167b67ef4d568a3:USD",
    "56:0x3524fd7488fdb1f4723bbc22c9cbd1bf89f46e3b:USD",
    "56:0x3ee2200efb3400fabb9aacf31297cbdd1d435d47:USD",
    "56:0x4338665cbb7b2485a8855a139b75d5e34ab0db94:USD",
    "56:0x47474747477b199288bf72a1d702f7fe0fb1deea:USD",
    "56:0x4db5a66e937a9f4473fa95b1caf1d1e1d62e29ea:USD",
    "56:0x52ce071bd9b1c4b00a0b92d298c512478cad67e8:USD",
    "56:0x556b60c53fbc1518ad17e03d52e47368dd4d81b3:USD",
    "56:0x55d398326f99059ff775485246999027b3197955:USD",
    "56:0x570a5d26f7765ecb712c0924e4de545b89fd43df:USD",
    "56:0x7083609fce4d1d8dc0c979aab8c869ea2c873402:USD",
    "56:0x7130d2a12b9bcbfae4f2634d864a1ee1ce3ead9c:USD",
    "56:0x715d400f88c167884bbcc41c5fea407ed4d2f8a0:USD",
    "56:0x8ff795a6f4d97e7887c79bea79aba5cc76444adf:USD",
    "56:0x947950bcc74888a40ffa2593c5798f11fc9124c4:USD",
    "56:0x96412902aa9aff61e13f085e70d3152c6ef2a817:USD",
    "56:0x9996d0276612d23b35f90c51ee935520b3d7355b:USD",
    "56:0xa2b726b1145a4773f68593cf171187d8ebe4d495:USD",
    "56:0xb1547683da678f2e1f003a780143ec10af8a832b:USD",
    "56:0xba2ae424d960c26247dd6c32edc70b295c744c43:USD",
    "56:0xbf5140a22578168fd562dccf235e5d43a02ce9b1:USD",
    "56:0xc836d8dc361e44dbe64c4862d55ba041f88ddd39:USD",
    "56:0xce7de646e7208a4ef112cb6ed5038fa6cc6b12e3:USD",
    "56:0xf7de7e8a6bd59ed41a4b5fe50278b3b7f31384df:USD",
    "56:0xf8a0bf9cf54bb92f17374d9e9a321e6a111a51bd:USD",
    "56:0xfa54ff1a158b5189ebba6ae130ced6bbd3aea76e:USD",
    "56:0xfb6115445bff7b52feb98650c87f44907e58f802:USD",
    "56:0xfd7b3a77848f1c2d67e05e54d78d174a0c850335:USD",
    "59144:0x0ece76334fb560f2b1a49a60e38cf726b02203f0:USD",
    "59144:0x1789e0043623282d5dcc7f213d703c6d8bafbb04:USD",
    "59144:0x3aab2285ddcddad8edf438c1bab47e1a9d05a9b4:USD",
    "59144:0xa18152629128738a5c081eb226335fed4b9c95e9:USD",
    "59144:0xb5bedd42000b71fdde22d3ee8a79bd49a568fc8f:USD",
    "59144:0xcb598507a524b02d61f8c89ae47cc6076407998b:USD",
    "8453:0x1a35ee4640b0a3b87705b0a4b45d227ba60ca2ad:USD",
    "8453:0x22e6966b799c4d5b13be962e1d117b56327fda66:USD",
    "8453:0x23ee2343b892b1bb63503a4fabc840e0e2c6810f:USD",
    "8453:0x2da56acb9ea78330f947bd57c54119debda7af71:USD",
    "8453:0x311935cd80b76769bf2ecc9d8ab7635b2139cf82:USD",
    "8453:0x63706e401c06ac8513145b7687a14804d17f814b:USD",
    "8453:0x7c298664bd6582f6f264c2cb5a4b9cc09b6e3889:USD",
    "8453:0x88fb150bdc53a65fe94dea0c9ba0a6daf8c6e196:USD",
    "8453:0x994ac01750047b9d35431a7ae4ed312ee955e030:USD",
    "8453:0x9e1028f5f1d5ede59748ffcee5532509976840e0:USD",
    "8453:0x9eaf8c1e34f05a589eda6bafdf391cf6ad3cb239:USD",
    "8453:0xab36452dbac151be02b16ca17d8919826072f64a:USD",
    "8453:0xb2000000000000000000008501b13360000cb2ec:USD",
    "8453:0xb358489d5d92641edb4d8ee8063f8005964346ba:USD",
    "8453:0xb4fde59a779991bfb6a52253b51947828b982be3:USD",
    "8453:0xbaa5cc21fd487b8fcc2f632f3f4e8d37262a0842:USD",
    "8453:0xcb17c9db87b595717c857a08468793f5bab6445f:USD",
    "8453:0xcb585250f852c6c6bf90434ab21a00f02833a4af:USD",
    "8453:0xcbada732173e39521cdbe8bf59a6dc85a9fc7b8c:USD",
    "9745:0x1b64b9025eebb9a6239575df9ea4b9ac46d4d193:USD",
    "9745:0x58538e6a46e07434d7e7375bc268d3cb839c0133:USD",
    "9745:0x76a443768a5e3b8d1aed0105fc250877841deb40:USD",
    "9745:0x9895d81bb462a195b4922ed7de0e3acd007c32cb:USD",
    "9745:0xa3d68b74bf0528fdd07263c60d6488749044914b:USD",
  ]);
  expect(
    policy.approvals
      .filter(
        ({ chainId, sourceCategorySuitability }) =>
          chainId !== 4663 && sourceCategorySuitability,
      )
      .map(approvalKey),
  ).toEqual([
    "100:0x9c58bacc331c9aa871afd802db6379a98e80cedb:USD",
    "8453:0xb20000000000000000000019f6e7c675b73c2e4d:USD",
    "8453:0xb2000000000000000000001e800a7f5189430cd0:USD",
    "8453:0xb200000000000000000000397293cb8cda9a10c5:USD",
    "8453:0xb2000000000000000000004884b426556b92883d:USD",
    "8453:0xb2000000000000000000004aff16039ba04bdfbc:USD",
    "8453:0xb20000000000000000000078ee7ce2fe4908108c:USD",
    "8453:0xb2000000000000000000007b9fcbd005511acbd5:USD",
    "8453:0xb2000000000000000000008bc8786b856e61707c:USD",
    "8453:0xb200000000000000000000ab99cfa739e253872b:USD",
    "8453:0xb200000000000000000000c2e324d24d7eecd1fb:USD",
    "8453:0xb200000000000000000000d9192b6b456483c2e8:USD",
  ]);
  for (const approval of policy.approvals.filter(
    ({ boundedPriceSuitability, chainId }) =>
      boundedPriceSuitability && configuredChainIds.includes(chainId as 8453),
  ))
    expect(approval.tokenAddress).toBe(
      USD_TOKENS[
        approval.chainId as keyof typeof USD_TOKENS
      ].address.toLowerCase(),
    );
});

it("keeps the designated buy token contracts unchanged", () => {
  expect(
    Object.fromEntries(
      Object.entries(USD_TOKENS).map(([chainId, token]) => [
        chainId,
        token.address.toLowerCase(),
      ]),
    ),
  ).toEqual({
    8453: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
  });
});

it("does not expose feeds for metadata-only, unknown or cross-chain addresses", () => {
  const metadataOnly = "0x0555e30da8f98308edb960aa94c0db47230d2b9c";
  expect(
    TOKEN_CATALOG.find(
      (token) => token.chainId === 8453 && token.address === metadataOnly,
    ),
  ).toMatchObject({
    chainId: 8453,
    symbol: "WBTC",
  });
  expect(findTokenOracles(8453, metadataOnly.toUpperCase())).toEqual({});
  expect(findTokenOracles(8453, metadataOnly)).toEqual({});
  expect(
    findTokenOracles(8453, "0x0000000000000000000000000000000000000001"),
  ).toEqual({});
  expect(findTokenOracles(1, USD_TOKENS[8453].address)).toEqual({});
});

it("keeps reviewed identities without handwritten display metadata", () => {
  expect(identities.tokens.map(key).sort()).toEqual(
    TOKEN_CATALOG.map(key).sort(),
  );
  const imageHashes = new Map<string, string>();
  for (const identity of identities.tokens) {
    expect(identity).not.toHaveProperty("symbol");
    expect(identity).not.toHaveProperty("name");
    expect(identity).not.toHaveProperty("decimals");
    const existing = imageHashes.get(identity.localLogo);
    if (existing !== undefined) expect(identity.logoSha256).toBe(existing);
    imageHashes.set(identity.localLogo, identity.logoSha256);
  }
});

it("keeps local metadata only for reviewed gaps and field corrections", () => {
  const generated = new Map(TOKEN_CATALOG.map((token) => [key(token), token]));
  expect(new Set(overrides.tokens.map(key)).size).toBe(overrides.tokens.length);
  for (const override of overrides.tokens) {
    expect(override.reason.trim()).not.toBe("");
    expect(generated.get(key(override))).toMatchObject(override.metadata);
    const fields = Object.keys(override.metadata).sort();
    if (override.expected) {
      expect(Object.keys(override.expected).sort()).toEqual(fields);
      for (const field of ["symbol", "name", "decimals"] as const) {
        if (override.metadata[field] !== undefined)
          expect(override.metadata[field]).not.toBe(override.expected[field]);
      }
    } else {
      expect(fields).toEqual(["decimals", "name", "symbol"]);
    }
  }
});

it("pins external metadata to an immutable revision and content digests", () => {
  expect(sources.revision).toMatch(/^[a-f0-9]{40}$/);
  expect(new Set(sources.sources.map((source) => source.id)).size).toBe(
    sources.sources.length,
  );
  expect(sources.sources[0].id).toBe("cow");
  for (const source of sources.sources) {
    expect(
      source.url.startsWith(
        `https://raw.githubusercontent.com/cowprotocol/token-lists/${sources.revision}/src/public/`,
      ),
    ).toBe(true);
    expect(source.sha256).toMatch(/^[a-f0-9]{64}$/);
  }
});

it("exposes only feeds with exact reviewed rows and token approvals", () => {
  const reviewed = new Set<string>();
  const configuredFeeds = Object.fromEntries(
    Object.entries(reviewedFeeds).filter(([chainId]) =>
      configuredChainIds.map(String).includes(chainId),
    ),
  );
  for (const [chainId, feeds] of Object.entries(configuredFeeds)) {
    const rows = feeds.map(
      (feed) => `${feed.path}:${feed.proxyAddress.toLowerCase()}`,
    );
    expect(new Set(rows).size).toBe(rows.length);
    for (const feed of feeds) {
      expect(feed.path.trim()).not.toBe("");
      expect(isAddress(feed.proxyAddress)).toBe(true);
      reviewed.add(`${chainId}:${feed.proxyAddress.toLowerCase()}`);
    }
  }
  for (const token of TOKEN_CATALOG) {
    for (const [quote, proxy] of Object.entries(
      findTokenOracles(token.chainId, token.address),
    )) {
      expect(reviewed.has(`${token.chainId}:${proxy.toLowerCase()}`)).toBe(
        true,
      );
      expect(
        policy.approvals.some(
          (approval) =>
            approval.chainId === token.chainId &&
            approval.tokenAddress.toLowerCase() ===
              token.address.toLowerCase() &&
            approval.quote === quote &&
            approval.proxyAddress.toLowerCase() === proxy.toLowerCase() &&
            reviewedFeeds[String(token.chainId)].some(
              (feed) =>
                feed.path === approval.path &&
                feed.proxyAddress.toLowerCase() === proxy.toLowerCase(),
            ),
        ),
      ).toBe(true);
    }
  }
});
