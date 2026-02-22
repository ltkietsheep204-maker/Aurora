/**
 * On-chain real data service
 * Uses GeckoTerminal + DexScreener FREE APIs (no API key required)
 * to fetch real trades, real wallets, real token data
 */

import { ChainId, WalletTag, InsiderActivity } from "@/types";

// ── Chain mapping ──
const GECKO_NETWORK: Record<ChainId, string> = {
  ethereum: "eth",
  solana: "solana",
  base: "base",
  bnb: "bsc",
  arbitrum: "arbitrum",
  polygon: "polygon_pos",
  avalanche: "avax",
  optimism: "optimism",
};

const DEXSCREENER_CHAIN: Record<ChainId, string> = {
  ethereum: "ethereum",
  solana: "solana",
  base: "base",
  bnb: "bsc",
  arbitrum: "arbitrum",
  polygon: "polygon",
  avalanche: "avalanche",
  optimism: "optimism",
};

// ── Cache ──
interface CacheEntry<T> {
  data: T;
  ts: number;
}
const cache = new Map<string, CacheEntry<unknown>>();
const TTL = 45_000; // 45s

function cached<T>(key: string): T | null {
  const e = cache.get(key);
  if (e && Date.now() - e.ts < TTL) return e.data as T;
  return null;
}
function setC<T>(key: string, d: T): T {
  cache.set(key, { data: d, ts: Date.now() });
  return d;
}

// ── Safe fetch with retry on 429 ──
async function safeFetch(url: string, ms = 10000, retries = 2): Promise<any | null> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), ms);
      const r = await fetch(url, {
        signal: ctrl.signal,
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      clearTimeout(t);
      
      if (r.status === 429) {
        // Rate limited - wait and retry
        const waitMs = Math.min(2000 * (attempt + 1), 5000);
        console.warn(`[safeFetch] 429 rate-limited, waiting ${waitMs}ms (attempt ${attempt + 1}/${retries + 1}): ${url.substring(0, 80)}`);
        if (attempt < retries) {
          await delay(waitMs);
          continue;
        }
        return null;
      }
      
      if (!r.ok) {
        console.warn(`[safeFetch] HTTP ${r.status} for ${url.substring(0, 100)}`);
        return null;
      }
      return await r.json();
    } catch (err: any) {
      if (attempt < retries && err?.name !== 'AbortError') {
        await delay(1000 * (attempt + 1));
        continue;
      }
      console.warn(`[safeFetch] Error for ${url.substring(0, 80)}: ${err?.message || 'unknown'}`);
      return null;
    }
  }
  return null;
}

