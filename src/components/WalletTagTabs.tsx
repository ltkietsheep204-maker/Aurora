"use client";
import React from "react";
import { WALLET_TAGS } from "@/lib/constants";
import { WalletTag } from "@/types";

interface Props {
  current: WalletTag;
  onChange: (tag: WalletTag) => void;
  counts?: Record<WalletTag, number>;
}

export default function WalletTagTabs({ current, onChange, counts }: Props) {
  return (
    <div className="flex items-center gap-1 bg-dark-800 rounded-lg p-1 border border-dark-600">
      {WALLET_TAGS.map((tag) => (
        <button
          key={tag.id}
          onClick={() => onChange(tag.id)}
          className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 ${
            current === tag.id
              ? "bg-dark-600 text-white border border-dark-500"
              : "text-gray-400 hover:text-white hover:bg-dark-700"
          }`}
          title={tag.description}
        >
          <span style={{ color: current === tag.id ? tag.color : undefined }}>{tag.label}</span>
          {counts && counts[tag.id] !== undefined && (
            <span className="px-1.5 py-0.5 rounded-full bg-dark-500 text-[10px] text-gray-400">{counts[tag.id]}</span>
          )}
        </button>
      ))}
    </div>
  );
}
