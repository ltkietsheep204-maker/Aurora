"use client";
import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useAppStore } from "@/store/useAppStore";
import { formatUsd, sortData, pnlColor } from "@/lib/utils";
import SortableHeader from "@/components/SortableHeader";
import { SmartMoneyTab, SortDirection, ChainId } from "@/types";
import { CHAINS } from "@/lib/constants";
import Link from "next/link";

interface SmartMoneyToken {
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

const TABS: { id: SmartMoneyTab; label: string; icon: string }[] = [
  { id: "accumulation", label: "Smart Money Accumulation", icon: "💰" },
  { id: "gems", label: "Gems of Smart Traders", icon: "💎" },
  { id: "hot_pairs", label: "Hot Pairs", icon: "🔥" },
  { id: "top_traders", label: "Top Volume", icon: "🏆" },
];

export default function SmartMoneyPage() {
  const { chain } = useAppStore();
  const [selectedChain, setSelectedChain] = useState<ChainId>(chain);
  const [activeTab, setActiveTab] = useState<SmartMoneyTab>("accumulation");
  const [sortKey, setSortKey] = useState("volume24h");
  const [sortDir, setSortDir] = useState<SortDirection>("desc");
  const [tokens, setTokens] = useState<SmartMoneyToken[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/smart-money?chain=${selectedChain}`);
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setTokens(data.tokens || []);
    } catch (err: any) {
      setError(err.message || "Failed to fetch data");
    } finally {
      setLoading(false);
    }
  }, [selectedChain]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Filter by tab
  const filtered = useMemo(() => {
    switch (activeTab) {
      case "accumulation":
        // Tokens where buys > sells (accumulation)
        return tokens.filter((t) => t.buys24h > t.sells24h);
      case "gems":
        // Low cap gems with high volume relative to MC
        return tokens.filter((t) => t.marketCap > 0 && t.marketCap < 10_000_000 && t.volume24h > 5000);
      case "hot_pairs":
        // Most active pairs
        return [...tokens].sort((a, b) => (b.buys24h + b.sells24h) - (a.buys24h + a.sells24h));
      case "top_traders":
        return [...tokens].sort((a, b) => b.volume24h - a.volume24h);
      default:
        return tokens;
    }
  }, [tokens, activeTab]);

  const sorted = useMemo(() => sortData(filtered, sortKey, sortDir), [filtered, sortKey, sortDir]);

  function handleSort(key: string, dir: SortDirection) {
    setSortKey(key);
    setSortDir(dir);
  }

  return (
    <div>
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            💰 Smart Money
            <span className="px-1.5 py-0.5 rounded text-[9px] bg-neon-green/10 text-neon-green border border-neon-green/20 font-semibold">LIVE</span>
          </h1>
          <p className="text-sm text-gray-500 mt-1">Track real smart money activity on trending pools</p>
        </div>
        <button onClick={fetchData} className="px-3 py-1.5 rounded-lg text-xs bg-dark-700 text-gray-300 hover:text-white border border-dark-600 hover:border-neon-green/30 transition-all">
          🔄 Refresh
        </button>
      </div>

      {/* Chain selector */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        {CHAINS.map((c) => (
          <button
            key={c.id}
            onClick={() => setSelectedChain(c.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 ${
              selectedChain === c.id
                ? "bg-neon-green/10 text-neon-green border border-neon-green/20"
                : "text-gray-400 hover:text-white bg-dark-700 border border-dark-600"
            }`}
          >
            <span>{c.icon}</span>
            <span>{c.name}</span>
          </button>
        ))}
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-1 mb-6 bg-dark-800 rounded-xl border border-dark-600 p-1.5">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-3 py-2 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 ${
              activeTab === tab.id
                ? "bg-neon-green/10 text-neon-green border border-neon-green/20"
                : "text-gray-400 hover:text-white hover:bg-dark-600"
            }`}
          >
            <span>{tab.icon}</span>
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-16">
          <div className="flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-2 border-neon-green/30 border-t-neon-green rounded-full animate-spin" />
            <p className="text-sm text-gray-400">Loading real-time smart money data...</p>
          </div>
        </div>
      )}

      {/* Error */}
      {!loading && error && (
        <div className="flex items-center justify-center py-12">
          <div className="text-center">
            <p className="text-red-400 text-sm mb-2">{error}</p>
            <button onClick={fetchData} className="text-xs text-neon-green hover:underline">Retry</button>
          </div>
        </div>
      )}

      {/* Content */}
      {!loading && !error && (
        <div className="bg-dark-800 rounded-xl border border-dark-600 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-dark-600">
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Token</th>
                  <SortableHeader label="Price" sortKey="priceUsd" currentSortKey={sortKey} currentDirection={sortDir} onSort={handleSort} />
                  <SortableHeader label="24h Change" sortKey="priceChange24h" currentSortKey={sortKey} currentDirection={sortDir} onSort={handleSort} />
                  <SortableHeader label="Volume 24h" sortKey="volume24h" currentSortKey={sortKey} currentDirection={sortDir} onSort={handleSort} />
                  <SortableHeader label="Liquidity" sortKey="liquidity" currentSortKey={sortKey} currentDirection={sortDir} onSort={handleSort} />
                  <SortableHeader label="Market Cap" sortKey="marketCap" currentSortKey={sortKey} currentDirection={sortDir} onSort={handleSort} />
                  <SortableHeader label="Buys 24h" sortKey="buys24h" currentSortKey={sortKey} currentDirection={sortDir} onSort={handleSort} />
                  <SortableHeader label="Sells 24h" sortKey="sells24h" currentSortKey={sortKey} currentDirection={sortDir} onSort={handleSort} />
                  <SortableHeader label="Buyers" sortKey="buyers24h" currentSortKey={sortKey} currentDirection={sortDir} onSort={handleSort} />
                </tr>
              </thead>
              <tbody>
                {sorted.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-gray-500 text-sm">
                      No tokens match the current filter.
                    </td>
                  </tr>
                ) : (
                  sorted.map((token, i) => (
                    <tr key={token.address + i} className="border-b border-dark-700/50 hover:bg-dark-700/30 transition-colors">
                      <td className="px-4 py-3">
                        <Link href={`/token/${selectedChain}/${token.address}`} className="flex items-center gap-2 hover:text-neon-green transition-colors">
                          <div className="w-7 h-7 rounded-full bg-dark-600 flex items-center justify-center text-xs font-bold text-gray-300">
                            {token.symbol.charAt(0)}
                          </div>
                          <div>
                            <div className="text-sm font-medium text-white">{token.symbol}</div>
                            <div className="text-[10px] text-gray-500">{token.poolName}</div>
                          </div>
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-sm text-white font-medium">
                        ${token.priceUsd < 0.01 ? token.priceUsd.toExponential(2) : token.priceUsd.toLocaleString(undefined, { maximumFractionDigits: 6 })}
                      </td>
                      <td className={`px-4 py-3 text-sm font-medium ${pnlColor(token.priceChange24h)}`}>
                        {token.priceChange24h > 0 ? "+" : ""}{token.priceChange24h.toFixed(2)}%
                      </td>
                      <td className="px-4 py-3 text-sm text-white font-bold">{formatUsd(token.volume24h)}</td>
                      <td className="px-4 py-3 text-sm text-gray-300">{formatUsd(token.liquidity)}</td>
                      <td className="px-4 py-3 text-sm text-gray-300">{formatUsd(token.marketCap)}</td>
                      <td className="px-4 py-3 text-sm text-neon-green font-medium">{token.buys24h.toLocaleString()}</td>
                      <td className="px-4 py-3 text-sm text-neon-red font-medium">{token.sells24h.toLocaleString()}</td>
                      <td className="px-4 py-3 text-sm text-gray-300">{token.buyers24h}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
