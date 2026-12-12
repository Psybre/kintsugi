import { arcTestnet } from "@kintsugi/shared";
import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import { http } from "viem";

export const wagmiConfig = getDefaultConfig({
  appName: "Kintsugi",
  projectId: process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID ?? "demo-project-id",
  chains: [arcTestnet],
  transports: {
    [arcTestnet.id]: http(process.env.NEXT_PUBLIC_ARC_RPC ?? arcTestnet.rpcUrls.default.http[0]),
  },
  ssr: true,
});
