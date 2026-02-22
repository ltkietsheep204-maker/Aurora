"use client";
import React from "react";
import { SortDirection } from "@/types";

interface Props {
  label: string;
  tooltip?: string;
  sortKey: string;
  currentSortKey: string;
  currentDirection: SortDirection;
  onSort: (key: string, dir: SortDirection) => void;
}

export default function SortableHeader({ label, tooltip, sortKey, currentSortKey, currentDirection, onSort }: Props) {
  const isActive = currentSortKey === sortKey;

  function handleClick() {
    if (!isActive) {
      onSort(sortKey, "desc");
    } else if (currentDirection === "desc") {
      onSort(sortKey, "asc");
    } else {
      onSort(sortKey, "desc");
    }
  }

  return (
    <th
      className="px-4 py-3 text-left cursor-pointer select-none group hover:bg-dark-600/50 transition-colors"
      onClick={handleClick}
      title={tooltip}
    >
      <div className="flex items-center gap-1.5">
        <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider group-hover:text-white transition-colors">
          {label}
        </span>
        {tooltip && <span className="text-gray-600 text-[10px]">ⓘ</span>}
        <div className="flex flex-col ml-1">
          <svg className={`w-2.5 h-2.5 ${isActive && currentDirection === "asc" ? "text-neon-green" : "text-gray-600"}`} viewBox="0 0 10 6" fill="currentColor">
            <path d="M5 0L10 6H0L5 0Z" />
          </svg>
          <svg className={`w-2.5 h-2.5 -mt-0.5 ${isActive && currentDirection === "desc" ? "text-neon-green" : "text-gray-600"}`} viewBox="0 0 10 6" fill="currentColor">
            <path d="M5 6L0 0H10L5 6Z" />
          </svg>
        </div>
      </div>
    </th>
  );
}
