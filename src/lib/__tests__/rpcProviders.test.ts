import { base } from "viem/chains";

const networks = [[8453, "base", base.rpcUrls.default.http[0]]] as const;

describe("shared RPC configuration", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID;
    process.env.NEXT_PUBLIC_ROBINHOOD_RPC_URL = "https://obsolete.example";
    process.env.NEXT_PUBLIC_RPC_URL_MAINNET = "https://obsolete.example";
    process.env.NEXT_PUBLIC_RPC_URL_POLYGON = "https://obsolete.example";
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it.each([undefined, "", "test-key", "test/+?#%key"])(
    "uses the same RPCs across clients with dRPC key %p",
    (key) => {
      if (key === undefined) {
        delete process.env.NEXT_PUBLIC_DRPC_KEY;
      } else {
        process.env.NEXT_PUBLIC_DRPC_KEY = key;
      }

      jest.isolateModules(() => {
        const { RPC_PROVIDERS, publicClientsFromIds, supportedChainIds } =
          jest.requireActual<typeof import("../publicClients")>(
            "../publicClients",
          );
        const { createWagmiConfig } =
          jest.requireActual<typeof import("#/utils/wagmi")>("#/utils/wagmi");
        const { wagmiServerConfig } = jest.requireActual<
          typeof import("#/utils/wagmiServer")
        >("#/utils/wagmiServer");
        const browser = createWagmiConfig();

        expect(Object.keys(RPC_PROVIDERS)).toHaveLength(networks.length);
        for (const [id, network, defaultUrl] of networks) {
          const expectedUrl = key
            ? `https://lb.drpc.live/${network}/${encodeURIComponent(key)}`
            : defaultUrl;
          expect(RPC_PROVIDERS[id]).toBe(expectedUrl);
          if (key) {
            const url = new URL(RPC_PROVIDERS[id]);
            expect(url.origin).toBe("https://lb.drpc.live");
            expect(decodeURIComponent(url.pathname.split("/")[2])).toBe(key);
            expect(url.search).toBe("");
            expect(url.hash).toBe("");
          }
          const transports = [
            publicClientsFromIds[id].transport,
            browser.getClient({ chainId: id }).transport,
            wagmiServerConfig.getClient({ chainId: id }).transport,
          ];
          for (const transport of transports) {
            expect(transport.url).toBe(expectedUrl);
            expect(transport.timeout).toBe(10000);
            expect(transport.retryCount).toBe(1);
          }
        }
        for (const config of [browser, wagmiServerConfig]) {
          expect(config.chains.map(({ id }) => id)).toEqual(supportedChainIds);
        }
      });
    },
  );
});
