import { NextResponse } from "next/server";
import { fetchTokenTopTraders, fetchDexScreenerToken, fetchDexScreenerTokenPools } from "@/lib/onchainService";
import { ChainId } from "@/types";

export const dynamic = "force-dynamic";

// Helper: wrap a promise with a timeout
function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

export async function GET(
  _request: Request,
  { params }: { params: { chain: string; address: string } }
) {
  const chain = params.chain as ChainId;
  const tokenAddress = params.address;

  console.log(`[TokenAPI] Request: ${chain}/${tokenAddress}`);
  const startTime = Date.now();

  try {
    // Step 1: Fetch DexScreener data (300rpm rate limit, fast and reliable)
    // Get token info + pools from DexScreener in parallel
    const [dexData, dexPools] = await Promise.all([
      fetchDexScreenerToken(chain, tokenAddress),
      fetchDexScreenerTokenPools(chain, tokenAddress),
    ]);

    // Step 2: Get pool addresses from DexScreener to pass to GeckoTerminal trades
    const poolAddresses = (dexPools || []).map((p: any) => p.pairAddress).filter(Boolean);
    
    // Step 3: Fetch traders from GeckoTerminal trades (only API call to GeckoTerminal)
    const topTraders = await withTimeout(
      fetchTokenTopTraders(chain, tokenAddress, poolAddresses),
      25000,
      []
    );

    console.log(`[TokenAPI] Data fetched in ${Date.now() - startTime}ms. Traders: ${topTraders.length}, Pools: ${dexPools?.length || 0}`);

    // Build enriched token detail from DexScreener data
    const token = {
      address: tokenAddress,
      chain,
      name: dexData?.baseToken?.name || "Unknown",
      symbol: dexData?.baseToken?.symbol || "???",
      imageUrl: dexData?.info?.imageUrl || null,
      priceUsd: parseFloat(dexData?.priceUsd) || 0,
      fdvUsd: dexData?.fdv || 0,
      marketCapUsd: dexData?.marketCap || 0,
      volume24hUsd: dexData?.volume?.h24 || 0,
      liquidity: dexData?.liquidity?.usd || 0,
      priceChange: {
        m5: dexData?.priceChange?.m5 || 0,
        h1: dexData?.priceChange?.h1 || 0,
        h6: dexData?.priceChange?.h6 || 0,
        h24: dexData?.priceChange?.h24 || 0,
      },
      txns24h: {
        buys: dexData?.txns?.h24?.buys || 0,
        sells: dexData?.txns?.h24?.sells || 0,
      },
      topPoolAddress: dexPools?.[0]?.pairAddress || dexData?.pairAddress || "",
      topPoolName: dexPools?.[0]?.baseToken?.symbol && dexPools?.[0]?.quoteToken?.symbol 
        ? `${dexPools[0].baseToken.symbol} / ${dexPools[0].quoteToken.symbol}`
        : "",
      dexUrl: dexData?.url || "",
      pairCreatedAt: dexData?.pairCreatedAt ? new Date(dexData.pairCreatedAt).toISOString() : "",
    };

    // Map top traders with full PnL data
    const traders = topTraders.map((t) => ({
      address: t.walletAddress,
      buyCount: t.buyCount,
      sellCount: t.sellCount,
      totalBoughtUsd: t.totalBoughtUsd,
      totalSoldUsd: t.totalSoldUsd,
      netUsd: t.netUsd,
      avgBuyPrice: t.avgBuyPrice,
      minBuyUsd: t.minBuyUsd,
      maxBuyUsd: t.maxBuyUsd,
      minSellUsd: t.minSellUsd,
      maxSellUsd: t.maxSellUsd,
      totalTrades: t.totalTrades,
      realizedPnl: t.realizedPnl,
      unrealizedPnl: t.unrealizedPnl,
      realizedRoi: t.realizedRoi,
      tags: t.tags,
      firstTradeAt: t.firstTradeAt,
      lastTradeAt: t.lastTradeAt,
    }));

    // Pool list from DexScreener
    const poolList = (dexPools || []).slice(0, 10).map((p: any) => ({
      address: p.pairAddress || "",
      name: `${p.baseToken?.symbol || '?'} / ${p.quoteToken?.symbol || '?'}`,
      volume24h: p.volume?.h24 || 0,
      liquidity: p.liquidity?.usd || 0,
      priceUsd: parseFloat(p.priceUsd) || 0,
      priceChange24h: p.priceChange?.h24 || 0,
      txns24h: {
        buys: p.txns?.h24?.buys || 0,
        sells: p.txns?.h24?.sells || 0,
        buyers: 0,
        sellers: 0,
      },
      createdAt: p.pairCreatedAt ? new Date(p.pairCreatedAt).toISOString() : "",
    }));

    return NextResponse.json({
      token,
      traders,
      pools: poolList,
      source: "live",
    });
  } catch (err) {
    console.error("Token detail API error:", err);
    return NextResponse.json(
      { error: "Failed to fetch token data", token: null, traders: [], pools: [] },
      { status: 500 }
    );
  }
}
