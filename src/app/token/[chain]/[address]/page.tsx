"use client";
import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { formatUsd, shortenAddress, sortData, pnlColor, formatRoi, timeRangeToMs } from "@/lib/utils";
import TimeRangeSelector from "@/components/TimeRangeSelector";
import SortableHeader from "@/components/SortableHeader";
import WalletTagTabs from "@/components/WalletTagTabs";
import { useAppStore } from "@/store/useAppStore";
import { SortDirection, ChainId, WalletTag } from "@/types";

interface TokenDetail {
  address: string;
  chain: ChainId;
  name: string;
  symbol: string;
  imageUrl?: string;
  priceUsd: number;
  fdvUsd: number;
  marketCapUsd: number;
  volume24hUsd: number;
  liquidity: number;
  priceChange: { m5: number; h1: number; h6: number; h24: number };
  txns24h: { buys: number; sells: number };
  topPoolAddress: string;
  topPoolName: string;
  dexUrl: string;
  pairCreatedAt: string;
}

interface Trader {
  address: string;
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
  totalTrades: number;
  realizedPnl: number;
  unrealizedPnl: number;
  realizedRoi: number;
  tags: string[];
  firstTradeAt: string;
  lastTradeAt: string;
}

interface PoolInfo {
  address: string;
  name: string;
  volume24h: number;
  liquidity: number;
  priceUsd: number;
  priceChange24h: number;
  txns24h: { buys: number; sells: number };
  createdAt?: string;
}

function TagBadge({ tag }: { tag: string }) {
  const config: Record<string, { label: string; color: string; bg: string }> = {
    whale: { label: "🐋 Whale", color: "text-neon-blue", bg: "bg-neon-blue/10 border-neon-blue/20" },
    smart_dex_trader: { label: "🎯 SDT", color: "text-neon-green", bg: "bg-neon-green/10 border-neon-green/20" },
    kol: { label: "👑 KOL", color: "text-neon-purple", bg: "bg-neon-purple/10 border-neon-purple/20" },
  };
  const c = config[tag];
  if (!c) return null;
  return (
    <span className={`px-1.5 py-0.5 rounded text-[9px] font-semibold border ${c.bg} ${c.color}`}>
      {c.label}
    </span>
  );
}