// Delay helper for rate limiting
function delay(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

// ══════════════════════════════════════════
// TYPES for raw API responses
// ══════════════════════════════════════════

export interface RealTrade {
  txHash: string;
  walletAddress: string;
  kind: "buy" | "sell";
  fromTokenAmount: string;
  toTokenAmount: string;
  fromTokenAddress: string;
  toTokenAddress: string;
  priceUsd: number;
  volumeUsd: number;
  timestamp: string;
  blockNumber: number;
}

export interface RealTokenInfo {
  address: string;
  name: string;
  symbol: string;
  chain: ChainId;
  imageUrl?: string;
  priceUsd: number;
  fdvUsd: number;
  marketCapUsd: number;
  totalSupply: string;
  volume24hUsd: number;
  priceChange: {
    m5: number;
    m15: number;
    h1: number;
    h6: number;
    h24: number;
  };
  topPoolAddress?: string;
  topPoolName?: string;
  liquidity?: number;
  txns24h?: { buys: number; sells: number; buyers: number; sellers: number };
}

export interface RealPoolInfo {
  address: string;
  name: string;
  chain: ChainId;
  dexId?: string;
  baseTokenAddress: string;
  baseTokenSymbol: string;
  baseTokenName: string;
  quoteTokenAddress: string;
  quoteTokenSymbol: string;
  priceUsd: number;
  volume24hUsd: number;
  liquidity: number;
  fdvUsd: number;
  marketCapUsd: number;
  priceChange: Record<string, number>;
  txns24h: { buys: number; sells: number; buyers: number; sellers: number };
  createdAt?: string;
}

export interface WalletTradeSummary {
  tokenAddress: string;
  tokenSymbol: string;
  tokenName: string;
  chain: ChainId;
  buyCount: number;
  sellCount: number;
  totalBoughtUsd: number;
  totalSoldUsd: number;
  avgBuyPrice: number;
  currentPrice: number;
  realizedPnl: number;
  unrealizedPnl: number;
  realizedRoi: number;
  holdingTokens: number;
  holdingValueUsd: number;
  isProfitable: boolean;
  trades: RealTrade[];
  firstTradeAt: string;
  lastTradeAt: string;
}

export interface WalletProfile {
  address: string;
  chain: ChainId;
  tags: string[];
  totalRealizedPnl: number;
  totalUnrealizedPnl: number;
  winRate: number;
  totalTrades: number;
  totalBuyVolume: number;
  totalSellVolume: number;
  uniqueTokens: number;
  chainPnl: {
    chain: ChainId;
    realizedPnl: number;
    unrealizedPnl: number;
    totalPnl: number;
    winRate: number;
    tokensTraded: number;
  }[];
}

export interface TokenTraderInfo {
  walletAddress: string;
  buyCount: number;
  sellCount: number;
  totalBoughtUsd: number;
  totalSoldUsd: number;
  netUsd: number;
  avgBuyPrice: number;
  minBuyUsd: number;
  maxBuyUsd: number;
  minSellUsd: number;
  maxSellUsd: number;
  realizedPnl: number;
  unrealizedPnl: number;
  realizedRoi: number;
  totalTrades: number;
  tags: string[]; // wallet classification
  firstTradeAt: string;
  lastTradeAt: string;
}

// ══════════════════════════════════════════
// GeckoTerminal: POOL TRADES
// ══════════════════════════════════════════

/** Fetch recent trades for a pool from GeckoTerminal */
export async function fetchPoolTrades(
  chain: ChainId,
  poolAddress: string,
): Promise<RealTrade[]> {
  const ck = `pool-trades:${chain}:${poolAddress}`;
  const c = cached<RealTrade[]>(ck);
  if (c) return c;

  const network = GECKO_NETWORK[chain];
  const data = await safeFetch(
    `https://api.geckoterminal.com/api/v2/networks/${network}/pools/${poolAddress}/trades`
  );
  if (!data?.data) return setC(ck, []);

  const trades: RealTrade[] = data.data.map((t: any) => {
    const a = t.attributes;
    const isBuy = a.kind === "buy";
    // For buy trades (e.g. ETH→PEPE): the target token is the "to" token,
    // so its per-unit USD price is price_to_in_usd.
    // For sell trades (e.g. PEPE→ETH): the target token is the "from" token,
    // so its per-unit USD price is price_from_in_usd.
    const tokenPriceUsd = isBuy
      ? (parseFloat(a.price_to_in_usd) || 0)
      : (parseFloat(a.price_from_in_usd) || 0);
    return {
      txHash: a.tx_hash || "",
      walletAddress: a.tx_from_address || "",
      kind: isBuy ? "buy" : "sell",
      fromTokenAmount: a.from_token_amount || "0",
      toTokenAmount: a.to_token_amount || "0",
      fromTokenAddress: a.from_token_address || "",
      toTokenAddress: a.to_token_address || "",
      priceUsd: tokenPriceUsd,
      volumeUsd: parseFloat(a.volume_in_usd) || 0,
      timestamp: a.block_timestamp || new Date().toISOString(),
      blockNumber: a.block_number || 0,
    };
  });

  return setC(ck, trades);
}

// ══════════════════════════════════════════
// GeckoTerminal: TOKEN INFO + POOLS
// ══════════════════════════════════════════

/** Get token info from GeckoTerminal */
export async function fetchTokenInfo(
  chain: ChainId,
  tokenAddress: string,
): Promise<RealTokenInfo | null> {
  const ck = `token-info:${chain}:${tokenAddress}`;
  const c = cached<RealTokenInfo | null>(ck);
  if (c !== null) return c;

  const network = GECKO_NETWORK[chain];
  const data = await safeFetch(
    `https://api.geckoterminal.com/api/v2/networks/${network}/tokens/${tokenAddress}?include=top_pools`
  );

  if (!data?.data) return setC(ck, null);
  const attrs = data.data.attributes;
  const topPool = data.data.relationships?.top_pools?.data?.[0];

  // Get pool details for txns
  let txns24h = { buys: 0, sells: 0, buyers: 0, sellers: 0 };
  let liquidity = 0;
  let topPoolAddress = topPool?.id?.split("_")[1] || "";
  let topPoolName = "";

  if (topPool && data.included?.length > 0) {
    const poolData = data.included[0]?.attributes;
    if (poolData) {
      txns24h = poolData.transactions?.h24 || txns24h;
      liquidity = parseFloat(poolData.reserve_in_usd) || 0;
      topPoolName = poolData.name || "";
    }
  }

  const info: RealTokenInfo = {
    address: attrs.address,
    name: attrs.name || "Unknown",
    symbol: attrs.symbol || "???",
    chain,
    imageUrl: attrs.image_url || undefined,
    priceUsd: parseFloat(attrs.price_usd) || 0,
    fdvUsd: parseFloat(attrs.fdv_usd) || 0,
    marketCapUsd: parseFloat(attrs.market_cap_usd) || 0,
    totalSupply: attrs.total_supply || "0",
    volume24hUsd: parseFloat(attrs.volume_usd?.h24) || 0,
    priceChange: { m5: 0, m15: 0, h1: 0, h6: 0, h24: 0 },
    topPoolAddress,
    topPoolName,
    liquidity,
    txns24h,
  };

  return setC(ck, info);
}

/** Get top pools for a token */
export async function fetchTokenPools(
  chain: ChainId,
  tokenAddress: string,
  page = 1,
): Promise<RealPoolInfo[]> {
  const ck = `token-pools:${chain}:${tokenAddress}:${page}`;
  const c = cached<RealPoolInfo[]>(ck);
  if (c) return c;

  const network = GECKO_NETWORK[chain];
  const data = await safeFetch(
    `https://api.geckoterminal.com/api/v2/networks/${network}/tokens/${tokenAddress}/pools?page=${page}`
  );

  if (!data?.data) return setC(ck, []);

  const pools: RealPoolInfo[] = data.data.map((p: any) => {
    const a = p.attributes;
    const baseTokenId = p.relationships?.base_token?.data?.id || "";
    const quoteTokenId = p.relationships?.quote_token?.data?.id || "";

    return {
      address: a.address || "",
      name: a.name || "",
      chain,
      baseTokenAddress: baseTokenId.split("_")[1] || "",
      baseTokenSymbol: (a.name || "").split(" / ")[0] || "",
      baseTokenName: (a.name || "").split(" / ")[0] || "",
      quoteTokenAddress: quoteTokenId.split("_")[1] || "",
      quoteTokenSymbol: (a.name || "").split(" / ")[1] || "",
      priceUsd: parseFloat(a.base_token_price_usd) || 0,
      volume24hUsd: parseFloat(a.volume_usd?.h24) || 0,
      liquidity: parseFloat(a.reserve_in_usd) || 0,
      fdvUsd: parseFloat(a.fdv_usd) || 0,
      marketCapUsd: parseFloat(a.market_cap_usd) || 0,
      priceChange: {
        m5: parseFloat(a.price_change_percentage?.m5) || 0,
        m15: parseFloat(a.price_change_percentage?.m15) || 0,
        h1: parseFloat(a.price_change_percentage?.h1) || 0,
        h6: parseFloat(a.price_change_percentage?.h6) || 0,
        h24: parseFloat(a.price_change_percentage?.h24) || 0,
      },
      txns24h: a.transactions?.h24 || { buys: 0, sells: 0, buyers: 0, sellers: 0 },
      createdAt: a.pool_created_at || undefined,
    };
  });

  return setC(ck, pools);
}

// ══════════════════════════════════════════
// TOKEN TOP TRADERS (from pool trades)
// ══════════════════════════════════════════

/**
 * Get top traders for a token by fetching trades from its top pools.
 * Aggregates buy/sell data per wallet address, computes PnL, ROI, classifies wallets.
 * 
 * @param poolAddressesFromDex - Pool addresses from DexScreener (avoids extra GeckoTerminal calls)
 */
export async function fetchTokenTopTraders(
  chain: ChainId,
  tokenAddress: string,
  poolAddressesFromDex?: string[],
): Promise<TokenTraderInfo[]> {
  const ck = `top-traders:${chain}:${tokenAddress}`;
  const c = cached<TokenTraderInfo[]>(ck);
  if (c) return c;

  console.log(`[TopTraders] Starting for ${chain}:${tokenAddress}`);

  // Use pool addresses from DexScreener if provided, otherwise fall back to GeckoTerminal
  let poolAddresses: string[] = [];
  let currentPrice = 0;

  if (poolAddressesFromDex && poolAddressesFromDex.length > 0) {
    poolAddresses = poolAddressesFromDex.slice(0, 3);
    console.log(`[TopTraders] Using ${poolAddresses.length} pool addresses from DexScreener`);
  } else {
    // Fallback: get pools from GeckoTerminal
    const pools = await fetchTokenPools(chain, tokenAddress);
    console.log(`[TopTraders] Fallback: Found ${pools.length} pools from GeckoTerminal`);
    if (pools.length === 0) return setC(ck, []);
    poolAddresses = pools.slice(0, 3).map(p => p.address);
    currentPrice = pools[0]?.priceUsd || 0;
  }

  if (poolAddresses.length === 0) return setC(ck, []);

  // Fetch trades sequentially with small delays to avoid 429
  const allTrades: RealTrade[] = [];
  for (let i = 0; i < poolAddresses.length; i++) {
    if (i > 0) await delay(600);
    console.log(`[TopTraders] Fetching trades for pool ${i}: ${poolAddresses[i]}`);
    const trades = await fetchPoolTrades(chain, poolAddresses[i]);
    allTrades.push(...trades);
  }
  console.log(`[TopTraders] Total trades fetched: ${allTrades.length}`);

  // Get current token price for unrealized PnL (from most recent trade or pool data)
  if (currentPrice === 0 && allTrades.length > 0) {
    // Use price from the most recent trade
    const sortedByTime = [...allTrades].sort((a, b) => 
      new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
    currentPrice = sortedByTime[0]?.priceUsd || 0;
  }

  // Aggregate by wallet and compute FIFO PnL
  const walletMap = new Map<string, {
    walletAddress: string;
    buys: { amount: number; priceUsd: number; volumeUsd: number }[];
    sells: { amount: number; priceUsd: number; volumeUsd: number }[];
    firstTradeAt: string;
    lastTradeAt: string;
  }>();

  for (const t of allTrades) {
    if (!t.walletAddress) continue;
    const addr = t.walletAddress;
    const existing = walletMap.get(addr) || {
      walletAddress: addr,
      buys: [],
      sells: [],
      firstTradeAt: t.timestamp,
      lastTradeAt: t.timestamp,
    };

    const amount = t.kind === "buy"
      ? parseFloat(t.toTokenAmount) || 0
      : parseFloat(t.fromTokenAmount) || 0;

    if (t.kind === "buy") {
      existing.buys.push({ amount, priceUsd: t.priceUsd, volumeUsd: t.volumeUsd });
    } else {
      existing.sells.push({ amount, priceUsd: t.priceUsd, volumeUsd: t.volumeUsd });
    }

    if (t.timestamp < existing.firstTradeAt) existing.firstTradeAt = t.timestamp;
    if (t.timestamp > existing.lastTradeAt) existing.lastTradeAt = t.timestamp;

    walletMap.set(addr, existing);
  }

  // Compute PnL using FIFO method
  const traders: TokenTraderInfo[] = Array.from(walletMap.values()).map((w) => {
    const totalBoughtUsd = w.buys.reduce((s, b) => s + b.volumeUsd, 0);
    const totalSoldUsd = w.sells.reduce((s, s2) => s + s2.volumeUsd, 0);
    const buyCount = w.buys.length;
    const sellCount = w.sells.length;

    // FIFO PnL
    const buyQueue = w.buys.map(b => ({ ...b }));
    let realizedPnl = 0;
    let costBasisSold = 0;

    for (const sell of w.sells) {
      let remainingToSell = sell.amount;
      const sellPrice = sell.volumeUsd / (sell.amount || 1);
      while (remainingToSell > 0 && buyQueue.length > 0) {
        const firstBuy = buyQueue[0];
        const buyPrice = firstBuy.volumeUsd / (firstBuy.amount || 1);
        const matched = Math.min(remainingToSell, firstBuy.amount);
        realizedPnl += matched * (sellPrice - buyPrice);
        costBasisSold += matched * buyPrice;
        firstBuy.amount -= matched;
        remainingToSell -= matched;
        if (firstBuy.amount <= 0.000001) buyQueue.shift();
      }
    }

    // Remaining holdings for unrealized PnL
    const remainingTokens = buyQueue.reduce((s, b) => s + b.amount, 0);
    const remainingCost = buyQueue.reduce((s, b) => {
      const price = b.volumeUsd / (b.amount || 1);
      return s + b.amount * price;
    }, 0);
    const unrealizedPnl = remainingTokens * currentPrice - remainingCost;

    // ROI
    const realizedRoi = costBasisSold > 0 ? realizedPnl / costBasisSold : 0;

    // Avg buy price
    const totalBoughtTokens = w.buys.reduce((s, b) => s + b.amount, 0);
    const avgBuyPrice = totalBoughtTokens > 0 ? totalBoughtUsd / totalBoughtTokens : 0;

    // Min/Max
    const buyVols = w.buys.map(b => b.volumeUsd).filter(v => v > 0);
    const sellVols = w.sells.map(s => s.volumeUsd).filter(v => v > 0);
    const minBuyUsd = buyVols.length > 0 ? Math.min(...buyVols) : 0;
    const maxBuyUsd = buyVols.length > 0 ? Math.max(...buyVols) : 0;
    const minSellUsd = sellVols.length > 0 ? Math.min(...sellVols) : 0;
    const maxSellUsd = sellVols.length > 0 ? Math.max(...sellVols) : 0;

    // Classify wallet based on relative activity within pool trade data
    const totalVolume = totalBoughtUsd + totalSoldUsd;
    const totalPnl = realizedPnl + unrealizedPnl;
    const winRate = sellCount > 0 && realizedPnl > 0 ? Math.min(0.95, 0.5 + (realizedRoi * 0.5)) : (buyCount > 0 ? 0.35 : 0.3);
    const tags: string[] = [];

    // Whale: top volume traders (>= $5K total in recent pool trades)
    if (totalVolume >= 5000) tags.push("whale");
    // Smart DEX trader: profitable with multiple trades or high ROI
    if (realizedPnl > 0 && sellCount >= 1 && (buyCount + sellCount) >= 3) tags.push("smart_dex_trader");
    else if (realizedRoi > 0.02 && sellCount >= 1) tags.push("smart_dex_trader");
    else if (totalVolume >= 2000 && sellCount >= 2 && realizedPnl >= 0) tags.push("smart_dex_trader");
    // KOL: high activity with significant volume
    if ((buyCount + sellCount) >= 5 && totalVolume >= 1000) tags.push("kol");

    return {
      walletAddress: w.walletAddress,
      buyCount,
      sellCount,
      totalBoughtUsd,
      totalSoldUsd,
      netUsd: totalBoughtUsd - totalSoldUsd,
      avgBuyPrice,
      minBuyUsd,
      maxBuyUsd,
      minSellUsd,
      maxSellUsd,
      realizedPnl,
      unrealizedPnl,
      realizedRoi,
      totalTrades: buyCount + sellCount,
      tags,
      firstTradeAt: w.firstTradeAt,
      lastTradeAt: w.lastTradeAt,
    };
  });

  // Sort by total volume (most active traders first)
  traders.sort(
    (a, b) => (b.totalBoughtUsd + b.totalSoldUsd) - (a.totalBoughtUsd + a.totalSoldUsd)
  );

  console.log(`[TopTraders] Done. Found ${traders.length} unique traders`);
  return setC(ck, traders);
}

// ══════════════════════════════════════════
// WALLET: find what tokens a wallet traded
// ══════════════════════════════════════════

/**
 * Find what a wallet has traded by looking at trending/top pool trades.
 * We check multiple trending pools for this wallet's address in the trades.
 * Computes FIFO PnL per token, win rate, wallet classification.
 */
export async function fetchWalletActivity(
  walletAddress: string,
  chain: ChainId = "ethereum",
  refTokenAddress?: string,
): Promise<{
  trades: RealTrade[];
  tokenSummaries: WalletTradeSummary[];
  profile: WalletProfile;
}> {
  const ck = `wallet-activity:${chain}:${walletAddress}:${refTokenAddress || ""}`;
  const c = cached<{ trades: RealTrade[]; tokenSummaries: WalletTradeSummary[]; profile: WalletProfile }>(ck);
  if (c) return c;

  const network = GECKO_NETWORK[chain];
  // Solana addresses are base58 (case-sensitive), EVM addresses are hex (case-insensitive)
  const isCaseSensitive = chain === "solana";
  const normalizeAddr = (a: string) => isCaseSensitive ? a : a.toLowerCase();
  const walletNorm = normalizeAddr(walletAddress);

  const allTrades: RealTrade[] = [];

  // Collect pool addresses to scan (avoid duplicates)
  const poolsToScan = new Set<string>();

  // Use DexScreener for pool discovery (300rpm, more reliable than GeckoTerminal 30rpm)
  const dexChain = DEXSCREENER_CHAIN[chain];
  const searchData = await safeFetch(
    `https://api.dexscreener.com/latest/dex/search?q=${dexChain}+trending`
  );
  const searchPairs = (searchData?.pairs || []).filter((p: any) => p.chainId === dexChain);
  searchPairs.slice(0, 8).forEach((p: any) => {
    if (p.pairAddress) poolsToScan.add(p.pairAddress);
  });

  // If referrer token provided, add its pools first (most likely to have this wallet)
  if (refTokenAddress) {
    const refPools = await fetchDexScreenerTokenPools(chain, refTokenAddress);
    refPools.slice(0, 3).forEach((p: any) => {
      if (p.pairAddress) poolsToScan.add(p.pairAddress);
    });
  }

  // Scan pools for this wallet's trades (with rate limit)
  const poolArray = Array.from(poolsToScan);
  for (let i = 0; i < poolArray.length; i++) {
    if (i > 0) await delay(600);
    const trades = await fetchPoolTrades(chain, poolArray[i]);
    const walletTrades = trades.filter(
      (t) => normalizeAddr(t.walletAddress) === walletNorm
    );
    allTrades.push(...walletTrades);
  }

  // Deduplicate trades by txHash
  const seen = new Set<string>();
  const dedupedTrades: RealTrade[] = [];
  for (const t of allTrades) {
    const key = `${t.txHash}:${t.kind}:${t.volumeUsd}`;
    if (!seen.has(key)) {
      seen.add(key);
      dedupedTrades.push(t);
    }
  }
  const uniqueTrades = dedupedTrades;

  // Build token summaries with FIFO PnL
  const tokenMap = new Map<string, {
    tokenAddress: string;
    tokenSymbol: string;
    tokenName: string;
    buys: { amount: number; pricePerToken: number; volumeUsd: number }[];
    sells: { amount: number; pricePerToken: number; volumeUsd: number }[];
    trades: RealTrade[];
    firstTradeAt: string;
    lastTradeAt: string;
    lastPrice: number;
  }>();

  for (const t of uniqueTrades) {
    const tokenAddr = t.kind === "buy" ? t.toTokenAddress : t.fromTokenAddress;
    const key = tokenAddr.toLowerCase();
    const existing = tokenMap.get(key) || {
      tokenAddress: tokenAddr,
      tokenSymbol: "",
      tokenName: "",
      buys: [],
      sells: [],
      trades: [],
      firstTradeAt: t.timestamp,
      lastTradeAt: t.timestamp,
      lastPrice: t.priceUsd,
    };

    const amount = t.kind === "buy"
      ? parseFloat(t.toTokenAmount) || 0
      : parseFloat(t.fromTokenAmount) || 0;
    const pricePerToken = amount > 0 ? t.volumeUsd / amount : t.priceUsd;

    if (t.kind === "buy") {
      existing.buys.push({ amount, pricePerToken, volumeUsd: t.volumeUsd });
    } else {
      existing.sells.push({ amount, pricePerToken, volumeUsd: t.volumeUsd });
    }

    existing.trades.push(t);
    existing.lastPrice = t.priceUsd || existing.lastPrice;
    if (t.timestamp < existing.firstTradeAt) existing.firstTradeAt = t.timestamp;
    if (t.timestamp > existing.lastTradeAt) existing.lastTradeAt = t.timestamp;

    tokenMap.set(key, existing);
  }

  // Compute PnL per token using FIFO
  const tokenSummaries: WalletTradeSummary[] = Array.from(tokenMap.values()).map((ts) => {
    const totalBoughtUsd = ts.buys.reduce((s, b) => s + b.volumeUsd, 0);
    const totalSoldUsd = ts.sells.reduce((s, sl) => s + sl.volumeUsd, 0);
    const totalBoughtTokens = ts.buys.reduce((s, b) => s + b.amount, 0);
    const avgBuyPrice = totalBoughtTokens > 0 ? totalBoughtUsd / totalBoughtTokens : 0;

    // FIFO PnL
    const buyQueue = ts.buys.map(b => ({ ...b }));
    let realizedPnl = 0;
    let costBasisSold = 0;

    for (const sell of ts.sells) {
      let remainingToSell = sell.amount;
      const sellPrice = sell.pricePerToken;
      while (remainingToSell > 0 && buyQueue.length > 0) {
        const firstBuy = buyQueue[0];
        const matched = Math.min(remainingToSell, firstBuy.amount);
        realizedPnl += matched * (sellPrice - firstBuy.pricePerToken);
        costBasisSold += matched * firstBuy.pricePerToken;
        firstBuy.amount -= matched;
        remainingToSell -= matched;
        if (firstBuy.amount <= 0.000001) buyQueue.shift();
      }
    }

    const holdingTokens = buyQueue.reduce((s, b) => s + b.amount, 0);
    const holdingCost = buyQueue.reduce((s, b) => s + b.amount * b.pricePerToken, 0);
    const currentPrice = ts.lastPrice;
    const holdingValueUsd = holdingTokens * currentPrice;
    const unrealizedPnl = holdingValueUsd - holdingCost;
    const realizedRoi = costBasisSold > 0 ? realizedPnl / costBasisSold : 0;
    const isProfitable = (realizedPnl + unrealizedPnl) > 0;

    return {
      tokenAddress: ts.tokenAddress,
      tokenSymbol: ts.tokenSymbol,
      tokenName: ts.tokenName,
      chain,
      buyCount: ts.buys.length,
      sellCount: ts.sells.length,
      totalBoughtUsd,
      totalSoldUsd,
      avgBuyPrice,
      currentPrice,
      realizedPnl,
      unrealizedPnl,
      realizedRoi,
      holdingTokens,
      holdingValueUsd,
      isProfitable,
      trades: ts.trades,
      firstTradeAt: ts.firstTradeAt,
      lastTradeAt: ts.lastTradeAt,
    };
  });

  // Compute wallet profile
  const totalRealizedPnl = tokenSummaries.reduce((s, t) => s + t.realizedPnl, 0);
  const totalUnrealizedPnl = tokenSummaries.reduce((s, t) => s + t.unrealizedPnl, 0);
  const profitableTokens = tokenSummaries.filter(t => t.isProfitable).length;
  const winRate = tokenSummaries.length > 0 ? profitableTokens / tokenSummaries.length : 0;
  const totalBuyVolume = uniqueTrades.filter(t => t.kind === "buy").reduce((s, t) => s + t.volumeUsd, 0);
  const totalSellVolume = uniqueTrades.filter(t => t.kind === "sell").reduce((s, t) => s + t.volumeUsd, 0);

  // Classify wallet based on observable on-chain activity
  const tags: string[] = [];
  const totalVolume = totalBuyVolume + totalSellVolume;
  if (totalVolume >= 5000) tags.push("whale");
  if (winRate >= 0.35 && totalRealizedPnl > 0 && tokenSummaries.length >= 2) {
    tags.push("smart_dex_trader");
  } else if (totalVolume >= 2000 && profitableTokens >= 1) {
    tags.push("smart_dex_trader");
  }
  if (uniqueTrades.length >= 8 && totalVolume >= 1000) tags.push("kol");

  const profile: WalletProfile = {
    address: walletAddress,
    chain,
    tags,
    totalRealizedPnl,
    totalUnrealizedPnl,
    winRate,
    totalTrades: uniqueTrades.length,
    totalBuyVolume,
    totalSellVolume,
    uniqueTokens: tokenSummaries.length,
    chainPnl: [{
      chain,
      realizedPnl: totalRealizedPnl,
      unrealizedPnl: totalUnrealizedPnl,
      totalPnl: totalRealizedPnl + totalUnrealizedPnl,
      winRate,
      tokensTraded: tokenSummaries.length,
    }],
  };

  return setC(ck, { trades: uniqueTrades, tokenSummaries, profile });
}

// ══════════════════════════════════════════
// INSIDER FEED: Real trades from trending pools
// ══════════════════════════════════════════

/**
 * Get real recent trades from trending pools.
 * Uses DexScreener for pool discovery (300rpm), GeckoTerminal only for trade data.
 */
export async function fetchInsiderFeed(
  chain: ChainId,
  minVolumeUsd = 500,
): Promise<InsiderActivity[]> {
  const ck = `insider-feed:${chain}:${minVolumeUsd}`;
  const c = cached<InsiderActivity[]>(ck);
  if (c) return c;

  const dexChain = DEXSCREENER_CHAIN[chain];

  // Get trending tokens from DexScreener (fast, 300rpm)
  const searchData = await safeFetch(
    `https://api.dexscreener.com/latest/dex/search?q=${dexChain}+trending`
  );

  const pairs = (searchData?.pairs || []).filter((p: any) => p.chainId === dexChain);
  if (pairs.length === 0) return setC(ck, []);

  const activities: InsiderActivity[] = [];
  const topPairs = pairs.slice(0, 4); // Limit to 4 pools to stay within rate limits

  for (let i = 0; i < topPairs.length; i++) {
    if (i > 0) await delay(800);
    const pair = topPairs[i];
    const poolAddress = pair.pairAddress;
    if (!poolAddress) continue;

    const tokenSymbol = pair.baseToken?.symbol || "???";
    const tokenAddress = pair.baseToken?.address || "";

    const trades = await fetchPoolTrades(chain, poolAddress);

    for (const trade of trades) {
      if (trade.volumeUsd < minVolumeUsd) continue;

      // Classify wallet based on trade size
      let tag: WalletTag = "all";
      if (trade.volumeUsd > 5000) tag = "whale";
      else if (trade.volumeUsd > 1000) tag = "smart_dex_trader";
      else if (trade.volumeUsd > 500) tag = "kol";

      if (tag === "all") continue;

      activities.push({
        wallet: trade.walletAddress,
        walletTag: tag,
        token: tokenAddress,
        tokenSymbol,
        chain,
        action: trade.kind,
        amount: trade.volumeUsd / (trade.priceUsd || 1),
        valueUsd: trade.volumeUsd,
        timestamp: trade.timestamp,
        txHash: trade.txHash,
      });
    }
  }

  // Sort by timestamp (most recent first)
  activities.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  return setC(ck, activities.slice(0, 50));
}

// ══════════════════════════════════════════
// SMART MONEY: Real trending token data
// ══════════════════════════════════════════

export interface SmartMoneyToken {
  address: string;
  symbol: string;
  name: string;
  chain: ChainId;
  priceUsd: number;
  volume24h: number;
  liquidity: number;
  marketCap: number;
  fdv: number;
  priceChange24h: number;
  priceChange1h: number;
  buys24h: number;
  sells24h: number;
  buyers24h: number;
  sellers24h: number;
  imageUrl?: string;
  poolAddress: string;
  poolName: string;
  createdAt?: string;
}

/** Fetch smart money trending data using DexScreener (300rpm, reliable) */
export async function fetchSmartMoneyTokens(
  chain: ChainId,
): Promise<SmartMoneyToken[]> {
  const ck = `smart-money:${chain}`;
  const c = cached<SmartMoneyToken[]>(ck);
  if (c) return c;

  const dexChain = DEXSCREENER_CHAIN[chain];

  // Use DexScreener token-pairs search for popular tokens on this chain
  // Fetch boosted tokens first (tokens paying for visibility = likely active)
  const [boostData, searchData] = await Promise.all([
    safeFetch(`https://api.dexscreener.com/token-boosts/top/v1`),
    safeFetch(`https://api.dexscreener.com/latest/dex/search?q=${dexChain}+trending`),
  ]);

  const tokens: SmartMoneyToken[] = [];
  const seen = new Set<string>();

  // Process boosted tokens for this chain
  const boostTokens = Array.isArray(boostData) ? boostData : [];
  const chainBoosts = boostTokens.filter((b: any) => b.chainId === dexChain);
  
  // Fetch detailed pair data for boosted tokens (batch up to 30)
  if (chainBoosts.length > 0) {
    const addresses = chainBoosts.slice(0, 20).map((b: any) => b.tokenAddress).filter(Boolean);
    if (addresses.length > 0) {
      const pairData = await safeFetch(
        `https://api.dexscreener.com/tokens/v1/${dexChain}/${addresses.join(',')}`
      );
      if (Array.isArray(pairData)) {
        for (const pair of pairData) {
          const addr = pair.baseToken?.address || "";
          if (!addr || seen.has(addr.toLowerCase())) continue;
          seen.add(addr.toLowerCase());
          
          tokens.push({
            address: addr,
            symbol: pair.baseToken?.symbol || "???",
            name: pair.baseToken?.name || pair.baseToken?.symbol || "???",
            chain,
            priceUsd: parseFloat(pair.priceUsd) || 0,
            volume24h: pair.volume?.h24 || 0,
            liquidity: pair.liquidity?.usd || 0,
            marketCap: pair.marketCap || 0,
            fdv: pair.fdv || 0,
            priceChange24h: pair.priceChange?.h24 || 0,
            priceChange1h: pair.priceChange?.h1 || 0,
            buys24h: pair.txns?.h24?.buys || 0,
            sells24h: pair.txns?.h24?.sells || 0,
            buyers24h: 0,
            sellers24h: 0,
            poolAddress: pair.pairAddress || "",
            poolName: `${pair.baseToken?.symbol || '?'} / ${pair.quoteToken?.symbol || '?'}`,
            createdAt: pair.pairCreatedAt ? new Date(pair.pairCreatedAt).toISOString() : undefined,
          });
        }
      }
    }
  }

  // Also process search results
  const searchPairs = searchData?.pairs || [];
  for (const pair of searchPairs) {
    if (pair.chainId !== dexChain) continue;
    const addr = pair.baseToken?.address || "";
    if (!addr || seen.has(addr.toLowerCase())) continue;
    seen.add(addr.toLowerCase());

    tokens.push({
      address: addr,
      symbol: pair.baseToken?.symbol || "???",
      name: pair.baseToken?.name || pair.baseToken?.symbol || "???",
      chain,
      priceUsd: parseFloat(pair.priceUsd) || 0,
      volume24h: pair.volume?.h24 || 0,
      liquidity: pair.liquidity?.usd || 0,
      marketCap: pair.marketCap || 0,
      fdv: pair.fdv || 0,
      priceChange24h: pair.priceChange?.h24 || 0,
      priceChange1h: pair.priceChange?.h1 || 0,
      buys24h: pair.txns?.h24?.buys || 0,
      sells24h: pair.txns?.h24?.sells || 0,
      buyers24h: 0,
      sellers24h: 0,
      poolAddress: pair.pairAddress || "",
      poolName: `${pair.baseToken?.symbol || '?'} / ${pair.quoteToken?.symbol || '?'}`,
      createdAt: pair.pairCreatedAt ? new Date(pair.pairCreatedAt).toISOString() : undefined,
    });
  }

  // Sort by volume
  tokens.sort((a, b) => b.volume24h - a.volume24h);

  return setC(ck, tokens);
}

// ══════════════════════════════════════════
// DexScreener: Token detail enrichment
// ══════════════════════════════════════════

export async function fetchDexScreenerToken(
  chain: ChainId,
  tokenAddress: string,
): Promise<any | null> {
  const ck = `dex-token:${chain}:${tokenAddress}`;
  const c = cached<any>(ck);
  if (c) return c;

  const dexChain = DEXSCREENER_CHAIN[chain];
  const data = await safeFetch(
    `https://api.dexscreener.com/tokens/v1/${dexChain}/${tokenAddress}`
  );
  if (!Array.isArray(data) || data.length === 0) return setC(ck, null);
  // Return pair with highest volume
  const result = data.sort((a: any, b: any) => (b.volume?.h24 || 0) - (a.volume?.h24 || 0))[0];
  return setC(ck, result);
}

/** Get all pools for a token from DexScreener (300rpm, much faster than GeckoTerminal) */
export async function fetchDexScreenerTokenPools(
  chain: ChainId,
  tokenAddress: string,
): Promise<any[]> {
  const ck = `dex-pools:${chain}:${tokenAddress}`;
  const c = cached<any[]>(ck);
  if (c) return c;

  const dexChain = DEXSCREENER_CHAIN[chain];
  const data = await safeFetch(
    `https://api.dexscreener.com/token-pairs/v1/${dexChain}/${tokenAddress}`
  );
  if (!Array.isArray(data)) return setC(ck, []);
  // Sort by volume descending
  const sorted = data.sort((a: any, b: any) => (b.volume?.h24 || 0) - (a.volume?.h24 || 0));
  return setC(ck, sorted);
}
