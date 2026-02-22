/**
 * Moralis Web3 Data API Service
 * Provides wallet PnL analysis, transaction history for EVM chains
 * FREE tier: 40K requests/month (https://developers.moralis.com/pricing/)
 * 
 * Set MORALIS_API_KEY in environment variable or .env.local
 */

import { ChainId } from "@/types";

// ── Moralis chain identifiers ──
const MORALIS_CHAIN: Partial<Record<ChainId, string>> = {
  ethereum: "eth",
  base: "base",
  bnb: "bsc",
  arbitrum: "arbitrum",
  polygon: "polygon",
  avalanche: "avalanche",
  optimism: "optimism",
  // Solana not supported by Moralis EVM API
};

// ── Cache ──
interface CacheEntry<T> {
  data: T;
  ts: number;
}
const moralisCache = new Map<string, CacheEntry<unknown>>();
const TTL = 120_000; // 2 minutes - longer TTL for Moralis (rate limit conservation)

function cached<T>(key: string): T | null {
  const e = moralisCache.get(key);
  if (e && Date.now() - e.ts < TTL) return e.data as T;
  return null;
}
function setC<T>(key: string, d: T): T {
  moralisCache.set(key, { data: d, ts: Date.now() });
  return d;
}

// ── API Key ──
function getApiKey(): string | null {
  return process.env.MORALIS_API_KEY || null;
}

// ── Safe fetch with Moralis auth ──
async function moralisFetch(url: string, ms = 15000): Promise<any | null> {
  const apiKey = getApiKey();
  if (!apiKey) return null;
  
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), ms);
    const r = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        Accept: "application/json",
        "X-API-Key": apiKey,
      },
    });
    clearTimeout(t);
    if (!r.ok) {
      console.warn(`Moralis API error: ${r.status} ${r.statusText} for ${url}`);
      return null;
    }
    return await r.json();
  } catch (err) {
    console.warn("Moralis fetch failed:", err);
    return null;
  }
}

// ══════════════════════════════════════════
// TYPES
// ══════════════════════════════════════════

export interface MoralisPnlSummary {
  totalCountOfTrades: number;
  totalTradeVolume: number;
  totalRealizedProfitUsd: number;
  totalRealizedProfitPercentage: number;
  totalBuys: number;
  totalSells: number;
  totalSoldVolumeUsd: number;
  totalBoughtVolumeUsd: number;
}

export interface MoralisTokenPnl {
  tokenAddress: string;
  name: string;
  symbol: string;
  logo: string | null;
  decimals: string;
  avgBuyPriceUsd: number;
  avgSellPriceUsd: number;
  totalUsdInvested: number;
  totalTokensSold: number;
  totalTokensBought: number;
  totalSoldUsd: number;
  avgCostOfQuantitySold: number;
  countOfTrades: number;
  realizedProfitUsd: number;
  realizedProfitPercentage: number;
  totalBuys: number;
  totalSells: number;
  possibleSpam: boolean;
}

export interface MoralisErc20Transfer {
  tokenName: string;
  tokenSymbol: string;
  tokenLogo: string | null;
  tokenDecimals: string;
  address: string; // token contract address
  fromAddress: string;
  toAddress: string;
  value: string; // raw value
  valueFormatted: string;
  blockTimestamp: string;
  transactionHash: string;
  transactionIndex: number;
  logIndex: number;
  possibleSpam: boolean;
}

// ══════════════════════════════════════════
// WALLET PNL SUMMARY
// ══════════════════════════════════════════

/**
 * Get overall wallet PnL summary from Moralis
 * Endpoint: GET /wallets/{address}/profitability/summary
 */
export async function fetchMoralisWalletPnlSummary(
  walletAddress: string,
  chain: ChainId,
  days: string = "all",
): Promise<MoralisPnlSummary | null> {
  const moralisChain = MORALIS_CHAIN[chain];
  if (!moralisChain) return null; // Solana not supported

  const ck = `moralis-pnl-summary:${chain}:${walletAddress}:${days}`;
  const c = cached<MoralisPnlSummary | null>(ck);
  if (c !== null) return c;

  const data = await moralisFetch(
    `https://deep-index.moralis.io/api/v2.2/wallets/${walletAddress}/profitability/summary?chain=${moralisChain}&days=${days}`
  );

  if (!data) return setC(ck, null);

  const summary: MoralisPnlSummary = {
    totalCountOfTrades: parseInt(data.total_count_of_trades) || 0,
    totalTradeVolume: parseFloat(data.total_trade_volume) || 0,
    totalRealizedProfitUsd: parseFloat(data.total_realized_profit_usd) || 0,
    totalRealizedProfitPercentage: parseFloat(data.total_realized_profit_percentage) || 0,
    totalBuys: parseInt(data.total_buys) || 0,
    totalSells: parseInt(data.total_sells) || 0,
    totalSoldVolumeUsd: parseFloat(data.total_sold_volume_usd) || 0,
    totalBoughtVolumeUsd: parseFloat(data.total_bought_volume_usd) || 0,
  };

  return setC(ck, summary);
}

// ══════════════════════════════════════════
// WALLET PNL BREAKDOWN PER TOKEN
// ══════════════════════════════════════════

/**
 * Get detailed PnL breakdown per token for a wallet from Moralis
 * Endpoint: GET /wallets/{address}/profitability
 */
