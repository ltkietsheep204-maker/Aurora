"use client";
import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/store/useAppStore";
import { CHAINS } from "@/lib/constants";
import { ChainId } from "@/types";

export default function Header() {
  const { chain, setChain, searchQuery, setSearchQuery } = useAppStore();
  const [chainOpen, setChainOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const router = useRouter();
  const dropRef = useRef<HTMLDivElement>(null);

  const currentChain = CHAINS.find((c) => c.id === chain)!;

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (dropRef.current && !dropRef.current.contains(e.target as Node)) setChainOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  // Detect if input is a wallet address (0x + 40 hex chars = 42 total) vs token
  function isWalletAddress(q: string): boolean {
    return /^0x[a-fA-F0-9]{40}$/.test(q);
  }

  function handleSearch(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" && searchQuery.trim()) {
      const q = searchQuery.trim();
      if (isWalletAddress(q)) {
        // Route to wallet analysis page
        router.push(`/wallet/${q}`);
      } else {
        // Route to token detail page
        router.push(`/token/${chain}/${q}`);
      }
    }
  }

  return (
    <header className="sticky top-0 z-50 bg-dark-900/95 backdrop-blur border-b border-dark-600">
      <div className="max-w-[1400px] mx-auto flex items-center justify-between h-14 px-4 gap-4">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-neon-green to-neon-blue flex items-center justify-center text-dark-900 font-bold text-sm">A</div>
          <span className="text-white font-bold text-lg hidden sm:block">Aurora</span>
        </Link>

        {/* Nav */}
        <nav className="flex items-center gap-1">
          <Link href="/" className="px-3 py-1.5 rounded-lg text-sm font-medium text-gray-300 hover:text-white hover:bg-dark-600 transition-colors flex items-center gap-1.5">
            <span>💎</span> Discover Tokens
          </Link>
          <Link href="/insider-feed" className="px-3 py-1.5 rounded-lg text-sm font-medium text-gray-300 hover:text-white hover:bg-dark-600 transition-colors flex items-center gap-1.5">
            <span>📡</span> Insider Feed
          </Link>
          <Link href="/smart-money" className="px-3 py-1.5 rounded-lg text-sm font-medium text-gray-300 hover:text-white hover:bg-dark-600 transition-colors flex items-center gap-1.5">
            <span>💰</span> Smart Money
          </Link>
        </nav>

        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <div className={`flex items-center bg-dark-700 rounded-lg border transition-colors ${searchFocused ? "border-neon-green/50" : "border-dark-500"}`}>
            <span className="pl-3 text-gray-500">🔍</span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              onKeyDown={handleSearch}
              placeholder="Search token contract or wallet address..."
              className="w-full bg-transparent px-3 py-2 text-sm text-white placeholder-gray-500 outline-none"
            />
            <kbd className="hidden sm:block mr-2 px-1.5 py-0.5 rounded bg-dark-500 text-[10px] text-gray-400 border border-dark-600">⌘K</kbd>
          </div>
        </div>

        {/* Chain Selector */}
        <div className="relative" ref={dropRef}>
          <button
            onClick={() => setChainOpen(!chainOpen)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-dark-700 border border-dark-500 hover:border-dark-600 transition-colors text-sm"
          >
            <span>{currentChain.icon}</span>
            <span className="text-white hidden sm:block">{currentChain.name}</span>
            <svg className={`w-3 h-3 text-gray-400 transition-transform ${chainOpen ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
          </button>
          {chainOpen && (
            <div className="absolute right-0 top-full mt-1 w-48 bg-dark-700 border border-dark-500 rounded-lg shadow-xl overflow-hidden">
              {CHAINS.map((c) => (
                <button
                  key={c.id}
                  onClick={() => { setChain(c.id as ChainId); setChainOpen(false); }}
                  className={`w-full flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-dark-600 transition-colors ${c.id === chain ? "text-neon-green bg-dark-600/50" : "text-gray-300"}`}
                >
                  <span>{c.icon}</span>
                  <span>{c.name}</span>
                  {c.id === chain && <span className="ml-auto text-neon-green text-xs">✓</span>}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
