import { Token, ChainId } from "@/types";

// ── Chain ID mapping for APIs ──
const GECKO_NETWORK_MAP: Record<ChainId, string> = {
  ethereum: "eth",
  solana: "solana",
  base: "base",
  bnb: "bsc",
  arbitrum: "arbitrum",
  polygon: "polygon_pos",
  avalanche: "avax",
  optimism: "optimism",
};

const DEXSCREENER_CHAIN_MAP: Record<ChainId, string> = {
  ethereum: "ethereum",
  solana: "solana",
  base: "base",
  bnb: "bsc",
  arbitrum: "arbitrum",
  polygon: "polygon",
  avalanche: "avalanche",
  optimism: "optimism",
};

// ── In-memory cache ──
interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

const cache = new Map<string, CacheEntry<any>>();
const CACHE_TTL = 60 * 1000; // 60 seconds

function getCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (entry && Date.now() - entry.timestamp < CACHE_TTL) {
    return entry.data as T;
  }
  return null;
}

function setCache<T>(key: string, data: T): void {
  cache.set(key, { data, timestamp: Date.now() });
}

// ── Helper: safe fetch with timeout ──
async function safeFetch(url: string, timeoutMs = 10000): Promise<any | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    clearTimeout(timeout);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

// ── Parse GeckoTerminal pool to Token ──
function parseGeckoPool(pool: any, chain: ChainId): Token | null {
  try {
    const attrs = pool.attributes;
    if (!attrs) return null;

    const price = parseFloat(attrs.base_token_price_usd) || 0;
    if (price <= 0) return null;

    const name = attrs.name?.split(" / ")[0] || "Unknown";
    const baseTokenId = pool.relationships?.base_token?.data?.id || "";
    const address = baseTokenId.split("_")[1] || "";
    if (!address) return null;

    const vol24h = parseFloat(attrs.volume_usd?.h24) || 0;
    const buys24h = attrs.transactions?.h24?.buys || 0;
    const sells24h = attrs.transactions?.h24?.sells || 0;
    const buyVol = vol24h * (buys24h / Math.max(buys24h + sells24h, 1));
    const sellVol = vol24h * (sells24h / Math.max(buys24h + sells24h, 1));

    // Extract symbol from pool name
    const poolName = attrs.name || "";
    const symbol = poolName.split(" / ")[0] || name;

    return {
      address,
      name: symbol,
      symbol,
      chain,
      price,
      priceChange24h: parseFloat(attrs.price_change_percentage?.h24) || 0,
      priceChange5m: parseFloat(attrs.price_change_percentage?.m5) || 0,
      priceChange1h: parseFloat(attrs.price_change_percentage?.h1) || 0,
      priceChange6h: parseFloat(attrs.price_change_percentage?.h6) || 0,
      marketCap: parseFloat(attrs.market_cap_usd) || 0,
      fdv: parseFloat(attrs.fdv_usd) || 0,
      buyVolume: buyVol,
      sellVolume: sellVol,
      netVolume: buyVol - sellVol,
      cumulative: buyVol - sellVol,
      avgBuyPrice: price * 0.95,
      holders: 0,
      smartMoneyInflow: 0,
      whaleActivity: 0,
      pairAddress: attrs.address || "",
      liquidity: parseFloat(attrs.reserve_in_usd) || 0,
      volume24h: vol24h,
      txnsBuys24h: buys24h,
      txnsSells24h: sells24h,
      pairCreatedAt: attrs.pool_created_at || "",
    };
  } catch {
    return null;
  }
}

