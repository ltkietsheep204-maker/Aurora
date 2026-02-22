"use client";
import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { formatUsd, shortenAddress, sortData, pnlColor, formatRoi } from "@/lib/utils";
import SortableHeader from "@/components/SortableHeader";
import WinRateChart from "@/components/WinRateChart";
import { SortDirection, ChainId } from "@/types";
import { CHAINS } from "@/lib/constants";
import { useAppStore } from "@/store/useAppStore";

interface RealTrade {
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

interface TokenSummary {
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

interface WalletProfile {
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

function TagBadge({ tag }: { tag: string }) {
  const config: Record<string, { label: string; color: string; bg: string }> = {
    whale: { label: "🐋 Whale", color: "text-neon-blue", bg: "bg-neon-blue/10 border-neon-blue/20" },
    smart_dex_trader: { label: "🎯 Smart DEX Trader", color: "text-neon-green", bg: "bg-neon-green/10 border-neon-green/20" },
    kol: { label: "👑 KOL", color: "text-neon-purple", bg: "bg-neon-purple/10 border-neon-purple/20" },
  };
  const c = config[tag];
  if (!c) return null;
  return (
    <span className={`px-2 py-1 rounded-lg text-xs font-semibold border ${c.bg} ${c.color}`}>
      {c.label}
    </span>
  );
}

const CHAIN_EXPLORERS: Record<string, { tx: string; addr: string }> = {
  ethereum: { tx: "https://etherscan.io/tx/", addr: "https://etherscan.io/address/" },
  solana: { tx: "https://solscan.io/tx/", addr: "https://solscan.io/account/" },
  base: { tx: "https://basescan.org/tx/", addr: "https://basescan.org/address/" },
  bnb: { tx: "https://bscscan.com/tx/", addr: "https://bscscan.com/address/" },
  arbitrum: { tx: "https://arbiscan.io/tx/", addr: "https://arbiscan.io/address/" },
  polygon: { tx: "https://polygonscan.com/tx/", addr: "https://polygonscan.com/address/" },
  avalanche: { tx: "https://snowscan.xyz/tx/", addr: "https://snowscan.xyz/address/" },
  optimism: { tx: "https://optimistic.etherscan.io/tx/", addr: "https://optimistic.etherscan.io/address/" },
};

export default function WalletPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const walletAddress = params.address as string;
  const { chain } = useAppStore();

  // Read referrer chain and token from URL if navigating from token page
  const refChain = searchParams.get("chain") as ChainId | null;
  const refToken = searchParams.get("token") || undefined;