export async function fetchMoralisWalletPnlBreakdown(
  walletAddress: string,
  chain: ChainId,
  days: string = "all",
): Promise<MoralisTokenPnl[]> {
  const moralisChain = MORALIS_CHAIN[chain];
  if (!moralisChain) return []; // Solana not supported

  const ck = `moralis-pnl-breakdown:${chain}:${walletAddress}:${days}`;
  const c = cached<MoralisTokenPnl[]>(ck);
  if (c) return c;

  const data = await moralisFetch(
    `https://deep-index.moralis.io/api/v2.2/wallets/${walletAddress}/profitability?chain=${moralisChain}&days=${days}`
  );

  if (!data?.result) return setC(ck, []);

  const tokens: MoralisTokenPnl[] = data.result
    .filter((t: any) => t.possible_spam !== "true" && t.possible_spam !== true)
    .map((t: any) => ({
      tokenAddress: t.token_address || "",
      name: t.name || "Unknown",
      symbol: t.symbol || "???",
      logo: t.logo || null,
      decimals: t.decimals || "18",
      avgBuyPriceUsd: parseFloat(t.avg_buy_price_usd) || 0,
      avgSellPriceUsd: parseFloat(t.avg_sell_price_usd) || 0,
      totalUsdInvested: parseFloat(t.total_usd_invested) || 0,
      totalTokensSold: parseFloat(t.total_tokens_sold) || 0,
      totalTokensBought: parseFloat(t.total_tokens_bought) || 0,
      totalSoldUsd: parseFloat(t.total_sold_usd) || 0,
      avgCostOfQuantitySold: parseFloat(t.avg_cost_of_quantity_sold) || 0,
      countOfTrades: parseInt(t.count_of_trades) || 0,
      realizedProfitUsd: parseFloat(t.realized_profit_usd) || 0,
      realizedProfitPercentage: parseFloat(t.realized_profit_percentage) || 0,
      totalBuys: parseInt(t.total_buys) || 0,
      totalSells: parseInt(t.total_sells) || 0,
      possibleSpam: t.possible_spam === "true" || t.possible_spam === true,
    }));

  return setC(ck, tokens);
}

// ══════════════════════════════════════════
// WALLET ERC20 TOKEN TRANSFERS (swap history)
// ══════════════════════════════════════════

/**
 * Get ERC20 token transfers for a wallet (reveals swap/trade history)
 * Endpoint: GET /{address}/erc20/transfers
 */
export async function fetchMoralisWalletTransfers(
  walletAddress: string,
  chain: ChainId,
  limit = 100,
): Promise<MoralisErc20Transfer[]> {
  const moralisChain = MORALIS_CHAIN[chain];
  if (!moralisChain) return [];

  const ck = `moralis-transfers:${chain}:${walletAddress}:${limit}`;
  const c = cached<MoralisErc20Transfer[]>(ck);
  if (c) return c;

  const data = await moralisFetch(
    `https://deep-index.moralis.io/api/v2.2/${walletAddress}/erc20/transfers?chain=${moralisChain}&limit=${limit}&order=DESC`
  );

  if (!data?.result) return setC(ck, []);

  const transfers: MoralisErc20Transfer[] = data.result
    .filter((t: any) => t.possible_spam !== "true" && t.possible_spam !== true)
    .map((t: any) => ({
      tokenName: t.token_name || "Unknown",
      tokenSymbol: t.token_symbol || "???",
      tokenLogo: t.token_logo || null,
      tokenDecimals: t.token_decimals || "18",
      address: t.address || "",
      fromAddress: t.from_address || "",
      toAddress: t.to_address || "",
      value: t.value || "0",
      valueFormatted: t.value_formatted || "0",
      blockTimestamp: t.block_timestamp || new Date().toISOString(),
      transactionHash: t.transaction_hash || "",
      transactionIndex: t.transaction_index || 0,
      logIndex: t.log_index || 0,
      possibleSpam: t.possible_spam === "true" || t.possible_spam === true,
    }));

  return setC(ck, transfers);
}

// ══════════════════════════════════════════
// COMBINED WALLET ANALYSIS
// ══════════════════════════════════════════

/**
 * Enhanced wallet analysis combining Moralis PnL data with existing pool scan data
 * Returns comprehensive wallet profile with proper transaction history
 */
export async function fetchMoralisWalletAnalysis(
  walletAddress: string,
  chain: ChainId,
): Promise<{
  summary: MoralisPnlSummary | null;
  tokenBreakdown: MoralisTokenPnl[];
  transfers: MoralisErc20Transfer[];
  available: boolean;
}> {
  const moralisChain = MORALIS_CHAIN[chain];
  if (!moralisChain || !getApiKey()) {
    return { summary: null, tokenBreakdown: [], transfers: [], available: false };
  }

  // Fetch all Moralis data in parallel
  const [summary, tokenBreakdown, transfers] = await Promise.all([
    fetchMoralisWalletPnlSummary(walletAddress, chain),
    fetchMoralisWalletPnlBreakdown(walletAddress, chain),
    fetchMoralisWalletTransfers(walletAddress, chain, 50),
  ]);

  return {
    summary,
    tokenBreakdown,
    transfers,
    available: true,
  };
}

/**
 * Check if Moralis API is available (API key is set)
 */
export function isMoralisAvailable(): boolean {
  return !!getApiKey();
}

/**
 * Check if a chain is supported by Moralis
 */
export function isMoralisChainSupported(chain: ChainId): boolean {
  return chain in MORALIS_CHAIN;
}
