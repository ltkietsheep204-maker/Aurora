import { SortDirection, TimeRange } from "@/types";

/** Convert a TimeRange like "1H", "24H", "7D" etc. to milliseconds */
export function timeRangeToMs(range: TimeRange): number {
  const map: Record<TimeRange, number> = {
    "1H": 60 * 60 * 1000,
    "4H": 4 * 60 * 60 * 1000,
    "12H": 12 * 60 * 60 * 1000,
    "24H": 24 * 60 * 60 * 1000,
    "7D": 7 * 24 * 60 * 60 * 1000,
    "1M": 30 * 24 * 60 * 60 * 1000,
    "3M": 90 * 24 * 60 * 60 * 1000,
  };
  return map[range] || 24 * 60 * 60 * 1000;
}

export function formatUsd(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1e9) return (value < 0 ? "-" : "") + "$" + (abs / 1e9).toFixed(2) + "B";
  if (abs >= 1e6) return (value < 0 ? "-" : "") + "$" + (abs / 1e6).toFixed(2) + "M";
  if (abs >= 1e3) return (value < 0 ? "-" : "") + "$" + (abs / 1e3).toFixed(1) + "K";
  if (abs >= 1) return (value < 0 ? "-" : "") + "$" + abs.toFixed(2);
  if (abs >= 0.01) return (value < 0 ? "-" : "") + "$" + abs.toFixed(4);
  return (value < 0 ? "-" : "") + "$" + abs.toFixed(6);
}

export function formatPrice(value: number): string {
  if (value >= 1) return "$" + value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (value >= 0.01) return "$" + value.toFixed(4);
  // For very small prices like $0.0(6)173
  const str = value.toFixed(20);
  const match = str.match(/^0\.(0+)(\d+)/);
  if (match) {
    const zeros = match[1].length;
    const digits = match[2].substring(0, 4);
    return `$0.0(${zeros})${digits}`;
  }
  return "$" + value.toFixed(8);
}

export function formatPercent(value: number): string {
  return (value >= 0 ? "+" : "") + (value * 100).toFixed(2) + "%";
}

export function formatRoi(value: number): string {
  return (value >= 0 ? "+" : "") + (value * 100).toFixed(2) + "%";
}

export function shortenAddress(address: string): string {
  if (address.length <= 12) return address;
  return address.slice(0, 6) + "..." + address.slice(-4);
}

export function pnlColor(value: number): string {
  if (value > 0) return "text-neon-green";
  if (value < 0) return "text-neon-red";
  return "text-gray-400";
}

export function cycleSortDirection(current: SortDirection): SortDirection {
  if (current === null) return "desc";
  if (current === "desc") return "asc";
  return "desc";
}

export function sortData<T>(data: T[], key: string, direction: SortDirection): T[] {
  if (!direction) return data;
  return [...data].sort((a, b) => {
    const aVal = (a as Record<string, unknown>)[key];
    const bVal = (b as Record<string, unknown>)[key];
    const aNum = typeof aVal === "number" ? aVal : 0;
    const bNum = typeof bVal === "number" ? bVal : 0;
    return direction === "asc" ? aNum - bNum : bNum - aNum;
  });
}

export function classifyWallet(wallet: {
  winRate: number;
  realizedPnl: number;
  unrealizedPnl: number;
  tokensTraded: number;
  totalBalance: number;
}): ("smart_dex_trader" | "whale" | "kol")[] {
  const tags: ("smart_dex_trader" | "whale" | "kol")[] = [];
  // Smart DEX Trader: win rate >40%, realized or unrealized >$50K, traded 5+ tokens
  if (
    wallet.winRate > 0.4 &&
    (wallet.realizedPnl > 50000 || wallet.unrealizedPnl > 50000) &&
    wallet.tokensTraded >= 5
  ) {
    tags.push("smart_dex_trader");
  }
  // Whale: holding >$100K
  if (wallet.totalBalance > 100000) {
    tags.push("whale");
  }
  return tags;
}

// FIFO-based PnL calculation
export function calculateFifoPnl(
  buys: { amount: number; price: number }[],
  sells: { amount: number; price: number }[]
): { realizedPnl: number; avgCostBasis: number } {
  const buyQueue = buys.map((b) => ({ ...b }));
  let realizedPnl = 0;
  let totalCost = 0;
  let totalAmount = 0;

  for (const sell of sells) {
    let remaining = sell.amount;
    while (remaining > 0 && buyQueue.length > 0) {
      const buy = buyQueue[0];
      const matched = Math.min(remaining, buy.amount);
      realizedPnl += matched * (sell.price - buy.price);
      buy.amount -= matched;
      remaining -= matched;
      if (buy.amount <= 0) buyQueue.shift();
    }
  }

  for (const b of buyQueue) {
    totalCost += b.amount * b.price;
    totalAmount += b.amount;
  }

  return { realizedPnl, avgCostBasis: totalAmount > 0 ? totalCost / totalAmount : 0 };
}
