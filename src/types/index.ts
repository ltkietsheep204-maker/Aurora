// ── Chain Networks ──
export type ChainId = "ethereum" | "solana" | "base" | "bnb" | "arbitrum" | "polygon" | "avalanche" | "optimism";

export interface Chain {
  id: ChainId;
  name: string;
  icon: string;
  color: string;
}

// ── Time Ranges ──
export type TimeRange = "1H" | "4H" | "12H" | "24H" | "7D" | "1M" | "3M";

// ── Sort ──
export type SortDirection = "asc" | "desc" | null;
export interface SortConfig {
  key: string;
  direction: SortDirection;
}

// ── Token ──
export interface Token {
  address: string;
  name: string;
  symbol: string;
  chain: ChainId;
  icon?: string;
  price: number;
  priceChange24h: number;
  priceChange5m?: number;
  priceChange1h?: number;
  priceChange6h?: number;
  marketCap: number;
  fdv?: number;
  buyVolume: number;
  sellVolume: number;
  netVolume: number;
  cumulative: number;
  avgBuyPrice: number;
  holders: number;
  smartMoneyInflow: number;
  whaleActivity: number;
  // DEX specific
  pairAddress?: string;
  dexId?: string;
  liquidity?: number;
  volume24h?: number;
  txnsBuys24h?: number;
  txnsSells24h?: number;
  pairCreatedAt?: string;
  dexUrl?: string;
}

// ── Wallet Tags ──
export type WalletTag = "smart_dex_trader" | "whale" | "kol" | "all";

export interface WalletTagInfo {
  id: WalletTag;
  label: string;
  color: string;
  description: string;
}

// ── Wallet ──
export interface Wallet {
  address: string;
  tags: WalletTag[];
  label?: string;
  totalBalance: number;
  realizedPnl: number;
  unrealizedPnl: number;
  realizedRoi: number;
  winRate: number;
  totalTrades: number;
  avgBuyPrice: number;
  minBuy: number;
  maxBuy: number;
  minSell: number;
  maxSell: number;
  tokensTraded: number;
  chains: ChainId[];
}

// ── Wallet Token Trade ──
export interface WalletTokenTrade {
  tokenAddress: string;
  tokenSymbol: string;
  tokenName: string;
  chain: ChainId;
  buyCount: number;
  sellCount: number;
  totalBought: number;
  totalSold: number;
  avgBuyPrice: number;
  avgSellPrice: number;
  realizedPnl: number;
  unrealizedPnl: number;
  realizedRoi: number;
  currentHolding: number;
  currentValue: number;
  firstTradeAt: string;
  lastTradeAt: string;
}

// ── Chain PnL Summary ──
export interface ChainPnlSummary {
  chain: ChainId;
  realizedPnl: number;
  unrealizedPnl: number;
  totalTrades: number;
  winRate: number;
  tokensTraded: number;
}

// ── Wallet Detail (full profile page) ──
export interface WalletProfile {
  wallet: Wallet;
  tokenTrades: WalletTokenTrade[];
  chainSummaries: ChainPnlSummary[];
}

// ── Holder (token holders list) ──
export interface TokenHolder {
  wallet: Wallet;
  token: string;
  realizedPnl: number;
  unrealizedPnl: number;
  realizedRoi: number;
  avgBuyPrice: number;
  totalTrades: number;
}

// ── Insider Activity ──
export interface InsiderActivity {
  wallet: string;
  walletTag: WalletTag;
  token: string;
  tokenSymbol: string;
  chain: ChainId;
  action: "buy" | "sell";
  amount: number;
  valueUsd: number;
  timestamp: string;
  txHash: string;
}

// ── Smart Money Accumulation ──
export interface SmartMoneyAccumulation {
  token: Token;
  smartMoneyBuyVolume: number;
  smartMoneySellVolume: number;
  smartMoneyNetVolume: number;
  uniqueSmartBuyers: number;
  uniqueSmartSellers: number;
}

// ── Sub-tabs for Smart Money page ──
export type SmartMoneyTab =
  | "accumulation"
  | "gems"
  | "cex_flows"
  | "social_trending"
  | "top_traders"
  | "hot_pairs";
