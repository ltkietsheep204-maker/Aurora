import { create } from "zustand";
import { ChainId, TimeRange, SortConfig, WalletTag } from "@/types";
import { DEFAULT_CHAIN, DEFAULT_TIME_RANGE } from "@/lib/constants";

interface AppState {
  chain: ChainId;
  setChain: (c: ChainId) => void;
  timeRange: TimeRange;
  setTimeRange: (t: TimeRange) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  sortConfig: SortConfig;
  setSortConfig: (s: SortConfig) => void;
  walletTagFilter: WalletTag;
  setWalletTagFilter: (t: WalletTag) => void;
}

export const useAppStore = create<AppState>((set) => ({
  chain: DEFAULT_CHAIN,
  setChain: (chain) => set({ chain }),
  timeRange: DEFAULT_TIME_RANGE,
  setTimeRange: (timeRange) => set({ timeRange }),
  searchQuery: "",
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  sortConfig: { key: "", direction: null },
  setSortConfig: (sortConfig) => set({ sortConfig }),
  walletTagFilter: "all",
  setWalletTagFilter: (walletTagFilter) => set({ walletTagFilter }),
}));