export default function TokenPage() {
  const params = useParams();
  const tokenAddress = params.address as string;
  const chainId = params.chain as ChainId;

  const [token, setToken] = useState<TokenDetail | null>(null);
  const [traders, setTraders] = useState<Trader[]>([]);
  const [pools, setPools] = useState<PoolInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sortKey, setSortKey] = useState("realizedPnl");
  const [sortDir, setSortDir] = useState<SortDirection>("desc");
  const [walletFilter, setWalletFilter] = useState<WalletTag>("all");
  const { timeRange } = useAppStore();

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/tokens/${chainId}/${tokenAddress}`);
      const data = await res.json();
      if (data.error && !data.token) throw new Error(data.error);
      setToken(data.token);
      setTraders(data.traders || []);
      setPools(data.pools || []);
    } catch (err: any) {
      setError(err.message || "Failed to fetch data");
    } finally {
      setLoading(false);
    }
  }, [chainId, tokenAddress]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Filter traders by time range
  const timeFilteredTraders = useMemo(() => {
    const cutoff = Date.now() - timeRangeToMs(timeRange);
    return traders.filter((t) => {
      const lastTrade = new Date(t.lastTradeAt).getTime();
      return lastTrade >= cutoff;
    });
  }, [traders, timeRange]);

  // Filter traders by wallet tag
  const filteredTraders = useMemo(() => {
    if (walletFilter === "all") return timeFilteredTraders;
    return timeFilteredTraders.filter((t) => t.tags && t.tags.includes(walletFilter));
  }, [timeFilteredTraders, walletFilter]);

  // Tag counts (based on time-filtered data)
  const tagCounts = useMemo(() => {
    const counts: Record<WalletTag, number> = { all: timeFilteredTraders.length, smart_dex_trader: 0, whale: 0, kol: 0 };
    for (const t of timeFilteredTraders) {
      if (t.tags?.includes("smart_dex_trader")) counts.smart_dex_trader++;
      if (t.tags?.includes("whale")) counts.whale++;
      if (t.tags?.includes("kol")) counts.kol++;
    }
    return counts;
  }, [timeFilteredTraders]);

  const sorted = useMemo(() => sortData(filteredTraders, sortKey, sortDir), [filteredTraders, sortKey, sortDir]);

  function handleSort(key: string, dir: SortDirection) {
    setSortKey(key);
    setSortDir(dir);
  }

  // Buy/sell volume totals (based on time-filtered data)
  const totalBuyVolume = timeFilteredTraders.reduce((s, t) => s + t.totalBoughtUsd, 0);
  const totalSellVolume = timeFilteredTraders.reduce((s, t) => s + t.totalSoldUsd, 0);
  const netFlow = totalBuyVolume - totalSellVolume;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-neon-green/30 border-t-neon-green rounded-full animate-spin" />
          <p className="text-sm text-gray-400">Loading real token data...</p>
        </div>
      </div>
    );
  }

  if (error || !token) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center">
          <p className="text-red-400 text-sm mb-2">{error || "Token not found"}</p>
          <button onClick={fetchData} className="text-xs text-neon-green hover:underline">Retry</button>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-gray-500 mb-4">
        <Link href="/" className="hover:text-neon-green transition-colors">Discover</Link>
        <span>/</span>
        <span className="text-white">Token Analysis</span>
      </div>

      {/* Token Header */}
      <div className="bg-dark-800 rounded-xl border border-dark-600 p-6 mb-6">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            {token.imageUrl ? (
              <img src={token.imageUrl} alt={token.symbol} className="w-12 h-12 rounded-xl" />
            ) : (
              <div className="w-12 h-12 rounded-xl bg-dark-700 flex items-center justify-center text-xl font-bold text-neon-green border border-dark-500">
                {token.symbol.charAt(0)}
              </div>
            )}
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-white">{token.symbol}</h1>
                <span className="text-sm text-gray-400">{token.name}</span>
                <span className="px-1.5 py-0.5 rounded text-[9px] bg-neon-green/10 text-neon-green border border-neon-green/20 font-semibold">LIVE</span>
              </div>
              <p className="text-xs text-gray-500 font-mono mt-0.5">{tokenAddress}</p>
              {token.dexUrl && (
                <a href={token.dexUrl} target="_blank" rel="noopener noreferrer" className="text-[10px] text-neon-blue hover:underline mt-0.5 inline-block">
                  View on DexScreener ↗
                </a>
              )}
            </div>
          </div>

          {/* Price Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <div className="text-[10px] text-gray-500 uppercase">Price</div>
              <div className="text-lg font-bold text-white">${token.priceUsd < 0.01 ? token.priceUsd.toExponential(2) : token.priceUsd.toLocaleString(undefined, { maximumFractionDigits: 6 })}</div>
            </div>
            <div>
              <div className="text-[10px] text-gray-500 uppercase">24h Change</div>
              <div className={`text-lg font-bold ${pnlColor(token.priceChange.h24)}`}>
                {token.priceChange.h24 > 0 ? "+" : ""}{token.priceChange.h24.toFixed(2)}%
              </div>
            </div>
            <div>
              <div className="text-[10px] text-gray-500 uppercase">Market Cap</div>
              <div className="text-sm font-bold text-white">{formatUsd(token.marketCapUsd)}</div>
            </div>
            <div>
              <div className="text-[10px] text-gray-500 uppercase">Volume 24h</div>
              <div className="text-sm font-bold text-white">{formatUsd(token.volume24hUsd)}</div>
            </div>
          </div>
        </div>

        {/* Extra stats row */}
        <div className="grid grid-cols-2 md:grid-cols-6 gap-3 mt-4 pt-4 border-t border-dark-600">
          <div>
            <div className="text-[10px] text-gray-500 uppercase">Liquidity</div>
            <div className="text-sm font-semibold text-white">{formatUsd(token.liquidity)}</div>
          </div>
          <div>
            <div className="text-[10px] text-gray-500 uppercase">FDV</div>
            <div className="text-sm font-semibold text-white">{formatUsd(token.fdvUsd)}</div>
          </div>
          <div>
            <div className="text-[10px] text-gray-500 uppercase">5m</div>
            <div className={`text-sm font-semibold ${pnlColor(token.priceChange.m5)}`}>
              {token.priceChange.m5 > 0 ? "+" : ""}{token.priceChange.m5.toFixed(2)}%
            </div>
          </div>
          <div>
            <div className="text-[10px] text-gray-500 uppercase">1h</div>
            <div className={`text-sm font-semibold ${pnlColor(token.priceChange.h1)}`}>
              {token.priceChange.h1 > 0 ? "+" : ""}{token.priceChange.h1.toFixed(2)}%
            </div>
          </div>
          <div>
            <div className="text-[10px] text-gray-500 uppercase">Buy Vol 24h</div>
            <div className="text-sm font-semibold text-neon-green">{formatUsd(token.volume24hUsd * (token.txns24h.buys / Math.max(token.txns24h.buys + token.txns24h.sells, 1)))}</div>
          </div>
          <div>
            <div className="text-[10px] text-gray-500 uppercase">Sell Vol 24h</div>
            <div className="text-sm font-semibold text-neon-red">{formatUsd(token.volume24hUsd * (token.txns24h.sells / Math.max(token.txns24h.buys + token.txns24h.sells, 1)))}</div>
          </div>
        </div>
      </div>

      {/* Volume Summary Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <div className="bg-dark-800 rounded-xl border border-dark-600 p-4">
          <div className="text-[10px] text-gray-500 uppercase">Total Buy Volume</div>
          <div className="text-base font-bold text-neon-green">{formatUsd(totalBuyVolume)}</div>
        </div>
        <div className="bg-dark-800 rounded-xl border border-dark-600 p-4">
          <div className="text-[10px] text-gray-500 uppercase">Total Sell Volume</div>
          <div className="text-base font-bold text-neon-red">{formatUsd(totalSellVolume)}</div>
        </div>
        <div className="bg-dark-800 rounded-xl border border-dark-600 p-4">
          <div className="text-[10px] text-gray-500 uppercase">Net Flow</div>
          <div className={`text-base font-bold ${pnlColor(netFlow)}`}>{formatUsd(netFlow)}</div>
        </div>
        <div className="bg-dark-800 rounded-xl border border-dark-600 p-4">
          <div className="text-[10px] text-gray-500 uppercase">Wallets Found</div>
          <div className="text-base font-bold text-white">{traders.length}</div>
        </div>
      </div>

      {/* Pools */}
      {pools.length > 0 && (
        <div className="mb-6">
          <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">Top Pools</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {pools.slice(0, 6).map((pool) => (
              <div key={pool.address} className="bg-dark-700 rounded-xl border border-dark-600 p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold text-white">{pool.name}</span>
                  <span className={`text-xs font-bold ${pnlColor(pool.priceChange24h)}`}>
                    {pool.priceChange24h > 0 ? "+" : ""}{pool.priceChange24h.toFixed(2)}%
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="text-[10px] text-gray-500">Volume 24h</div>
                    <div className="text-xs font-medium text-white">{formatUsd(pool.volume24h)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-gray-500">Liquidity</div>
                    <div className="text-xs font-medium text-white">{formatUsd(pool.liquidity)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-gray-500">Buy Vol</div>
                    <div className="text-xs font-medium text-neon-green">{formatUsd(pool.volume24h * (pool.txns24h.buys / Math.max(pool.txns24h.buys + pool.txns24h.sells, 1)))}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-gray-500">Sell Vol</div>
                    <div className="text-xs font-medium text-neon-red">{formatUsd(pool.volume24h * (pool.txns24h.sells / Math.max(pool.txns24h.buys + pool.txns24h.sells, 1)))}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Controls: Tabs + Refresh + TimeRange */}
      <div className="flex flex-col gap-3 mb-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">
            Top Traders ({filteredTraders.length} wallets)
          </h2>
          <div className="flex items-center gap-2">
            <button onClick={fetchData} className="px-3 py-1.5 rounded-lg text-xs bg-dark-700 text-gray-300 hover:text-white border border-dark-600 hover:border-neon-green/30 transition-all">
              🔄 Refresh
            </button>
            <TimeRangeSelector />
          </div>
        </div>
        <WalletTagTabs current={walletFilter} onChange={setWalletFilter} counts={tagCounts} />
      </div>

      {/* Trader Table */}
      <div className="bg-dark-800 rounded-xl border border-dark-600 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-dark-600">
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Wallet</th>
                <SortableHeader label="Realized PnL" sortKey="realizedPnl" currentSortKey={sortKey} currentDirection={sortDir} onSort={handleSort} />
                <SortableHeader label="Unrealized PnL" sortKey="unrealizedPnl" currentSortKey={sortKey} currentDirection={sortDir} onSort={handleSort} />
                <SortableHeader label="ROI" sortKey="realizedRoi" currentSortKey={sortKey} currentDirection={sortDir} onSort={handleSort} />
                <SortableHeader label="Avg Buy" sortKey="avgBuyPrice" currentSortKey={sortKey} currentDirection={sortDir} onSort={handleSort} />
                <SortableHeader label="Min Buy" sortKey="minBuyUsd" currentSortKey={sortKey} currentDirection={sortDir} onSort={handleSort} />
                <SortableHeader label="Max Buy" sortKey="maxBuyUsd" currentSortKey={sortKey} currentDirection={sortDir} onSort={handleSort} />
                <SortableHeader label="Buy Vol" sortKey="totalBoughtUsd" currentSortKey={sortKey} currentDirection={sortDir} onSort={handleSort} />
                <SortableHeader label="Sell Vol" sortKey="totalSoldUsd" currentSortKey={sortKey} currentDirection={sortDir} onSort={handleSort} />
                <SortableHeader label="Trades" sortKey="totalTrades" currentSortKey={sortKey} currentDirection={sortDir} onSort={handleSort} />
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Last Trade</th>
              </tr>
            </thead>
            <tbody>
              {sorted.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-4 py-8 text-center text-gray-500 text-sm">
                    {walletFilter !== "all"
                      ? `No ${walletFilter === "smart_dex_trader" ? "Smart DEX Traders" : walletFilter === "whale" ? "Whales" : "KOLs"} found for this token.`
                      : "No trader data available yet. Try a different token."}
                  </td>
                </tr>
              ) : (
                sorted.map((trader, i) => (
                  <tr key={trader.address + i} className="border-b border-dark-700/50 hover:bg-dark-700/30 transition-colors">
                    <td className="px-4 py-3">
                      <Link href={`/wallet/${trader.address}?chain=${chainId}&token=${tokenAddress}`} className="group">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-mono text-neon-blue hover:text-neon-green transition-colors">
                            {shortenAddress(trader.address)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 mt-0.5">
                          {trader.tags?.map((tag) => <TagBadge key={tag} tag={tag} />)}
                          {(!trader.tags || trader.tags.length === 0) && (
                            <span className="text-[10px] text-gray-600">{trader.totalTrades} trades</span>
                          )}
                        </div>
                      </Link>
                    </td>
                    <td className={`px-4 py-3 text-sm font-medium ${pnlColor(trader.realizedPnl)}`}>
                      {formatUsd(trader.realizedPnl)}
                    </td>
                    <td className={`px-4 py-3 text-sm font-medium ${pnlColor(trader.unrealizedPnl)}`}>
                      {formatUsd(trader.unrealizedPnl)}
                    </td>
                    <td className={`px-4 py-3 text-sm font-medium ${pnlColor(trader.realizedRoi)}`}>
                      {formatRoi(trader.realizedRoi)}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-300">{formatUsd(trader.avgBuyPrice)}</td>
                    <td className="px-4 py-3 text-xs text-gray-400">{formatUsd(trader.minBuyUsd)}</td>
                    <td className="px-4 py-3 text-xs text-gray-400">{formatUsd(trader.maxBuyUsd)}</td>
                    <td className="px-4 py-3 text-sm text-neon-green font-medium">{formatUsd(trader.totalBoughtUsd)}</td>
                    <td className="px-4 py-3 text-sm text-neon-red font-medium">{formatUsd(trader.totalSoldUsd)}</td>
                    <td className="px-4 py-3 text-sm text-gray-300">{trader.totalTrades}</td>
                    <td className="px-4 py-3 text-[10px] text-gray-500">
                      {new Date(trader.lastTradeAt).toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
