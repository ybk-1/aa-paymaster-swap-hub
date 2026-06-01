import { defineChain } from "viem";
import { http, createConfig } from "wagmi";
import { optimismSepolia } from "wagmi/chains";
import { metaMask } from "wagmi/connectors";

export const arbitrumSepolia = defineChain({
  id: 421614,
  name: "Arbitrum Sepolia",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: {
    default: { http: ["https://sepolia-rollup.arbitrum.io/rpc"] },
  },
  blockExplorers: {
    default: {
      name: "Arbiscan",
      url: "https://sepolia.arbiscan.io",
    },
  },
  testnet: true,
});

export const config = createConfig({
  chains: [arbitrumSepolia, optimismSepolia],
  connectors: [metaMask()],
  transports: {
    [arbitrumSepolia.id]: http(),
    [optimismSepolia.id]: http(),
  },
});

declare module "wagmi" {
  interface Register {
    config: typeof config;
  }
}
