"use client";
import React, { useState, useMemo, useEffect, useCallback } from "react";
import Link from "next/link";
import { useAppStore } from "@/store/useAppStore";
import { formatUsd, formatPrice, sortData, pnlColor } from "@/lib/utils";
import TimeRangeSelector from "@/components/TimeRangeSelector";
import SortableHeader from "@/components/SortableHeader";
import { SortDirection, Token } from "@/types";

const ITEMS_PER_PAGE = 25;

const CATEGORIES = [
  { id: "all", label: "🔥 All", description: "Trending + New + Top" },
  { id: "trending", label: "📈 Trending", description: "Most popular right now" },
  { id: "new", label: "🆕 New Pools", description: "Recently created" },
  { id: "top", label: "🏆 Top Volume", description: "Highest 24h volume" },
  { id: "boosted", label: "🚀 Boosted", description: "DexScreener boosted" },
];

function TokenLogo({ token }: { token: Token }) {
  const [imgError, setImgError] = useState(false);

  if (token.icon && !imgError) {
    return (
      <img
        src={token.icon}
        alt={token.symbol}
        width={28}
        height={28}
        className="w-7 h-7 rounded-full object-cover bg-dark-600"
        onError={() => setImgError(true)}
        loading="lazy"
      />
    );
  }

  const colors = ["#FF6B6B", "#4ECDC4", "#45B7D1", "#96CEB4", "#FFEAA7", "#DDA0DD", "#98D8C8", "#F7DC6F"];
  const colorIdx = token.symbol.charCodeAt(0) % colors.length;

  return (
    <div
      className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold"
      style={{ backgroundColor: colors[colorIdx] + "30", color: colors[colorIdx] }}
    >
      {token.symbol.charAt(0)}
    </div>
  );
}