// ── Parse DexScreener pair to Token ──
function parseDexScreenerPair(pair: any, chainOverride?: ChainId): Token | null {
  try {
    if (!pair.baseToken?.address) return null;
    const price = parseFloat(pair.priceUsd) || 0;
    if (price <= 0) return null;

    const chain = (Object.entries(DEXSCREENER_CHAIN_MAP).find(
      ([, v]) => v === pair.chainId
    )?.[0] || chainOverride || "ethereum") as ChainId;

    const vol24h = pair.volume?.h24 || 0;
    const buys24h = pair.txns?.h24?.buys || 0;
    const sells24h = pair.txns?.h24?.sells || 0;
    const buyVol = vol24h * (buys24h / Math.max(buys24h + sells24h, 1));
    const sellVol = vol24h * (sells24h / Math.max(buys24h + sells24h, 1));

    return {
      address: pair.baseToken.address,
      name: pair.baseToken.name || pair.baseToken.symbol || "Unknown",
      symbol: pair.baseToken.symbol || "???",
      chain,
      icon: pair.info?.imageUrl || undefined,
      price,
      priceChange24h: pair.priceChange?.h24 || 0,
      priceChange5m: pair.priceChange?.m5 || 0,
      priceChange1h: pair.priceChange?.h1 || 0,
      priceChange6h: pair.priceChange?.h6 || 0,
      marketCap: pair.marketCap || 0,
      fdv: pair.fdv || 0,
      buyVolume: buyVol,
      sellVolume: sellVol,
      netVolume: buyVol - sellVol,
      cumulative: buyVol - sellVol,
      avgBuyPrice: price * 0.95,
      holders: 0,
      smartMoneyInflow: 0,
      whaleActivity: 0,
      pairAddress: pair.pairAddress || "",
      dexId: pair.dexId || "",
      liquidity: pair.liquidity?.usd || 0,
      volume24h: vol24h,
      txnsBuys24h: buys24h,
      txnsSells24h: sells24h,
      pairCreatedAt: pair.pairCreatedAt
        ? new Date(pair.pairCreatedAt).toISOString()
        : "",
      dexUrl: pair.url || "",
    };
  } catch {
    return null;
  }
}

// ── De-duplicate tokens by address ──
function deduplicateTokens(tokens: Token[]): Token[] {
  const seen = new Map<string, Token>();
  for (const t of tokens) {
    const key = `${t.chain}:${t.address.toLowerCase()}`;
    const existing = seen.get(key);
    // Keep the one with higher volume
    if (!existing || (t.volume24h || 0) > (existing.volume24h || 0)) {
      seen.set(key, t);
    }
  }
  return Array.from(seen.values());
}

// ══════════════════════════════════════════════
// PUBLIC API
// ══════════════════════════════════════════════

/** Fetch trending tokens from GeckoTerminal */
export async function fetchTrendingPools(chain: ChainId, page = 1): Promise<Token[]> {
  const cacheKey = `trending:${chain}:${page}`;
  const cached = getCached<Token[]>(cacheKey);
  if (cached) return cached;

  const network = GECKO_NETWORK_MAP[chain];
  const data = await safeFetch(
    `https://api.geckoterminal.com/api/v2/networks/${network}/trending_pools?page=${page}`
  );

  if (!data?.data) return [];
  const tokens = data.data
    .map((pool: any) => parseGeckoPool(pool, chain))
    .filter(Boolean) as Token[];

  setCache(cacheKey, tokens);
  return tokens;
}

/** Fetch new pools from GeckoTerminal */
export async function fetchNewPools(chain: ChainId, page = 1): Promise<Token[]> {
  const cacheKey = `new:${chain}:${page}`;
  const cached = getCached<Token[]>(cacheKey);
  if (cached) return cached;

  const network = GECKO_NETWORK_MAP[chain];
  const data = await safeFetch(
    `https://api.geckoterminal.com/api/v2/networks/${network}/new_pools?page=${page}`
  );

  if (!data?.data) return [];
  const tokens = data.data
    .map((pool: any) => parseGeckoPool(pool, chain))
    .filter(Boolean) as Token[];

  setCache(cacheKey, tokens);
  return tokens;
}

/** Fetch top pools (by volume) from GeckoTerminal */
export async function fetchTopPools(chain: ChainId, page = 1): Promise<Token[]> {
  const cacheKey = `top:${chain}:${page}`;
  const cached = getCached<Token[]>(cacheKey);
  if (cached) return cached;

  const network = GECKO_NETWORK_MAP[chain];
  const data = await safeFetch(
    `https://api.geckoterminal.com/api/v2/networks/${network}/pools?page=${page}&sort=h24_volume_usd_liquidity_desc`
  );

  if (!data?.data) return [];
  const tokens = data.data
    .map((pool: any) => parseGeckoPool(pool, chain))
    .filter(Boolean) as Token[];

  setCache(cacheKey, tokens);
  return tokens;
}

