/**
 * Blockscout Service - Free on-chain transaction history
 * Uses Blockscout open-source block explorer APIs (no API key needed)
 * to fetch real DEX trade history for any EVM wallet.
 *
 * Approach:
 * 1. Fetch ERC-20 token transfers for the wallet (with pagination)
 * 2. Fetch internal transactions (ETH movements in swaps)
 * 3. Group by tx_hash → identify DEX swaps
 * 4. Group swaps by token → compute realized PnL per token
 * 5. Take 50 most recent unique tokens → compute winrate
 */

import { ChainId } from "@/types";

// ── Blockscout base URLs per chain ──
const BLOCKSCOUT_URLS: Partial<Record<ChainId, string>> = {
  ethereum: "https://eth.blockscout.com",
  base: "https://base.blockscout.com",
  arbitrum: "https://arbitrum.blockscout.com",
  optimism: "https://optimism.blockscout.com",
  polygon: "https://polygon.blockscout.com",
  // BNB and Avalanche don't have official Blockscout instances
};

// ── Types ──

export interface BlockscoutTokenTransfer {
  transaction_hash: string;
  timestamp: string;
  block_number: number;
  from: { hash: string; name?: string };
  to: { hash: string; name?: string };
  token: {
    address_hash: string;
    name: string;
    symbol: string;
    decimals: string;
    exchange_rate: string | null;
  };
  total: { value: string; decimals: string };
  method: string | null;
}

export interface BlockscoutInternalTx {
  transaction_hash: string;
  from: { hash: string };
  to: { hash: string };
  value: string;
  type: string;
}

export interface DexSwap {
  txHash: string;
  timestamp: string;
  blockNumber: number;
  // What the wallet received
  tokenIn?: {
    address: string;
    symbol: string;
    name: string;
    amount: number;
    usdValue: number;
    pricePerToken: number;
  };
  // What the wallet sent
  tokenOut?: {
    address: string;
    symbol: string;
    name: string;
    amount: number;
    usdValue: number;
    pricePerToken: number;
  };
  ethIn: number; // ETH received
  ethOut: number; // ETH sent
  // Derived
  swapType: "buy" | "sell" | "swap";
  primaryToken: {
    address: string;
    symbol: string;
    name: string;
  };
  volumeUsd: number;
}

export interface TokenTradeHistory {
  tokenAddress: string;
  tokenSymbol: string;
  tokenName: string;
  chain: ChainId;
  buys: { amount: number; pricePerToken: number; volumeUsd: number; timestamp: string; txHash: string }[];
  sells: { amount: number; pricePerToken: number; volumeUsd: number; timestamp: string; txHash: string }[];
  firstTradeAt: string;
  lastTradeAt: string;
  // Computed
  totalBoughtUsd: number;
  totalSoldUsd: number;
  avgBuyPrice: number;
  realizedPnl: number;
  unrealizedPnl: number;
  realizedRoi: number;
  holdingTokens: number;
  holdingValueUsd: number;
  currentPrice: number;
  isProfitable: boolean; // realized + unrealized > 0
}

export interface WalletHistoryResult {
  address: string;
  chain: ChainId;
  tokenHistories: TokenTradeHistory[];
  totalSwaps: number;
  totalTokensTraded: number;
  winRate: number; // based on top 50 most recent tokens
  totalRealizedPnl: number;
  totalUnrealizedPnl: number;
  totalBuyVolume: number;
  totalSellVolume: number;
  available: boolean;
}

// ── Native token addresses (treated as "stablebase" for swap detection) ──
const NATIVE_WRAPPERS: Record<string, Set<string>> = {
  ethereum: new Set([
    "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2", // WETH
  ]),
  base: new Set([
    "0x4200000000000000000000000000000000000006", // WETH on Base
  ]),
  arbitrum: new Set([
    "0x82af49447d8a07e3bd95bd0d56f35241523fbab1", // WETH on Arbitrum
  ]),
  optimism: new Set([
    "0x4200000000000000000000000000000000000006", // WETH on Optimism
  ]),
  polygon: new Set([
    "0x0d500b1d8e8ef31e21c99d1db9a6444d3adf1270", // WMATIC
    "0x7ceb23fd6bc0add59e62ac25578270cff1b9f619", // WETH on Polygon
  ]),
};

const STABLECOINS = new Set([
  "usdt", "usdc", "dai", "busd", "tusd", "usdp", "usdd", "frax",
  "gusd", "lusd", "susd", "eurs", "mim", "fei", "ust",
]);

function isStableOrNative(symbol: string, address: string, chain: ChainId): boolean {
  if (STABLECOINS.has(symbol.toLowerCase())) return true;
  if (symbol.toLowerCase() === "eth" || symbol.toLowerCase() === "weth") return true;
  if (symbol.toLowerCase() === "matic" || symbol.toLowerCase() === "wmatic") return true;
  const wrappers = NATIVE_WRAPPERS[chain];
  if (wrappers && wrappers.has(address.toLowerCase())) return true;
  return false;
}

