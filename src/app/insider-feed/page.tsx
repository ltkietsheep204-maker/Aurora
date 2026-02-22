"use client";
import React, { useState, useEffect, useCallback } from "react";
import { formatUsd, shortenAddress } from "@/lib/utils";
import Link from "next/link";
import { useAppStore } from "@/store/useAppStore";
import { CHAINS } from "@/lib/constants";
import { ChainId, InsiderActivity } from "@/types";

export default function InsiderFeedPage() {
  const { chain } = useAppStore();
  const [selectedChain, setSelectedChain] = useState<ChainId>(chain);
  const [activities, setActivities] = useState<InsiderActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/insider-feed?chain=${selectedChain}&minVolume=1000`);
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setActivities(data.activities || []);
    } catch (err: any) {
      setError(err.message || "Failed to fetch insider feed");
    } finally {
      setLoading(false);
    }
  }, [selectedChain]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Auto-refresh every 60 seconds
  useEffect(() => {
    const interval = setInterval(fetchData, 60000);
    return () => clearInterval(interval);
  }, [fetchData]);

  return (
    <div>
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            📡 Insider Feed
            <span className="px-1.5 py-0.5 rounded text-[9px] bg-neon-green/10 text-neon-green border border-neon-green/20 font-semibold">LIVE</span>
          </h1>
          <p className="text-sm text-gray-500 mt-1">Real-time large trades from trending DEX pools</p>
        </div>
        <button onClick={fetchData} className="px-3 py-1.5 rounded-lg text-xs bg-dark-700 text-gray-300 hover:text-white border border-dark-600 hover:border-neon-green/30 transition-all">
          🔄 Refresh
        </button>
      </div>

      {/* Chain selector */}
      <div className="flex flex-wrap items-center gap-2 mb-6">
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

      {/* Legend */}
      <div className="flex items-center gap-4 mb-4 text-xs text-gray-500">
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-neon-blue"></span> Whale (&gt;$50K)</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-neon-green"></span> Smart Trader (&gt;$2K)</span>
        <span className="text-[10px] text-gray-600 ml-auto">Auto-refreshes every 60s</span>
      </div>

      {/* Loading */}
      {loading && activities.length === 0 && (
        <div className="flex items-center justify-center py-16">
          <div className="flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-2 border-neon-green/30 border-t-neon-green rounded-full animate-spin" />
            <p className="text-sm text-gray-400">Scanning trending pools for large trades...</p>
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

      {/* Activity Feed */}
      <div className="space-y-2">
        {activities.map((a, i) => (
          <div key={a.txHash + i} className="bg-dark-800 rounded-xl border border-dark-600 p-4 hover:bg-dark-700/50 transition-colors">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg ${
                  a.action === "buy" ? "bg-neon-green/10" : "bg-neon-red/10"
                }`}>
                  {a.action === "buy" ? "🟢" : "🔴"}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <Link href={`/wallet/${a.wallet}`} className="text-sm font-mono text-neon-blue hover:text-neon-green transition-colors">
                      {shortenAddress(a.wallet)}
                    </Link>
                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-semibold ${
                      a.walletTag === "whale" ? "bg-neon-blue/10 text-neon-blue" :
                      a.walletTag === "smart_dex_trader" ? "bg-neon-green/10 text-neon-green" :
                      "bg-neon-purple/10 text-neon-purple"
                    }`}>
                      {a.walletTag === "whale" ? "🐋 WHALE" : a.walletTag === "smart_dex_trader" ? "🎯 SDT" : a.walletTag}
                    </span>
                  </div>
                  <div className="text-xs text-gray-500 mt-0.5">
                    {a.action === "buy" ? "Bought" : "Sold"}{" "}
                    <Link href={`/token/${selectedChain}/${a.token}`} className="text-white font-medium hover:text-neon-green transition-colors">
                      {a.tokenSymbol}
                    </Link>
                    {" "}for{" "}
                    <span className={a.action === "buy" ? "text-neon-green" : "text-neon-red"}>{formatUsd(a.valueUsd)}</span>
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className={`text-sm font-bold ${a.action === "buy" ? "text-neon-green" : "text-neon-red"}`}>
                  {formatUsd(a.valueUsd)}
                </div>
                <div className="text-[10px] text-gray-500">{new Date(a.timestamp).toLocaleString()}</div>
                <a
                  href={selectedChain === "solana"
                    ? `https://solscan.io/tx/${a.txHash}`
                    : `https://etherscan.io/tx/${a.txHash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[10px] text-neon-blue hover:underline font-mono"
                >
                  {a.txHash.slice(0, 10)}...
                </a>
              </div>
            </div>
          </div>
        ))}
      </div>

      {!loading && activities.length === 0 && !error && (
        <div className="text-center py-12 text-gray-500 text-sm">
          No large trades detected on {selectedChain} trending pools. Try another chain.
        </div>
      )}
    </div>
  );
}