/** Fetch token profiles from DexScreener (boosted/latest) */
export async function fetchDexScreenerBoosted(): Promise<Token[]> {
  const cacheKey = "dexscreener:boosted";
  const cached = getCached<Token[]>(cacheKey);
  if (cached) return cached;

  const data = await safeFetch("https://api.dexscreener.com/token-boosts/top/v1");
  if (!Array.isArray(data)) return [];

  // Get unique token addresses grouped by chain, then fetch pair data
  const byChain = new Map<string, string[]>();
  for (const item of data.slice(0, 50)) {
    const chain = item.chainId || "";
    const addr = item.tokenAddress || "";
    if (!chain || !addr) continue;
    if (!byChain.has(chain)) byChain.set(chain, []);
    byChain.get(chain)!.push(addr);
  }

  const allTokens: Token[] = [];
  const fetchPromises: Promise<void>[] = [];

  const chainEntries = Array.from(byChain.entries());
  for (const [dexChain, addresses] of chainEntries) {
    // DexScreener supports up to 30 addresses per request
    const batches: string[][] = [];
    for (let i = 0; i < addresses.length; i += 30) {
      batches.push(addresses.slice(i, i + 30));
    }

    for (const batch of batches) {
      fetchPromises.push(
        (async () => {
          const pairData = await safeFetch(
            `https://api.dexscreener.com/tokens/v1/${dexChain}/${batch.join(",")}`
          );
          if (Array.isArray(pairData)) {
            for (const pair of pairData) {
              const token = parseDexScreenerPair(pair);
              if (token) allTokens.push(token);
            }
          }
        })()
      );
    }
  }

  await Promise.all(fetchPromises);
  const result = deduplicateTokens(allTokens);
  setCache(cacheKey, result);
  return result;
}

/** Search tokens via DexScreener */
export async function searchTokens(query: string): Promise<Token[]> {
  const cacheKey = `search:${query}`;
  const cached = getCached<Token[]>(cacheKey);
  if (cached) return cached;

  const data = await safeFetch(
    `https://api.dexscreener.com/latest/dex/search?q=${encodeURIComponent(query)}`
  );

  if (!data?.pairs) return [];
  const tokens = data.pairs
    .slice(0, 50)
    .map((pair: any) => parseDexScreenerPair(pair))
    .filter(Boolean) as Token[];

  const result = deduplicateTokens(tokens);
  setCache(cacheKey, result);
  return result;
}

/** Fetch token detail by chain + address via DexScreener */
export async function fetchTokenDetail(chain: ChainId, address: string): Promise<Token | null> {
  const dexChain = DEXSCREENER_CHAIN_MAP[chain];
  const data = await safeFetch(
    `https://api.dexscreener.com/tokens/v1/${dexChain}/${address}`
  );

  if (!Array.isArray(data) || data.length === 0) return null;
  // Return the pair with highest volume
  const pairs = data
    .map((pair: any) => parseDexScreenerPair(pair, chain))
    .filter(Boolean) as Token[];

  if (pairs.length === 0) return null;
  return pairs.sort((a, b) => (b.volume24h || 0) - (a.volume24h || 0))[0];
}

/**
 * Master fetch: combines trending + new + top pools for a chain
 * Returns a large, diverse set of tokens across the market
 */
export async function fetchAllTokensForChain(
  chain: ChainId,
  options: { category?: string } = {}
): Promise<Token[]> {
  const cat = options.category || "all";
  const cacheKey = `all:${chain}:${cat}`;
  const cached = getCached<Token[]>(cacheKey);
  if (cached) return cached;

  let allTokens: Token[] = [];

  if (cat === "new" || cat === "all") {
    const [new1, new2, new3] = await Promise.all([
      fetchNewPools(chain, 1),
      fetchNewPools(chain, 2),
      fetchNewPools(chain, 3),
    ]);
    allTokens.push(...new1, ...new2, ...new3);
  }

  if (cat === "trending" || cat === "all") {
    const [trend1, trend2] = await Promise.all([
      fetchTrendingPools(chain, 1),
      fetchTrendingPools(chain, 2),
    ]);
    allTokens.push(...trend1, ...trend2);
  }

  if (cat === "top" || cat === "all") {
    const [top1, top2] = await Promise.all([
      fetchTopPools(chain, 1),
      fetchTopPools(chain, 2),
    ]);
    allTokens.push(...top1, ...top2);
  }

  if (cat === "boosted" || cat === "all") {
    const boosted = await fetchDexScreenerBoosted();
    allTokens.push(...boosted);
  }

  const result = deduplicateTokens(allTokens);
  setCache(cacheKey, result);
  return result;
}
