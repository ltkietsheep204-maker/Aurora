"use client";
import React from "react";
import { TimeRange } from "@/types";
import { TIME_RANGES } from "@/lib/constants";
import { useAppStore } from "@/store/useAppStore";

export default function TimeRangeSelector() {
  const { timeRange, setTimeRange } = useAppStore();

  return (
    <div className="flex items-center gap-1 bg-dark-800 rounded-lg p-1 border border-dark-600">
      {TIME_RANGES.map((t) => (
        <button
          key={t}
          onClick={() => setTimeRange(t as TimeRange)}
          className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
            timeRange === t
              ? "bg-neon-green/20 text-neon-green border border-neon-green/30"
              : "text-gray-400 hover:text-white hover:bg-dark-600"
          }`}
        >
          {t}
        </button>
      ))}
    </div>
  );
}