function formatAge(isoDate?: string): string {
  if (!isoDate) return "—";
  const diff = Date.now() - new Date(isoDate).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d`;
  return `${Math.floor(days / 30)}mo`;
}

function formatPriceChange(val?: number): { text: string; className: string } {
  if (val === undefined || val === null) return { text: "—", className: "text-gray-500" };
  const sign = val >= 0 ? "+" : "";
  return {
    text: `${sign}${val.toFixed(2)}%`,
    className: val > 0 ? "text-neon-green" : val < 0 ? "text-neon-red" : "text-gray-400",
  };
}

function formatCompact(n: number): string {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  if (n > 0) return `$${n.toFixed(0)}`;
  return "—";
}

export default function HomePage() {
  const { chain } = useAppStore();
  const [sortKey, setSortKey] = useState("volume24h");
  const [sortDir, setSortDir] = useState<SortDirection>("desc");
  const [tokens, setTokens] = useState<Token[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState("all");
  const [source, setSource] = useState("");
  const [localSearch, setLocalSearch] = useState("");
  const [searchTimer, setSearchTimer] = useState<NodeJS.Timeout | null>(null);

  const fetchTokens = useCallback(async (searchOverride?: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ chain, category });
      const q = searchOverride !== undefined ? searchOverride : localSearch;
      if (q.trim()) params.set("q", q.trim());

      const res = await fetch(`/api/tokens?${params}`);
      const data = await res.json();
      setTokens(data.tokens || []);
      setSource(data.source || "");
      setPage(1);
    } catch {
      setTokens([]);
      setSource("error");
    } finally {
      setLoading(false);
    }
  }, [chain, category, localSearch]);

  useEffect(() => {
    fetchTokens();
  }, [chain, category]);

  function handleSearch(val: string) {
    setLocalSearch(val);
    if (searchTimer) clearTimeout(searchTimer);
    if (val.trim().length >= 2) {
      const timer = setTimeout(() => fetchTokens(val), 600);
      setSearchTimer(timer);
    } else if (val.trim().length === 0) {
      fetchTokens("");
    }
  }

  const sorted = useMemo(() => sortData(tokens, sortKey, sortDir), [tokens, sortKey, sortDir]);
  const totalPages = Math.ceil(sorted.length / ITEMS_PER_PAGE);
  const paginatedTokens = useMemo(() => {
    const start = (page - 1) * ITEMS_PER_PAGE;
    return sorted.slice(start, start + ITEMS_PER_PAGE);
  }, [sorted, page]);

  function handleSort(key: string, dir: SortDirection) {
    setSortKey(key);
    setSortDir(dir);
  }

  return (
    <div>
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            💎 Discover Tokens
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Real-time DEX token discovery — find hidden gems early
          </p>
        </div>
        <div className="flex items-center gap-3">
          {source && (
            <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
              source === "live" ? "bg-neon-green/10 text-neon-green" :
              source === "dexscreener" ? "bg-neon-blue/10 text-neon-blue" :
              "bg-yellow-500/10 text-yellow-500"
            }`}>
              {source === "live" ? "● LIVE" : source === "dexscreener" ? "● DEX" : "● MOCK"}
            </span>
          )}
          <TimeRangeSelector />
        </div>
      </div>

      {/* Search + Category Tabs */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 mb-4">
        <div className="relative w-full sm:w-72">
          <input
            type="text"
            value={localSearch}
            onChange={(e) => handleSearch(e.target.value)}
            placeholder="Search any token or contract..."
            className="w-full bg-dark-800 border border-dark-600 rounded-lg px-3 py-2 pl-9 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-neon-green/50"
          />
          <svg className="absolute left-3 top-2.5 w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          {localSearch && (
            <button onClick={() => handleSearch("")} className="absolute right-3 top-2.5 text-gray-500 hover:text-white">✕</button>
          )}
        </div>

        <div className="flex items-center gap-1 overflow-x-auto">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => { setCategory(cat.id); setLocalSearch(""); }}
              className={`px-3 py-1.5 text-xs rounded-lg whitespace-nowrap transition-colors ${
                category === cat.id
                  ? "bg-neon-green/15 text-neon-green border border-neon-green/30 font-medium"
                  : "bg-dark-800 text-gray-400 border border-dark-600 hover:bg-dark-700 hover:text-white"
              }`}
              title={cat.description}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <button
          onClick={() => fetchTokens()}
          disabled={loading}
          className="px-3 py-1.5 text-xs rounded-lg bg-dark-800 border border-dark-600 text-gray-400 hover:bg-dark-700 hover:text-white disabled:opacity-50 transition-colors"
        >
          {loading ? "⏳" : "🔄"} Refresh
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <div className="bg-dark-800 rounded-xl border border-dark-600 p-4">
          <div className="text-xs text-gray-500 mb-1">Total Volume 24h</div>
          <div className="text-lg font-bold text-neon-blue">
            {formatCompact(sorted.reduce((s, t) => s + (t.volume24h || 0), 0))}
          </div>
        </div>
        <div className="bg-dark-800 rounded-xl border border-dark-600 p-4">
          <div className="text-xs text-gray-500 mb-1">Total Buy Volume</div>
          <div className="text-lg font-bold text-neon-green">{formatUsd(sorted.reduce((s, t) => s + t.buyVolume, 0))}</div>
        </div>
        <div className="bg-dark-800 rounded-xl border border-dark-600 p-4">
          <div className="text-xs text-gray-500 mb-1">Net Flow</div>
          <div className={`text-lg font-bold ${pnlColor(sorted.reduce((s, t) => s + t.netVolume, 0))}`}>
            {formatUsd(sorted.reduce((s, t) => s + t.netVolume, 0))}
          </div>
        </div>
        <div className="bg-dark-800 rounded-xl border border-dark-600 p-4">
          <div className="text-xs text-gray-500 mb-1">Tokens Found</div>
          <div className="text-lg font-bold text-white">{sorted.length}</div>
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-dark-800 rounded-xl border border-dark-600 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="flex flex-col items-center gap-3">
              <div className="w-8 h-8 border-2 border-neon-green/30 border-t-neon-green rounded-full animate-spin" />
              <span className="text-sm text-gray-500">Fetching tokens from DEX...</span>
            </div>
          </div>
        ) : sorted.length === 0 ? (
          <div className="flex items-center justify-center py-20">
            <div className="text-center">
              <div className="text-4xl mb-2">🔍</div>
              <div className="text-gray-400">No tokens found</div>
              <div className="text-xs text-gray-600 mt-1">Try a different chain or category</div>
            </div>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-dark-600">
                    <th className="px-3 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider w-8">#</th>
                    <th className="px-3 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider min-w-[180px]">Token</th>
                    <SortableHeader label="Price" sortKey="price" currentSortKey={sortKey} currentDirection={sortDir} onSort={handleSort} />
                    <SortableHeader label="24h %" sortKey="priceChange24h" currentSortKey={sortKey} currentDirection={sortDir} onSort={handleSort} />
                    <SortableHeader label="Mcap / FDV" tooltip="Market Cap or FDV" sortKey="marketCap" currentSortKey={sortKey} currentDirection={sortDir} onSort={handleSort} />
                    <SortableHeader label="Liquidity" sortKey="liquidity" currentSortKey={sortKey} currentDirection={sortDir} onSort={handleSort} />
                    <SortableHeader label="Vol 24h" sortKey="volume24h" currentSortKey={sortKey} currentDirection={sortDir} onSort={handleSort} />
                    <SortableHeader label="Buy Vol" tooltip="24h buy volume" sortKey="buyVolume" currentSortKey={sortKey} currentDirection={sortDir} onSort={handleSort} />
                    <SortableHeader label="Sell Vol" tooltip="24h sell volume" sortKey="sellVolume" currentSortKey={sortKey} currentDirection={sortDir} onSort={handleSort} />
                    <th className="px-3 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Age</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedTokens.map((token, i) => {
                    const change24h = formatPriceChange(token.priceChange24h);
                    const mcap = token.marketCap || token.fdv || 0;
                    return (
                      <tr key={token.address + (token.pairAddress || "") + i} className="border-b border-dark-700/50 hover:bg-dark-700/30 transition-colors">
                        <td className="px-3 py-3 text-xs text-gray-500 font-medium">{(page - 1) * ITEMS_PER_PAGE + i + 1}</td>
                        <td className="px-3 py-3">
                          <Link href={`/token/${token.chain}/${token.address}`} className="flex items-center gap-2 hover:text-neon-green transition-colors">
                            <TokenLogo token={token} />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-sm font-medium text-white truncate">{token.symbol}</span>
                                {token.dexId && (
                                  <span className="text-[9px] px-1 py-0.5 rounded bg-dark-600 text-gray-500 uppercase">{token.dexId}</span>
                                )}
                              </div>
                              <div className="text-[11px] text-gray-500 truncate max-w-[140px]">{token.name}</div>
                            </div>
                          </Link>
                        </td>
                        <td className="px-3 py-3 text-sm text-gray-300 font-medium">{formatPrice(token.price)}</td>
                        <td className={`px-3 py-3 text-sm font-medium ${change24h.className}`}>{change24h.text}</td>
                        <td className="px-3 py-3 text-sm text-gray-300">{formatCompact(mcap)}</td>
                        <td className="px-3 py-3 text-sm text-gray-300">{formatCompact(token.liquidity || 0)}</td>
                        <td className="px-3 py-3 text-sm text-neon-blue font-medium">{formatCompact(token.volume24h || 0)}</td>
                        <td className="px-3 py-3 text-sm text-neon-green">{formatCompact(token.buyVolume || 0)}</td>
                        <td className="px-3 py-3 text-sm text-neon-red">{formatCompact(token.sellVolume || 0)}</td>
                        <td className="px-3 py-3 text-xs text-gray-500">{formatAge(token.pairCreatedAt)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-dark-600">
                <div className="text-sm text-gray-500">
                  Showing {(page - 1) * ITEMS_PER_PAGE + 1}–{Math.min(page * ITEMS_PER_PAGE, sorted.length)} of {sorted.length} tokens
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => setPage(1)} disabled={page === 1} className="px-2 py-1 text-xs rounded bg-dark-700 text-gray-400 hover:bg-dark-600 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors">««</button>
                  <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="px-2 py-1 text-xs rounded bg-dark-700 text-gray-400 hover:bg-dark-600 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors">«</button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 2)
                    .reduce<(number | string)[]>((acc, p, idx, arr) => {
                      if (idx > 0 && p - (arr[idx - 1] as number) > 1) acc.push("...");
                      acc.push(p);
                      return acc;
                    }, [])
                    .map((p, idx) =>
                      typeof p === "string" ? (
                        <span key={`dots-${idx}`} className="px-1 text-xs text-gray-600">…</span>
                      ) : (
                        <button key={p} onClick={() => setPage(p)} className={`px-2.5 py-1 text-xs rounded transition-colors ${page === p ? "bg-neon-green/20 text-neon-green font-bold border border-neon-green/30" : "bg-dark-700 text-gray-400 hover:bg-dark-600 hover:text-white"}`}>{p}</button>
                      )
                    )}
                  <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="px-2 py-1 text-xs rounded bg-dark-700 text-gray-400 hover:bg-dark-600 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors">»</button>
                  <button onClick={() => setPage(totalPages)} disabled={page === totalPages} className="px-2 py-1 text-xs rounded bg-dark-700 text-gray-400 hover:bg-dark-600 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors">»»</button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
