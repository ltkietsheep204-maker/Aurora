import { Chain, ChainId, WalletTagInfo, TimeRange } from "@/types";

export const CHAINS: Chain[] = [
  { id: "ethereum", name: "Ethereum", icon: "⟠", color: "#627EEA" },
  { id: "solana", name: "Solana", icon: "◎", color: "#9945FF" },
  { id: "base", name: "Base", icon: "🔵", color: "#0052FF" },
  { id: "bnb", name: "BNB Chain", icon: "⬡", color: "#F0B90B" },
  { id: "arbitrum", name: "Arbitrum", icon: "🔷", color: "#28A0F0" },
  { id: "polygon", name: "Polygon", icon: "⬟", color: "#8247E5" },
  { id: "avalanche", name: "Avalanche", icon: "🔺", color: "#E84142" },
  { id: "optimism", name: "Optimism", icon: "🔴", color: "#FF0420" },
];

export const TIME_RANGES: TimeRange[] = ["1H", "4H", "12H", "24H", "7D", "1M", "3M"];

export const WALLET_TAGS: WalletTagInfo[] = [
  { id: "all", label: "All Wallets", color: "#6b7280", description: "All wallets that traded this token" },
  { id: "smart_dex_trader", label: "Smart DEX Traders", color: "#00ff88", description: "Win rate >40%, PnL >$50K, traded 5+ tokens" },
  { id: "whale", label: "Whales", color: "#3b82f6", description: "Holding >$100K in assets" },
  { id: "kol", label: "KOLs", color: "#a855f7", description: "Influencers with social media presence" },
];

export const SMART_DEX_CRITERIA = {
  minWinRate: 0.4,
  minPnl: 50000,
  minTokensTraded: 5,
};

export const WHALE_CRITERIA = {
  minBalance: 100000,
};

export const DEFAULT_CHAIN: ChainId = "ethereum";
export const DEFAULT_TIME_RANGE: TimeRange = "24H";
