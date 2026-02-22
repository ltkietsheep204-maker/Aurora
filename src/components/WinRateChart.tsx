"use client";
import React from "react";

interface Props {
  winRate: number;
  size?: number;
}

export default function WinRateChart({ winRate, size = 80 }: Props) {
  const pct = Math.round(winRate * 100);
  const r = (size - 8) / 2;
  const circumference = 2 * Math.PI * r;
  const offset = circumference - (winRate * circumference);

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#1a1a25" strokeWidth={4} fill="none" />
        <circle
          cx={size / 2} cy={size / 2} r={r}
          stroke={pct >= 50 ? "#00ff88" : pct >= 30 ? "#fbbf24" : "#ff3366"}
          strokeWidth={4} fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-700"
        />
      </svg>
      <span className="absolute text-xs font-bold text-white">{pct}%</span>
    </div>
  );
}