// ── Cache ──
interface CacheEntry<T> { data: T; ts: number }
const bsCache = new Map<string, CacheEntry<unknown>>();
const BS_TTL = 300_000; // 5 min cache for wallet history

function cached<T>(key: string): T | null {
  const e = bsCache.get(key);
  if (e && Date.now() - e.ts < BS_TTL) return e.data as T;
  return null;
}
function setC<T>(key: string, d: T): T {
  bsCache.set(key, { data: d, ts: Date.now() });
  return d;
}

// ── Fetch helpers ──
async function bsFetch(url: string, timeoutMs = 15000): Promise<any | null> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    const r = await fetch(url, {
      signal: ctrl.signal,
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    clearTimeout(t);
    if (!r.ok) {
      console.warn(`[Blockscout] HTTP ${r.status} for ${url.substring(0, 80)}`);
      return null;
    }
    return await r.json();
  } catch (err: any) {
    console.warn(`[Blockscout] Error: ${err?.message || "unknown"} for ${url.substring(0, 80)}`);
    return null;
  }
}

function delay(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

// ── Get token price from DexScreener (with chain filter & liquidity sort) ──
async function getDexScreenerPrice(
  tokenAddress: string,
  chainId: string,
  fallbackPrice: number,
): Promise<number> {
  try {
    const data = await bsFetch(
      `https://api.dexscreener.com/latest/dex/tokens/${tokenAddress}`,
      5000
    );
    const allPairs = data?.pairs || [];
    // Filter by the correct chain to avoid cross-chain junk pairs
    const chainPairs = allPairs.filter((p: any) => p.chainId === chainId);
    if (chainPairs.length > 0) {
      // Sort by liquidity (highest first) to get the most reliable price
      chainPairs.sort((a: any, b: any) => (b.liquidity?.usd || 0) - (a.liquidity?.usd || 0));
      const price = parseFloat(chainPairs[0]?.priceUsd || "0");
      if (price > 0) return price;
    }
    // If no chain-specific pairs, try all pairs sorted by liquidity
    if (allPairs.length > 0) {
      allPairs.sort((a: any, b: any) => (b.liquidity?.usd || 0) - (a.liquidity?.usd || 0));
      const price = parseFloat(allPairs[0]?.priceUsd || "0");
      if (price > 100) return price; // Only trust high-liq price for ETH-like tokens
    }
  } catch {}
  return fallbackPrice;
}

// ── Get ETH price (cached) ──
let ethPriceCache: { price: number; ts: number } | null = null;
async function getEthPrice(): Promise<number> {
  if (ethPriceCache && Date.now() - ethPriceCache.ts < 300_000) return ethPriceCache.price;

  // Try CoinGecko simple price first (most reliable, free)
  try {
    const data = await bsFetch(
      "https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd",
      5000
    );
    if (data?.ethereum?.usd && data.ethereum.usd > 100) {
      ethPriceCache = { price: data.ethereum.usd, ts: Date.now() };
      return data.ethereum.usd;
    }
  } catch {}

  // Fallback to DexScreener with chain filter
  const price = await getDexScreenerPrice(
    "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2",
    "ethereum",
    0
  );
  if (price > 100) {
    ethPriceCache = { price, ts: Date.now() };
    return price;
  }

  return ethPriceCache?.price || 2500;
}

// ── Native token config per chain ──
interface NativeTokenConfig {
  wrappedAddress: string;
  dexScreenerChainId: string;
  coingeckoId: string;
  fallbackPrice: number;
}

const NATIVE_TOKEN_CONFIGS: Partial<Record<ChainId, NativeTokenConfig>> = {
  ethereum: {
    wrappedAddress: "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2",
    dexScreenerChainId: "ethereum",
    coingeckoId: "ethereum",
    fallbackPrice: 2500,
  },
  base: {
    wrappedAddress: "0x4200000000000000000000000000000000000006",
    dexScreenerChainId: "base",
    coingeckoId: "ethereum",
    fallbackPrice: 2500,
  },
  arbitrum: {
    wrappedAddress: "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1",
    dexScreenerChainId: "arbitrum",
    coingeckoId: "ethereum",
    fallbackPrice: 2500,
  },
  optimism: {
    wrappedAddress: "0x4200000000000000000000000000000000000006",
    dexScreenerChainId: "optimism",
    coingeckoId: "ethereum",
    fallbackPrice: 2500,
  },
  polygon: {
    wrappedAddress: "0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270",
    dexScreenerChainId: "polygon",
    coingeckoId: "matic-network",
    fallbackPrice: 0.5,
  },
};

// Cache native prices per chain
const nativePriceCache = new Map<string, { price: number; ts: number }>();

// ── Get native token price for chain ──
async function getNativePrice(chain: ChainId): Promise<number> {
  const cached = nativePriceCache.get(chain);
  if (cached && Date.now() - cached.ts < 300_000) return cached.price;

  const config = NATIVE_TOKEN_CONFIGS[chain];
  if (!config) return getEthPrice(); // Default to ETH price

  // For ETH-based L2s, just use ETH price
  if (config.coingeckoId === "ethereum" && chain !== "ethereum") {
    const ethPrice = await getEthPrice();
    nativePriceCache.set(chain, { price: ethPrice, ts: Date.now() });
    return ethPrice;
  }

  // Try CoinGecko first
  try {
    const data = await bsFetch(
      `https://api.coingecko.com/api/v3/simple/price?ids=${config.coingeckoId}&vs_currencies=usd`,
      5000
    );
    const price = data?.[config.coingeckoId]?.usd;
    if (price && price > 0) {
      nativePriceCache.set(chain, { price, ts: Date.now() });
      return price;
    }
  } catch {}

  // Fallback to DexScreener
  const price = await getDexScreenerPrice(
    config.wrappedAddress,
    config.dexScreenerChainId,
    config.fallbackPrice
  );
  if (price > 0) {
    nativePriceCache.set(chain, { price, ts: Date.now() });
    return price;
  }

  return config.fallbackPrice;
}

// ═══════════════════════════════════════════
// MAIN: Fetch wallet trade history via Blockscout
// ═══════════════════════════════════════════

export function isBlockscoutSupported(chain: ChainId): boolean {
  return !!BLOCKSCOUT_URLS[chain];
}

/**
 * Fetch full DEX trade history for a wallet using Blockscout.
 * Returns the 50 most recent unique tokens traded, with PnL for each.
 */
export async function fetchWalletTradeHistory(
  walletAddress: string,
  chain: ChainId,
  maxTokens = 50,
): Promise<WalletHistoryResult> {
  const empty: WalletHistoryResult = {
    address: walletAddress,
    chain,
    tokenHistories: [],
    totalSwaps: 0,
    totalTokensTraded: 0,
    winRate: 0,
    totalRealizedPnl: 0,
    totalUnrealizedPnl: 0,
    totalBuyVolume: 0,
    totalSellVolume: 0,
    available: false,
  };

  const baseUrl = BLOCKSCOUT_URLS[chain];
  if (!baseUrl) return empty;

  const ck = `bs-history:${chain}:${walletAddress.toLowerCase()}`;
  const c = cached<WalletHistoryResult>(ck);
  if (c) return c;

  const walletNorm = walletAddress.toLowerCase();

  console.log(`[Blockscout] Fetching trade history for ${walletAddress.substring(0, 10)}... on ${chain}`);

  // Step 1: Fetch token transfers - fetch enough pages to get 50+ unique tokens
  // Blockscout returns ~50 items/page. We need many pages for active traders.
  const allTransfers: BlockscoutTokenTransfer[] = [];
  let nextParams: Record<string, any> | null = null;
  const maxPages = 15; // Up to 750 transfers

  for (let page = 0; page < maxPages; page++) {
    let url = `${baseUrl}/api/v2/addresses/${walletAddress}/token-transfers`;
    if (nextParams) {
      const qs = new URLSearchParams();
      for (const [k, v] of Object.entries(nextParams)) {
        qs.set(k, String(v));
      }
      url += `?${qs.toString()}`;
    }

    const data = await bsFetch(url, 20000);
    if (!data || !data.items) break;

    allTransfers.push(...data.items);
    nextParams = data.next_page_params || null;
    if (!nextParams) break;

    // Small delay between pages
    if (page < maxPages - 1) await delay(250);

    // Smart stop: check how many non-stable tokens we've seen
    // We want tokens that appear in BOTH directions (buy+sell) for PnL
    if (page >= 4) { // Check after 5 pages minimum
      const walletNormCheck = walletNorm;
      const tokenBuys = new Set<string>();
      const tokenSells = new Set<string>();
      for (const tr of allTransfers) {
        const sym = tr.token?.symbol || "";
        const addr = tr.token?.address_hash || "";
        if (isStableOrNative(sym, addr, chain)) continue;
        const key = addr.toLowerCase();
        if (tr.to?.hash?.toLowerCase() === walletNormCheck) tokenBuys.add(key);
        if (tr.from?.hash?.toLowerCase() === walletNormCheck) tokenSells.add(key);
      }
      // Count tokens that have both buy and sell
      let completePairCount = 0;
      tokenBuys.forEach(k => { if (tokenSells.has(k)) completePairCount++; });
      if (completePairCount >= maxTokens) break; // Enough complete token pairs
    }
  }

  if (allTransfers.length === 0) {
    console.log(`[Blockscout] No token transfers found`);
    return setC(ck, empty);
  }

  console.log(`[Blockscout] Got ${allTransfers.length} token transfers`);

  // Collect all tx hashes from token transfers to know which ETH data we need
  const neededTxHashes = new Set<string>();
  for (const t of allTransfers) {
    neededTxHashes.add(t.transaction_hash);
  }

  // Step 2 & 3: Fetch internal txs and regular txs IN PARALLEL
  // Also fetch native token price at the same time
  const [nativePrice, internalsAndTxs] = await Promise.all([
    getNativePrice(chain),
    (async () => {
      // Helper to paginate an endpoint
      async function paginateEndpoint(
        endpoint: string,
        maxPgs: number,
        getHash: (item: any) => string,
      ): Promise<any[]> {
        const all: any[] = [];
        let nextP: Record<string, any> | null = null;
        for (let page = 0; page < maxPgs; page++) {
          let url = `${baseUrl}/api/v2/addresses/${walletAddress}/${endpoint}`;
          if (nextP) {
            const qs = new URLSearchParams();
            for (const [k, v] of Object.entries(nextP)) {
              qs.set(k, String(v));
            }
            url += `?${qs.toString()}`;
          }
          const data = await bsFetch(url, 15000);
          if (!data?.items || data.items.length === 0) break;
          all.push(...data.items);
          nextP = data.next_page_params || null;
          if (!nextP) break;
          // Check coverage - stop when we've covered most needed tx hashes
          const covered = new Set(all.map(getHash));
          const uncovered = Array.from(neededTxHashes).filter((h) => !covered.has(h));
          if (uncovered.length < neededTxHashes.size * 0.15) break; // 85%+ coverage
          if (page < maxPgs - 1) await delay(150);
        }
        return all;
      }

      const [internals, txs] = await Promise.all([
        paginateEndpoint("internal-transactions", 15, (i) => i.transaction_hash),
        paginateEndpoint("transactions", 15, (t) => t.hash),
      ]);

      // Phase 2.5: For uncovered tx hashes, fetch individual tx data
      // This ensures we get ETH values for swap pricing
      const coveredByInternals = new Set(internals.map((i: any) => i.transaction_hash));
      const coveredByTxs = new Set(txs.map((t: any) => t.hash));
      const uncoveredHashes = Array.from(neededTxHashes).filter(
        (h) => !coveredByInternals.has(h) && !coveredByTxs.has(h)
      );

      if (uncoveredHashes.length > 0 && uncoveredHashes.length <= 50) {
        console.log(`[Blockscout] Fetching ${uncoveredHashes.length} uncovered txs individually`);
        // Batch fetch in groups of 5
        for (let i = 0; i < uncoveredHashes.length; i += 5) {
          const batch = uncoveredHashes.slice(i, i + 5);
          const results = await Promise.all(
            batch.map((hash) =>
              bsFetch(`${baseUrl}/api/v2/transactions/${hash}`, 8000).catch(() => null)
            )
          );
          for (const tx of results) {
            if (tx && tx.hash) {
              txs.push(tx);
              // Also try to get internal txs for this hash
              const itxData = await bsFetch(
                `${baseUrl}/api/v2/transactions/${tx.hash}/internal-transactions`,
                8000
              ).catch(() => null);
              if (itxData?.items) {
                internals.push(...itxData.items.map((it: any) => ({
                  ...it,
                  transaction_hash: tx.hash,
                })));
              }
            }
          }
          if (i + 5 < uncoveredHashes.length) await delay(200);
        }
      }

      return { internals, txs };
    })(),
  ]);

  const allInternals: BlockscoutInternalTx[] = internalsAndTxs.internals;
  const allTxs: any[] = internalsAndTxs.txs;

  console.log(`[Blockscout] Got ${allInternals.length} internal txs, ${allTxs.length} regular txs, ETH=$${nativePrice.toFixed(0)}`);

  // Step 4: Index data
  const internalByTx = new Map<string, BlockscoutInternalTx[]>();
  for (const itx of allInternals) {
    const arr = internalByTx.get(itx.transaction_hash) || [];
    arr.push(itx);
    internalByTx.set(itx.transaction_hash, arr);
  }

  const txByHash = new Map<string, any>();
  for (const tx of allTxs) {
    txByHash.set(tx.hash, tx);
  }

  // Group token transfers by tx_hash
  const transfersByTx = new Map<string, BlockscoutTokenTransfer[]>();
  for (const t of allTransfers) {
    const arr = transfersByTx.get(t.transaction_hash) || [];
    arr.push(t);
    transfersByTx.set(t.transaction_hash, arr);
  }

  // Step 5: Identify DEX swaps
  const swaps: DexSwap[] = [];

  const txHashes = Array.from(transfersByTx.keys());
  for (const txHash of txHashes) {
    const tokenXfers = transfersByTx.get(txHash)!;
    const ethInternals = internalByTx.get(txHash) || [];
    const fullTx = txByHash.get(txHash);

    // Classify token movements
    const tokensIn: Array<{
      address: string; symbol: string; name: string;
      amount: number; usdValue: number; pricePerToken: number;
    }> = [];
    const tokensOut: Array<{
      address: string; symbol: string; name: string;
      amount: number; usdValue: number; pricePerToken: number;
    }> = [];

    for (const t of tokenXfers) {
      const token = t.token;
      if (!token) continue;
      const decimals = parseInt(token.decimals || "18", 10);
      const rawVal = BigInt(t.total?.value || "0");
      const amount = Number(rawVal) / Math.pow(10, decimals);
      const price = parseFloat(token.exchange_rate || "0") || 0;
      const usdValue = price * amount;

      const entry = {
        address: token.address_hash,
        symbol: token.symbol || "???",
        name: token.name || "",
        amount,
        usdValue,
        pricePerToken: price,
      };

      if (t.to?.hash?.toLowerCase() === walletNorm) {
        tokensIn.push(entry);
      } else if (t.from?.hash?.toLowerCase() === walletNorm) {
        tokensOut.push(entry);
      }
    }

    // ETH movements
    let ethIn = 0;
    let ethOut = 0;
    for (const em of ethInternals) {
      const ethVal = parseInt(em.value || "0") / 1e18;
      if (ethVal <= 0) continue;
      if (em.to?.hash?.toLowerCase() === walletNorm) {
        ethIn += ethVal;
      } else if (em.from?.hash?.toLowerCase() === walletNorm) {
        ethOut += ethVal;
      }
    }

    // Main tx value
    if (fullTx) {
      const mainVal = parseInt(fullTx.value || "0") / 1e18;
      if (mainVal > 0) {
        if (fullTx.from?.hash?.toLowerCase() === walletNorm) {
          ethOut += mainVal;
        } else if (fullTx.to?.hash?.toLowerCase() === walletNorm) {
          ethIn += mainVal;
        }
      }
    }

    // Is this a swap?
    const hasTokenIn = tokensIn.length > 0;
    const hasTokenOut = tokensOut.length > 0;
    const hasEthIn = ethIn > 0.0001;
    const hasEthOut = ethOut > 0.0001;

    const isSwap =
      (hasTokenIn && (hasEthOut || hasTokenOut)) ||
      (hasTokenOut && (hasEthIn || hasTokenIn));

    if (!isSwap) continue;

    // Determine primary token (the non-stable/non-ETH token)
    // For BUY: wallet sends ETH/stable, receives token → primary = token received
    // For SELL: wallet sends token, receives ETH/stable → primary = token sent
    // For token-to-token: pick the one that's NOT a stablecoin/WETH

    let swap: DexSwap = {
      txHash,
      timestamp: tokenXfers[0]?.timestamp || "",
      blockNumber: tokenXfers[0]?.block_number || 0,
      tokenIn: tokensIn[0] ? {
        address: tokensIn[0].address,
        symbol: tokensIn[0].symbol,
        name: tokensIn[0].name,
        amount: tokensIn[0].amount,
        usdValue: tokensIn[0].usdValue,
        pricePerToken: tokensIn[0].pricePerToken,
      } : undefined,
      tokenOut: tokensOut[0] ? {
        address: tokensOut[0].address,
        symbol: tokensOut[0].symbol,
        name: tokensOut[0].name,
        amount: tokensOut[0].amount,
        usdValue: tokensOut[0].usdValue,
        pricePerToken: tokensOut[0].pricePerToken,
      } : undefined,
      ethIn,
      ethOut,
      swapType: "swap",
      primaryToken: { address: "", symbol: "", name: "" },
      volumeUsd: 0,
    };

    // Determine swap type and primary token
    // IMPORTANT: For ETH-based swaps, prefer ETH value over token exchange_rate
    // because exchange_rate is the CURRENT spot price, not the price at time of trade.
    // ETH value reflects the actual USD value at trade time.
    if (hasTokenIn && !hasTokenOut && hasEthOut) {
      // BUY: sent ETH, received token
      swap.swapType = "buy";
      swap.primaryToken = {
        address: tokensIn[0].address,
        symbol: tokensIn[0].symbol,
        name: tokensIn[0].name,
      };
      // Prefer ETH-based price (actual trade value) over exchange_rate (spot price)
      swap.volumeUsd = ethOut > 0.0001
        ? ethOut * nativePrice
        : tokensIn[0].usdValue > 0 ? tokensIn[0].usdValue : 0;
    } else if (hasTokenOut && !hasTokenIn && hasEthIn) {
      // SELL: sent token, received ETH
      swap.swapType = "sell";
      swap.primaryToken = {
        address: tokensOut[0].address,
        symbol: tokensOut[0].symbol,
        name: tokensOut[0].name,
      };
      // Prefer ETH-based price (actual trade value) over exchange_rate (spot price)
      swap.volumeUsd = ethIn > 0.0001
        ? ethIn * nativePrice
        : tokensOut[0].usdValue > 0 ? tokensOut[0].usdValue : 0;
    } else if (hasTokenIn && hasTokenOut) {
      // Token-to-token swap
      // The "primary" token = the one that's NOT a stablecoin/WETH
      const inIsStable = isStableOrNative(tokensIn[0].symbol, tokensIn[0].address, chain);
      const outIsStable = isStableOrNative(tokensOut[0].symbol, tokensOut[0].address, chain);

      if (!inIsStable && outIsStable) {
        // Bought non-stable with stable → BUY
        swap.swapType = "buy";
        swap.primaryToken = {
          address: tokensIn[0].address,
          symbol: tokensIn[0].symbol,
          name: tokensIn[0].name,
        };
        swap.volumeUsd = tokensOut[0].usdValue > 0
          ? tokensOut[0].usdValue
          : tokensIn[0].usdValue;
      } else if (inIsStable && !outIsStable) {
        // Sold non-stable for stable → SELL
        swap.swapType = "sell";
        swap.primaryToken = {
          address: tokensOut[0].address,
          symbol: tokensOut[0].symbol,
          name: tokensOut[0].name,
        };
        swap.volumeUsd = tokensIn[0].usdValue > 0
          ? tokensIn[0].usdValue
          : tokensOut[0].usdValue;
      } else if (!inIsStable && !outIsStable) {
        // Both non-stable → treat as sell of tokenOut, buy of tokenIn
        // Record both sides
        swap.swapType = "swap";
        swap.primaryToken = {
          address: tokensIn[0].address,
          symbol: tokensIn[0].symbol,
          name: tokensIn[0].name,
        };
        swap.volumeUsd = Math.max(
          tokensIn[0].usdValue,
          tokensOut[0].usdValue,
          (ethIn + ethOut) * nativePrice
        );
      } else {
        // Both stablecoins → skip (not a DEX trade on a memecoin/altcoin)
        continue;
      }
    } else if (hasTokenIn && hasEthIn && !hasTokenOut && !hasEthOut) {
      // Unusual: received both token and ETH (maybe a claim/refund) → skip
      continue;
    } else if (hasTokenOut && hasEthOut && !hasTokenIn && !hasEthIn) {
      // Unusual: sent both → skip
      continue;
    } else {
      // Edge case: token-to-ETH or ETH-to-token with complex routing
      if (hasTokenIn && hasEthOut) {
        swap.swapType = "buy";
        swap.primaryToken = {
          address: tokensIn[0].address,
          symbol: tokensIn[0].symbol,
          name: tokensIn[0].name,
        };
        swap.volumeUsd = tokensIn[0].usdValue || ethOut * nativePrice;
      } else if (hasTokenOut && hasEthIn) {
        swap.swapType = "sell";
        swap.primaryToken = {
          address: tokensOut[0].address,
          symbol: tokensOut[0].symbol,
          name: tokensOut[0].name,
        };
        swap.volumeUsd = tokensOut[0].usdValue || ethIn * nativePrice;
      } else {
        continue;
      }
    }

    // Skip if primary token is a stablecoin/native wrapper
    if (isStableOrNative(swap.primaryToken.symbol, swap.primaryToken.address, chain)) {
      continue;
    }

    swaps.push(swap);
  }

  console.log(`[Blockscout] Identified ${swaps.length} DEX swaps`);

  if (swaps.length === 0) {
    return setC(ck, { ...empty, available: true });
  }

  // Step 6: Group swaps by primary token → build trade histories
  const tokenSwapMap = new Map<string, DexSwap[]>();
  for (const swap of swaps) {
    const key = swap.primaryToken.address.toLowerCase();
    const arr = tokenSwapMap.get(key) || [];
    arr.push(swap);
    tokenSwapMap.set(key, arr);
  }

  // Also handle token-to-token swaps: if swapType = "swap", record sell side too
  for (const swap of swaps) {
    if (swap.swapType === "swap" && swap.tokenOut) {
      const outKey = swap.tokenOut.address.toLowerCase();
      if (!isStableOrNative(swap.tokenOut.symbol, swap.tokenOut.address, chain)) {
        const arr = tokenSwapMap.get(outKey) || [];
        // Add as a "sell" for the out token
        const sellSwap: DexSwap = {
          ...swap,
          swapType: "sell",
          primaryToken: {
            address: swap.tokenOut.address,
            symbol: swap.tokenOut.symbol,
            name: swap.tokenOut.name,
          },
        };
        arr.push(sellSwap);
        tokenSwapMap.set(outKey, arr);
      }
    }
  }

  // Build per-token histories and compute PnL
  const tokenHistories: TokenTradeHistory[] = [];

  for (const tokenAddrLower of Array.from(tokenSwapMap.keys())) {
    const tokenSwaps = tokenSwapMap.get(tokenAddrLower)!;
    // Sort by timestamp
    tokenSwaps.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    const firstSwap = tokenSwaps[0];
    const lastSwap = tokenSwaps[tokenSwaps.length - 1];

    const buys: TokenTradeHistory["buys"] = [];
    const sells: TokenTradeHistory["sells"] = [];

    for (const s of tokenSwaps) {
      if (s.swapType === "buy" || (s.swapType === "swap" && s.primaryToken.address.toLowerCase() === tokenAddrLower)) {
        const tokenData = s.tokenIn;
        if (!tokenData) continue;
        const ethSent = s.ethOut;
        // Prefer ETH-based USD value (actual trade-time value) over token exchange_rate (spot)
        let volumeUsd = ethSent > 0.0001 ? ethSent * nativePrice : 0;
        if (volumeUsd <= 0 && tokenData.usdValue > 0) volumeUsd = tokenData.usdValue;
        if (volumeUsd <= 0 && s.volumeUsd > 0) volumeUsd = s.volumeUsd;
        if (volumeUsd <= 0 && s.tokenOut && s.tokenOut.usdValue > 0) volumeUsd = s.tokenOut.usdValue;
        const pricePerToken = tokenData.amount > 0 ? volumeUsd / tokenData.amount : 0;

        buys.push({
          amount: tokenData.amount,
          pricePerToken,
          volumeUsd,
          timestamp: s.timestamp,
          txHash: s.txHash,
        });
      } else if (s.swapType === "sell") {
        const tokenData = s.tokenOut || s.tokenIn;
        if (!tokenData) continue;
        const actualToken = s.tokenOut?.address?.toLowerCase() === tokenAddrLower ? s.tokenOut : s.tokenIn;
        if (!actualToken) continue;
        const ethReceived = s.ethIn;
        // Prefer ETH-based USD value (actual trade-time value) over token exchange_rate (spot)
        let volumeUsd = ethReceived > 0.0001 ? ethReceived * nativePrice : 0;
        if (volumeUsd <= 0 && actualToken.usdValue > 0) volumeUsd = actualToken.usdValue;
        if (volumeUsd <= 0 && s.volumeUsd > 0) volumeUsd = s.volumeUsd;
        if (volumeUsd <= 0 && s.tokenIn && s.tokenIn.usdValue > 0) volumeUsd = s.tokenIn.usdValue;
        const pricePerToken = actualToken.amount > 0 ? volumeUsd / actualToken.amount : 0;

        sells.push({
          amount: actualToken.amount,
          pricePerToken,
          volumeUsd,
          timestamp: s.timestamp,
          txHash: s.txHash,
        });
      }
    }

    if (buys.length === 0 && sells.length === 0) continue;

    // Skip tokens that have sells but no buys - we don't have enough data
    // (the buys happened before our pagination window)
    // Exception: if sells have $0 volume too, skip entirely
    if (buys.length === 0 && sells.length > 0) {
      // We only have sell data - incomplete history, skip this token
      // as we can't compute meaningful PnL without knowing cost basis
      continue;
    }

    const totalBoughtUsd = buys.reduce((s, b) => s + b.volumeUsd, 0);
    const totalSoldUsd = sells.reduce((s, b) => s + b.volumeUsd, 0);
    const totalBoughtTokens = buys.reduce((s, b) => s + b.amount, 0);
    const avgBuyPrice = totalBoughtTokens > 0 ? totalBoughtUsd / totalBoughtTokens : 0;

    // FIFO PnL calculation
    const buyQueue = buys.map((b) => ({ ...b }));
    let realizedPnl = 0;
    let costBasisSold = 0;

    for (const sell of sells) {
      let remainingToSell = sell.amount;
      const sellPrice = sell.pricePerToken;

      while (remainingToSell > 0.000001 && buyQueue.length > 0) {
        const firstBuy = buyQueue[0];
        const matched = Math.min(remainingToSell, firstBuy.amount);
        realizedPnl += matched * (sellPrice - firstBuy.pricePerToken);
        costBasisSold += matched * firstBuy.pricePerToken;
        firstBuy.amount -= matched;
        remainingToSell -= matched;
        if (firstBuy.amount <= 0.000001) buyQueue.shift();
      }

      // If sold more than bought: data incomplete (buys outside pagination window)
      // Use avgBuyPrice as estimated cost basis for the excess, or sellPrice if no buys at all
      if (remainingToSell > 0.000001) {
        const estimatedCost = avgBuyPrice > 0 ? avgBuyPrice : sellPrice;
        realizedPnl += remainingToSell * (sellPrice - estimatedCost);
        costBasisSold += remainingToSell * estimatedCost;
      }
    }

    const holdingTokens = buyQueue.reduce((s, b) => s + b.amount, 0);
    const holdingCost = buyQueue.reduce((s, b) => s + b.amount * b.pricePerToken, 0);

    // Current price from the most recent trade (will be updated with DexScreener later for held tokens)
    const lastTrade = [...buys, ...sells].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    )[0];
    const currentPrice = lastTrade?.pricePerToken || 0;
    const holdingValueUsd = holdingTokens * currentPrice;
    const unrealizedPnl = holdingValueUsd - holdingCost;
    // For fully closed positions: realizedRoi = PnL / cost basis
    // For open positions: use total invested as denominator
    const realizedRoi = costBasisSold > 0
      ? realizedPnl / costBasisSold
      : (totalBoughtUsd > 0 ? (totalSoldUsd - totalBoughtUsd) / totalBoughtUsd : 0);
    const isProfitable = realizedPnl + unrealizedPnl > 0;

    tokenHistories.push({
      tokenAddress: firstSwap.primaryToken.address,
      tokenSymbol: firstSwap.primaryToken.symbol,
      tokenName: firstSwap.primaryToken.name,
      chain,
      buys,
      sells,
      firstTradeAt: firstSwap.timestamp,
      lastTradeAt: lastSwap.timestamp,
      totalBoughtUsd,
      totalSoldUsd,
      avgBuyPrice,
      realizedPnl,
      unrealizedPnl,
      realizedRoi,
      holdingTokens,
      holdingValueUsd,
      currentPrice,
      isProfitable,
    });
  }

  // Step 7: Sort by last trade time (most recent first) and take top 50
  tokenHistories.sort(
    (a, b) => new Date(b.lastTradeAt).getTime() - new Date(a.lastTradeAt).getTime()
  );
  const top50 = tokenHistories.slice(0, maxTokens);

  // Step 7.5: Fetch current prices for tokens with holdings (for unrealized PnL)
  const dexScreenerChainId = NATIVE_TOKEN_CONFIGS[chain]?.dexScreenerChainId || chain;
  const tokensWithHoldings = top50.filter((t) => t.holdingTokens > 0.000001);
  if (tokensWithHoldings.length > 0) {
    console.log(`[Blockscout] Fetching current prices for ${tokensWithHoldings.length} held tokens`);
    // Batch fetch in groups of 5 to avoid rate limiting
    const batchSize = 5;
    for (let i = 0; i < tokensWithHoldings.length; i += batchSize) {
      const batch = tokensWithHoldings.slice(i, i + batchSize);
      const pricePromises = batch.map(async (th) => {
        try {
          const data = await bsFetch(
            `https://api.dexscreener.com/latest/dex/tokens/${th.tokenAddress}`,
            5000
          );
          const pairs = (data?.pairs || [])
            .filter((p: any) => p.chainId === dexScreenerChainId)
            .sort((a: any, b: any) => (b.liquidity?.usd || 0) - (a.liquidity?.usd || 0));

          // holdingCost = average buy price × holding amount
          const holdingCostApprox = th.holdingTokens * th.avgBuyPrice;

          if (pairs.length > 0) {
            const price = parseFloat(pairs[0]?.priceUsd || "0");
            if (price > 0) {
              th.currentPrice = price;
              th.holdingValueUsd = th.holdingTokens * price;
              th.unrealizedPnl = th.holdingValueUsd - holdingCostApprox;
              th.isProfitable = th.realizedPnl + th.unrealizedPnl > 0;
              return;
            }
          }

          // No DexScreener price found → token likely has no liquidity / dead
          // Set holding value to 0 and unrealized PnL to -holdingCost
          th.currentPrice = 0;
          th.holdingValueUsd = 0;
          th.unrealizedPnl = -holdingCostApprox;
          th.isProfitable = th.realizedPnl + th.unrealizedPnl > 0;
        } catch {
          // On error, keep existing values
        }
      });
      await Promise.all(pricePromises);
      if (i + batchSize < tokensWithHoldings.length) await delay(200);
    }
  }

  // Step 8: Compute overall stats from top 50
  // WinRate: exclude neutral tokens (realizedPnl == 0 && unrealizedPnl == 0) — they have no completed trades
  const tradedTokens = top50.filter((t) => t.realizedPnl !== 0 || t.unrealizedPnl !== 0);
  const profitableCount = tradedTokens.filter((t) => t.isProfitable).length;
  const winRate = tradedTokens.length > 0 ? profitableCount / tradedTokens.length : 0;
  const totalRealizedPnl = top50.reduce((s, t) => s + t.realizedPnl, 0);
  const totalUnrealizedPnl = top50.reduce((s, t) => s + t.unrealizedPnl, 0);
  const totalBuyVolume = top50.reduce((s, t) => s + t.totalBoughtUsd, 0);
  const totalSellVolume = top50.reduce((s, t) => s + t.totalSoldUsd, 0);

  console.log(
    `[Blockscout] ${top50.length} tokens, ` +
    `WinRate: ${Math.round(winRate * 100)}%, ` +
    `Realized PnL: $${totalRealizedPnl.toFixed(2)}, ` +
    `Unrealized: $${totalUnrealizedPnl.toFixed(2)}, ` +
    `NativePrice: $${nativePrice.toFixed(2)}`
  );

  const result: WalletHistoryResult = {
    address: walletAddress,
    chain,
    tokenHistories: top50,
    totalSwaps: swaps.length,
    totalTokensTraded: tokenHistories.length,
    winRate,
    totalRealizedPnl,
    totalUnrealizedPnl,
    totalBuyVolume,
    totalSellVolume,
    available: true,
  };

  return setC(ck, result);
}
