import { NextResponse } from "next/server";
import { fetchWalletActivity, WalletTradeSummary } from "@/lib/onchainService";
import { fetchMoralisWalletAnalysis, isMoralisAvailable, isMoralisChainSupported } from "@/lib/moralisService";
import { fetchWalletTradeHistory, isBlockscoutSupported } from "@/lib/blockscoutService";
import { ChainId } from "@/types";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: { address: string } }
) {
  const { address } = params;
  const { searchParams } = new URL(request.url);
  const chain = (searchParams.get("chain") || "ethereum") as ChainId;
  const refToken = searchParams.get("token") || undefined;

  try {
    // === STRATEGY ===
    // Priority 1: Blockscout (free, full history, no API key) - EVM chains
    // Priority 2: Moralis (needs API key, comprehensive PnL)
    // Priority 3: Pool-scan (always available, but limited to trending pools)

    const useBlockscout = isBlockscoutSupported(chain);
    const useMoralis = isMoralisAvailable() && isMoralisChainSupported(chain);

    // Fetch all data sources in parallel
    const [activity, blockscoutData, moralisData] = await Promise.all([
      fetchWalletActivity(address, chain, refToken),
      useBlockscout
        ? fetchWalletTradeHistory(address, chain, 50)
        : Promise.resolve(null),
      useMoralis
        ? fetchMoralisWalletAnalysis(address, chain)
        : Promise.resolve({ summary: null, tokenBreakdown: [], transfers: [], available: false }),
    ]);

    let enhancedProfile = activity.profile;
    let enhancedTokenSummaries = activity.tokenSummaries;
    let enhancedTrades = activity.trades;
    let dataSource = "pool_scan";

    // ═══ Blockscout Integration (PRIMARY for history) ═══
    if (blockscoutData && blockscoutData.available && blockscoutData.tokenHistories.length > 0) {
      dataSource = "blockscout";

      // Convert Blockscout token histories → WalletTradeSummary format
      const bsTokenSummaries: WalletTradeSummary[] = blockscoutData.tokenHistories.map((th) => ({
        tokenAddress: th.tokenAddress,
        tokenSymbol: th.tokenSymbol,
        tokenName: th.tokenName,
        chain,
        buyCount: th.buys.length,
        sellCount: th.sells.length,
        totalBoughtUsd: th.totalBoughtUsd,
        totalSoldUsd: th.totalSoldUsd,
        avgBuyPrice: th.avgBuyPrice,
        currentPrice: th.currentPrice,
        realizedPnl: th.realizedPnl,
        unrealizedPnl: th.unrealizedPnl,
        realizedRoi: th.realizedRoi,
        holdingTokens: th.holdingTokens,
        holdingValueUsd: th.holdingValueUsd,
        isProfitable: th.isProfitable,
        trades: [], // Raw trades not stored per-token in blockscout format
        firstTradeAt: th.firstTradeAt,
        lastTradeAt: th.lastTradeAt,
      }));

      // Use Blockscout data as primary (it has full history)
      enhancedTokenSummaries = bsTokenSummaries;

      // Use winRate from blockscoutService (already excludes neutral tokens)
      const winRate = blockscoutData.winRate;

      enhancedProfile = {
        ...activity.profile,
        totalRealizedPnl: blockscoutData.totalRealizedPnl,
        totalUnrealizedPnl: blockscoutData.totalUnrealizedPnl,
        totalBuyVolume: blockscoutData.totalBuyVolume,
        totalSellVolume: blockscoutData.totalSellVolume,
        winRate,
        totalTrades: blockscoutData.totalSwaps,
        uniqueTokens: blockscoutData.totalTokensTraded,
      };

      // Classify wallet tags
      const totalVolume = blockscoutData.totalBuyVolume + blockscoutData.totalSellVolume;
      const tags: string[] = [];
      if (totalVolume >= 5000) tags.push("whale");
      if (winRate >= 0.35 && blockscoutData.totalRealizedPnl > 0 && bsTokenSummaries.length >= 2) {
        tags.push("smart_dex_trader");
      } else if (totalVolume >= 2000 && bsTokenSummaries.filter((t) => t.isProfitable).length >= 1) {
        tags.push("smart_dex_trader");
      }
      if (blockscoutData.totalSwaps >= 8 && totalVolume >= 1000) tags.push("kol");
      enhancedProfile.tags = tags;

      // Update chainPnl
      enhancedProfile.chainPnl = [{
        chain,
        realizedPnl: blockscoutData.totalRealizedPnl,
        unrealizedPnl: blockscoutData.totalUnrealizedPnl,
        totalPnl: blockscoutData.totalRealizedPnl + blockscoutData.totalUnrealizedPnl,
        winRate,
        tokensTraded: blockscoutData.totalTokensTraded,
      }];
    }

    // ═══ Moralis Enhancement (if available, can supplement) ═══
    if (moralisData.available && moralisData.summary) {
      if (dataSource === "pool_scan") {
        // Blockscout not available → use Moralis as primary
        dataSource = "moralis";
      } else {
        dataSource += "+moralis";
      }

      const ms = moralisData.summary;

      // If we only have pool_scan data, use Moralis as primary
      if (!blockscoutData?.available || blockscoutData.tokenHistories.length === 0) {
        enhancedProfile = {
          ...enhancedProfile,
          totalRealizedPnl: ms.totalRealizedProfitUsd || enhancedProfile.totalRealizedPnl,
          totalBuyVolume: ms.totalBoughtVolumeUsd || enhancedProfile.totalBuyVolume,
          totalSellVolume: ms.totalSoldVolumeUsd || enhancedProfile.totalSellVolume,
          totalTrades: ms.totalCountOfTrades || enhancedProfile.totalTrades,
          winRate: moralisData.tokenBreakdown.length > 0
            ? moralisData.tokenBreakdown.filter((t) => t.realizedProfitUsd > 0).length / moralisData.tokenBreakdown.length
            : enhancedProfile.winRate,
          uniqueTokens: moralisData.tokenBreakdown.length || enhancedProfile.uniqueTokens,
        };

        // If no Blockscout token summaries, use Moralis
        if (enhancedTokenSummaries.length === 0) {
          enhancedTokenSummaries = moralisData.tokenBreakdown.map((t) => ({
            tokenAddress: t.tokenAddress,
            tokenSymbol: t.symbol,
            tokenName: t.name,
            chain,
            buyCount: t.totalBuys,
            sellCount: t.totalSells,
            totalBoughtUsd: t.totalUsdInvested,
            totalSoldUsd: t.totalSoldUsd,
            avgBuyPrice: t.avgBuyPriceUsd,
            currentPrice: t.avgSellPriceUsd || t.avgBuyPriceUsd,
            realizedPnl: t.realizedProfitUsd,
            unrealizedPnl: 0,
            realizedRoi: t.realizedProfitPercentage / 100,
            holdingTokens: Math.max(0, t.totalTokensBought - t.totalTokensSold),
            holdingValueUsd: 0,
            isProfitable: t.realizedProfitUsd > 0,
            trades: [],
            firstTradeAt: "",
            lastTradeAt: "",
          }));
        }
      }

      // Enrich Blockscout data with Moralis PnL (Moralis may have more accurate $ values)
      if (moralisData.tokenBreakdown.length > 0 && enhancedTokenSummaries.length > 0) {
        const moralisMap = new Map(
          moralisData.tokenBreakdown.map((t) => [t.tokenAddress.toLowerCase(), t])
        );

        enhancedTokenSummaries = enhancedTokenSummaries.map((ts) => {
          const moralisToken = moralisMap.get(ts.tokenAddress.toLowerCase());
          if (moralisToken && moralisToken.totalUsdInvested > 0) {
            return {
              ...ts,
              realizedPnl: moralisToken.realizedProfitUsd,
              realizedRoi: moralisToken.realizedProfitPercentage / 100,
              totalBoughtUsd: moralisToken.totalUsdInvested || ts.totalBoughtUsd,
              totalSoldUsd: moralisToken.totalSoldUsd || ts.totalSoldUsd,
              avgBuyPrice: moralisToken.avgBuyPriceUsd || ts.avgBuyPrice,
              isProfitable: moralisToken.realizedProfitUsd > 0,
              tokenName: moralisToken.name || ts.tokenName,
              tokenSymbol: moralisToken.symbol || ts.tokenSymbol,
            };
          }
          return ts;
        });
      }

      // Reclassify tags with better data
      const totalVolume = (ms.totalBoughtVolumeUsd || 0) + (ms.totalSoldVolumeUsd || 0);
      const tags: string[] = [];
      if (totalVolume >= 5000) tags.push("whale");
      if (enhancedProfile.winRate >= 0.35 && enhancedProfile.totalRealizedPnl > 0 && enhancedTokenSummaries.length >= 2) {
        tags.push("smart_dex_trader");
      } else if (totalVolume >= 2000 && enhancedTokenSummaries.filter((t) => t.isProfitable).length >= 1) {
        tags.push("smart_dex_trader");
      }
      if ((ms.totalCountOfTrades || 0) >= 8 && totalVolume >= 1000) tags.push("kol");
      enhancedProfile.tags = tags;
    }

    return NextResponse.json({
      address,
      chain,
      trades: enhancedTrades,
      tokenSummaries: enhancedTokenSummaries,
      profile: enhancedProfile,
      totalTrades: enhancedProfile.totalTrades,
      blockscoutAvailable: blockscoutData?.available || false,
      blockscoutTokens: blockscoutData?.tokenHistories?.length || 0,
      blockscoutSwaps: blockscoutData?.totalSwaps || 0,
      moralisAvailable: moralisData.available,
      moralisTokenCount: moralisData.tokenBreakdown.length,
      source: dataSource,
    });
  } catch (err) {
    console.error("Wallet API error:", err);
    return NextResponse.json(
      { error: "Failed to fetch wallet data", address, trades: [], tokenSummaries: [] },
      { status: 500 }
    );
  }
}