  const [trades, setTrades] = useState<RealTrade[]>([]);
  const [tokenSummaries, setTokenSummaries] = useState<TokenSummary[]>([]);
  const [profile, setProfile] = useState<WalletProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [selectedChain, setSelectedChain] = useState<ChainId>(refChain || chain);
  const [sortKey, setSortKey] = useState("realizedPnl");
  const [sortDir, setSortDir] = useState<SortDirection>("desc");
  const [activeSection, setActiveSection] = useState<"tokens" | "trades">("tokens");
  const [dataSource, setDataSource] = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const tokenParam = refToken ? `&token=${refToken}` : "";
      const res = await fetch(`/api/wallets/${walletAddress}?chain=${selectedChain}${tokenParam}`);
      const data = await res.json();
      if (data.error && !data.trades) throw new Error(data.error);
      setTrades(data.trades || []);
      setTokenSummaries(data.tokenSummaries || []);
      setProfile(data.profile || null);
      setDataSource(data.source || "pool_scan");
    } catch (err: any) {
      setError(err.message || "Failed to fetch wallet data");
    } finally {
      setLoading(false);
    }
  }, [walletAddress, selectedChain, refToken]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(walletAddress);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = walletAddress;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [walletAddress]);

  const sortedTokens = useMemo(() => sortData(tokenSummaries, sortKey, sortDir), [tokenSummaries, sortKey, sortDir]);
  const sortedTrades = useMemo(() => sortData(trades, sortKey === "realizedPnl" ? "volumeUsd" : sortKey, sortDir), [trades, sortKey, sortDir]);

  function handleSort(key: string, dir: SortDirection) {
    setSortKey(key);
    setSortDir(dir);
  }

  // Profile stats
  const totalBuyVolume = profile?.totalBuyVolume || trades.filter((t) => t.kind === "buy").reduce((s, t) => s + t.volumeUsd, 0);
  const totalSellVolume = profile?.totalSellVolume || trades.filter((t) => t.kind === "sell").reduce((s, t) => s + t.volumeUsd, 0);
  const totalRealizedPnl = profile?.totalRealizedPnl || tokenSummaries.reduce((s, t) => s + t.realizedPnl, 0);
  const totalUnrealizedPnl = profile?.totalUnrealizedPnl || tokenSummaries.reduce((s, t) => s + t.unrealizedPnl, 0);
  const winRate = profile?.winRate || 0;
  const profitableTokens = tokenSummaries.filter((t) => t.isProfitable).length;
  const losingTokens = tokenSummaries.filter((t) => !t.isProfitable).length;
  const holdingTokens = tokenSummaries.filter((t) => t.holdingTokens > 0).length;
  const explorer = CHAIN_EXPLORERS[selectedChain] || CHAIN_EXPLORERS.ethereum;

  return (
    <div>
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-gray-500 mb-4">
        <Link href="/" className="hover:text-neon-green transition-colors">Discover</Link>
        <span>/</span>
        <span className="text-white">Wallet Analysis</span>
      </div>

      {/* Wallet Header */}
      <div className="bg-dark-800 rounded-xl border border-dark-600 p-6 mb-6">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-neon-green/20 to-neon-blue/20 flex items-center justify-center border border-dark-500">
              <span className="text-2xl">👛</span>
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg font-bold text-white font-mono">{shortenAddress(walletAddress)}</h1>
                <button onClick={handleCopy} className="text-xs text-gray-500 hover:text-white transition-colors" title="Copy address">{copied ? "✅" : "📋"}</button>
                {profile?.tags?.map((tag) => <TagBadge key={tag} tag={tag} />)}
                <span className={`px-1.5 py-0.5 rounded text-[9px] border font-semibold ${
                  loading ? "bg-yellow-500/10 text-yellow-500 border-yellow-500/20" :
                  dataSource.includes("blockscout") ? "bg-neon-purple/10 text-neon-purple border-neon-purple/20" :
                  dataSource.includes("moralis") ? "bg-neon-blue/10 text-neon-blue border-neon-blue/20" :
                  "bg-neon-green/10 text-neon-green border-neon-green/20"
                }`}>
                  {loading ? "LOADING..." :
                    dataSource.includes("blockscout") ? "📜 FULL HISTORY" :
                    dataSource.includes("moralis") ? "MORALIS + LIVE" : "LIVE DATA"}
                </span>
              </div>
              <p className="text-[10px] text-gray-500 font-mono mt-0.5 break-all max-w-md">{walletAddress}</p>
              <a href={`${explorer.addr}${walletAddress}`} target="_blank" rel="noopener noreferrer" className="text-[10px] text-neon-blue hover:underline mt-0.5 inline-block">
                View on Explorer ↗
              </a>
            </div>
          </div>

          {/* Win Rate Chart */}
          <div className="flex items-center gap-6">
            <WinRateChart winRate={winRate} size={90} />
            <div>
              <div className="text-[10px] text-gray-500 uppercase">Win Rate</div>
              <div className="text-lg font-bold text-white">{Math.round(winRate * 100)}%</div>
              <div className="text-[10px] text-gray-500 mt-0.5">
                <span className="text-neon-green">{profitableTokens}W</span>
                <span className="text-gray-600"> / </span>
                <span className="text-neon-red">{losingTokens}L</span>
                {holdingTokens > 0 && (
                  <>
                    <span className="text-gray-600"> / </span>
                    <span className="text-yellow-400">{holdingTokens}H</span>
                  </>
                )}
              </div>
              <div className="text-[9px] text-gray-600 mt-0.5">Based on {tokenSummaries.length} most recent tokens</div>
            </div>
          </div>
        </div>
      </div>

      {/* PnL Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-3 mb-6">
        <div className="bg-dark-800 rounded-xl border border-dark-600 p-4">
          <div className="text-[10px] text-gray-500 uppercase">Realized PnL</div>
          <div className={`text-base font-bold ${pnlColor(totalRealizedPnl)}`}>{formatUsd(totalRealizedPnl)}</div>
        </div>
        <div className="bg-dark-800 rounded-xl border border-dark-600 p-4">
          <div className="text-[10px] text-gray-500 uppercase">Unrealized PnL</div>
          <div className={`text-base font-bold ${pnlColor(totalUnrealizedPnl)}`}>{formatUsd(totalUnrealizedPnl)}</div>
        </div>
        <div className="bg-dark-800 rounded-xl border border-dark-600 p-4">
          <div className="text-[10px] text-gray-500 uppercase">Buy Volume</div>
          <div className="text-base font-bold text-neon-green">{formatUsd(totalBuyVolume)}</div>
        </div>
        <div className="bg-dark-800 rounded-xl border border-dark-600 p-4">
          <div className="text-[10px] text-gray-500 uppercase">Sell Volume</div>
          <div className="text-base font-bold text-neon-red">{formatUsd(totalSellVolume)}</div>
        </div>
        <div className="bg-dark-800 rounded-xl border border-dark-600 p-4">
          <div className="text-[10px] text-gray-500 uppercase">Total Swaps</div>
          <div className="text-base font-bold text-white">{profile?.totalTrades || trades.length}</div>
        </div>
        <div className="bg-dark-800 rounded-xl border border-dark-600 p-4">
          <div className="text-[10px] text-gray-500 uppercase">Tokens Traded</div>
          <div className="text-base font-bold text-white">{profile?.uniqueTokens || tokenSummaries.length}</div>
        </div>
      </div>

      {/* Chain PnL Breakdown */}
      {profile?.chainPnl && profile.chainPnl.length > 0 && (
        <div className="bg-dark-800 rounded-xl border border-dark-600 mb-6 overflow-hidden">
          <div className="px-4 py-3 border-b border-dark-600">
            <h2 className="text-sm font-semibold text-white">PnL by Chain</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-dark-600">
                  <th className="px-4 py-2 text-left text-xs text-gray-400 uppercase">Chain</th>
                  <th className="px-4 py-2 text-left text-xs text-gray-400 uppercase">Realized PnL</th>
                  <th className="px-4 py-2 text-left text-xs text-gray-400 uppercase">Unrealized PnL</th>
                  <th className="px-4 py-2 text-left text-xs text-gray-400 uppercase">Total PnL</th>
                  <th className="px-4 py-2 text-left text-xs text-gray-400 uppercase">Win Rate</th>
                  <th className="px-4 py-2 text-left text-xs text-gray-400 uppercase">Tokens Traded</th>
                </tr>
              </thead>
              <tbody>
                {profile.chainPnl.map((cp) => {
                  const chainInfo = CHAINS.find((c) => c.id === cp.chain);
                  return (
                    <tr key={cp.chain} className="border-b border-dark-700/50 hover:bg-dark-700/30">
                      <td className="px-4 py-2 text-sm text-white">
                        <span className="mr-1.5">{chainInfo?.icon}</span>
                        {chainInfo?.name || cp.chain}
                      </td>
                      <td className={`px-4 py-2 text-sm font-medium ${pnlColor(cp.realizedPnl)}`}>{formatUsd(cp.realizedPnl)}</td>
                      <td className={`px-4 py-2 text-sm font-medium ${pnlColor(cp.unrealizedPnl)}`}>{formatUsd(cp.unrealizedPnl)}</td>
                      <td className={`px-4 py-2 text-sm font-bold ${pnlColor(cp.totalPnl)}`}>{formatUsd(cp.totalPnl)}</td>
                      <td className="px-4 py-2 text-sm text-white">{Math.round(cp.winRate * 100)}%</td>
                      <td className="px-4 py-2 text-sm text-gray-300">{cp.tokensTraded}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Chain selector + refresh */}
      <div className="flex flex-wrap items-center gap-2 mb-6">
        <span className="text-xs text-gray-500 uppercase mr-1">Chain:</span>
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
        <button onClick={fetchData} className="ml-auto px-3 py-1.5 rounded-lg text-xs bg-dark-700 text-gray-300 hover:text-white border border-dark-600 hover:border-neon-green/30 transition-all">
          🔄 Refresh
        </button>
      </div>

      {/* Section Toggle */}
      <div className="flex gap-1 mb-4 bg-dark-800 rounded-xl border border-dark-600 p-1.5 w-fit">
        <button
          onClick={() => setActiveSection("tokens")}
          className={`px-4 py-2 rounded-lg text-xs font-medium transition-all ${
            activeSection === "tokens"
              ? "bg-neon-green/10 text-neon-green border border-neon-green/20"
              : "text-gray-400 hover:text-white hover:bg-dark-600"
          }`}
        >
          📊 Token History ({tokenSummaries.length})
        </button>
        <button
          onClick={() => setActiveSection("trades")}
          className={`px-4 py-2 rounded-lg text-xs font-medium transition-all ${
            activeSection === "trades"
              ? "bg-neon-green/10 text-neon-green border border-neon-green/20"
              : "text-gray-400 hover:text-white hover:bg-dark-600"
          }`}
        >
          📝 Raw Trades ({trades.length})
        </button>
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-12">
          <div className="flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-2 border-neon-green/30 border-t-neon-green rounded-full animate-spin" />
            <p className="text-sm text-gray-400">Scanning on-chain trade history for this wallet...</p>
            <p className="text-[10px] text-gray-600">Fetching token transfers via Blockscout + DEX pools on {selectedChain}</p>
          </div>
        </div>
      )}

      {!loading && error && (
        <div className="flex items-center justify-center py-12">
          <div className="text-center">
            <p className="text-red-400 text-sm mb-2">{error}</p>
            <button onClick={fetchData} className="text-xs text-neon-green hover:underline">Retry</button>
          </div>
        </div>
      )}

      {/* Token Trading History (per original requirements) */}
      {!loading && activeSection === "tokens" && (
        <div className="bg-dark-800 rounded-xl border border-dark-600 overflow-hidden">
          <div className="px-4 py-3 border-b border-dark-600">
            <h2 className="text-sm font-semibold text-white">Token Trading History</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-dark-600">
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Token</th>
                  <SortableHeader label="Realized PnL" sortKey="realizedPnl" currentSortKey={sortKey} currentDirection={sortDir} onSort={handleSort} />
                  <SortableHeader label="Unrealized PnL" sortKey="unrealizedPnl" currentSortKey={sortKey} currentDirection={sortDir} onSort={handleSort} />
                  <SortableHeader label="ROI" sortKey="realizedRoi" currentSortKey={sortKey} currentDirection={sortDir} onSort={handleSort} />
                  <SortableHeader label="Buy Vol" sortKey="totalBoughtUsd" currentSortKey={sortKey} currentDirection={sortDir} onSort={handleSort} />
                  <SortableHeader label="Sell Vol" sortKey="totalSoldUsd" currentSortKey={sortKey} currentDirection={sortDir} onSort={handleSort} />
                  <SortableHeader label="Avg Buy" sortKey="avgBuyPrice" currentSortKey={sortKey} currentDirection={sortDir} onSort={handleSort} />
                  <SortableHeader label="Holding" sortKey="holdingValueUsd" currentSortKey={sortKey} currentDirection={sortDir} onSort={handleSort} />
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">First Trade</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Last Trade</th>
                </tr>
              </thead>
              <tbody>
                {sortedTokens.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-12 text-center">
                      <div className="text-gray-500 text-sm mb-1">No token trades found on {selectedChain}</div>
                      <p className="text-[10px] text-gray-600">
                        {dataSource.includes("blockscout")
                          ? "No DEX swaps detected in Blockscout history for this wallet on this chain."
                          : dataSource.includes("moralis")
                          ? "Moralis has no DEX trade history for this wallet on this chain."
                          : "This wallet may not have traded on currently trending DEX pools. Try switching chains (Ethereum, Base, Arbitrum, Optimism supported for full history)."}
                      </p>
                    </td>
                  </tr>
                ) : (
                  sortedTokens.map((ts, i) => (
                    <tr key={ts.tokenAddress + i} className="border-b border-dark-700/50 hover:bg-dark-700/30 transition-colors">
                      <td className="px-4 py-3">
                        <Link href={`/token/${selectedChain}/${ts.tokenAddress}`} className="group">
                          <div className="flex items-center gap-2">
                            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                              ts.isProfitable ? "bg-neon-green/10 text-neon-green" : "bg-neon-red/10 text-neon-red"
                            }`}>
                              {ts.isProfitable ? "✓" : "✗"}
                            </div>
                            <div>
                              <div className="text-sm font-medium text-white group-hover:text-neon-green transition-colors">
                                {ts.tokenSymbol || shortenAddress(ts.tokenAddress)}
                              </div>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span className="text-[10px] text-gray-500 font-mono">{shortenAddress(ts.tokenAddress)}</span>
                                <span className="text-[9px] text-gray-600">•</span>
                                <span className="text-[9px] text-neon-green">{ts.buyCount}B</span>
                                <span className="text-[9px] text-neon-red">{ts.sellCount}S</span>
                              </div>
                            </div>
                          </div>
                        </Link>
                      </td>
                      <td className={`px-4 py-3 text-sm font-medium ${pnlColor(ts.realizedPnl)}`}>
                        {formatUsd(ts.realizedPnl)}
                      </td>
                      <td className={`px-4 py-3 text-sm font-medium ${pnlColor(ts.unrealizedPnl)}`}>
                        {formatUsd(ts.unrealizedPnl)}
                      </td>
                      <td className={`px-4 py-3 text-sm font-medium ${pnlColor(ts.realizedRoi)}`}>
                        {formatRoi(ts.realizedRoi)}
                      </td>
                      <td className="px-4 py-3 text-sm text-neon-green font-medium">{formatUsd(ts.totalBoughtUsd)}</td>
                      <td className="px-4 py-3 text-sm text-neon-red font-medium">{formatUsd(ts.totalSoldUsd)}</td>
                      <td className="px-4 py-3 text-sm text-gray-300">
                        {ts.avgBuyPrice < 0.01 ? `$${ts.avgBuyPrice.toExponential(2)}` : formatUsd(ts.avgBuyPrice)}
                      </td>
                      <td className="px-4 py-3 text-sm text-yellow-400">
                        {ts.holdingValueUsd > 0.01 ? formatUsd(ts.holdingValueUsd) : "-"}
                      </td>
                      <td className="px-4 py-3 text-[10px] text-gray-500">
                        {new Date(ts.firstTradeAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-[10px] text-gray-500">
                        {new Date(ts.lastTradeAt).toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Raw Trade History */}
      {!loading && activeSection === "trades" && (
        <div className="bg-dark-800 rounded-xl border border-dark-600 overflow-hidden">
          <div className="px-4 py-3 border-b border-dark-600">
            <h2 className="text-sm font-semibold text-white">Raw Trades ({trades.length})</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-dark-600">
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Type</th>
                  <SortableHeader label="Volume" sortKey="volumeUsd" currentSortKey={sortKey} currentDirection={sortDir} onSort={handleSort} />
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">From</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">To</th>
                  <SortableHeader label="Price USD" sortKey="priceUsd" currentSortKey={sortKey} currentDirection={sortDir} onSort={handleSort} />
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Time</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Tx</th>
                </tr>
              </thead>
              <tbody>
                {sortedTrades.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center">
                      <div className="text-gray-500 text-sm mb-1">No trades found on {selectedChain} trending pools</div>
                      <p className="text-[10px] text-gray-600">Try switching chains.</p>
                    </td>
                  </tr>
                ) : (
                  sortedTrades.map((trade, i) => (
                    <tr key={trade.txHash + i} className="border-b border-dark-700/50 hover:bg-dark-700/30 transition-colors">
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                          trade.kind === "buy"
                            ? "bg-neon-green/10 text-neon-green"
                            : "bg-neon-red/10 text-neon-red"
                        }`}>
                          {trade.kind.toUpperCase()}
                        </span>
                      </td>
                      <td className={`px-4 py-3 text-sm font-medium ${trade.kind === "buy" ? "text-neon-green" : "text-neon-red"}`}>
                        {formatUsd(trade.volumeUsd)}
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-300">
                        <div>{parseFloat(trade.fromTokenAmount).toFixed(4)}</div>
                        <div className="text-[10px] text-gray-500 font-mono truncate max-w-[100px]">{shortenAddress(trade.fromTokenAddress)}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-300">
                        <div>{parseFloat(trade.toTokenAmount).toFixed(4)}</div>
                        <div className="text-[10px] text-gray-500 font-mono truncate max-w-[100px]">{shortenAddress(trade.toTokenAddress)}</div>
                      </td>
                      <td className="px-4 py-3 text-sm text-white">
                        ${trade.priceUsd < 0.01 ? trade.priceUsd.toExponential(2) : trade.priceUsd.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-[10px] text-gray-500">
                        {new Date(trade.timestamp).toLocaleString()}
                      </td>
                      <td className="px-4 py-3">
                        <a
                          href={`${explorer.tx}${trade.txHash}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[10px] text-neon-blue hover:underline font-mono"
                        >
                          {trade.txHash.slice(0, 8)}...
                        </a>
                      </td>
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
