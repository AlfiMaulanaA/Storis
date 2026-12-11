"use client";

import { formatBytes } from "@/lib/format";

export interface QuotaInfo {
  totalBytes: number;
  usedBytes: number;
  freeBytes: number;
  maxAllowedBytes: number;
  remainingQuotaBytes: number;
  usagePercentOfTotal: number;
}

export function StorageWidget({ quota }: { quota: QuotaInfo | null }) {
  if (!quota) {
    return (
      <div className="px-2 pt-3 border-t border-[#E5E9F0]">
        <p className="text-xs font-medium text-[#444746]">Penyimpanan</p>
        <p className="mt-1 text-xs text-[#747775]">Memuat kapasitas...</p>
      </div>
    );
  }

  const ratioOfCap =
    quota.maxAllowedBytes > 0
      ? Math.min(100, (quota.usedBytes / quota.maxAllowedBytes) * 100)
      : 0;

  let barColor = "bg-[#0B57D0]";
  if (quota.usagePercentOfTotal >= 80) {
    barColor = "bg-[#B3261E]";
  } else if (quota.usagePercentOfTotal >= 70) {
    barColor = "bg-[#D97706]";
  }

  return (
    <div className="px-2 pt-4 border-t border-[#E5E9F0]">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-[#1F1F1F]">Penyimpanan</span>
        <span className="text-[#5F6368] tabular-nums">
          {quota.usagePercentOfTotal.toFixed(1)}% / 80%
        </span>
      </div>

      <div
        className="mt-2 h-1.5 w-full rounded-full bg-[#E1E5EA] overflow-hidden"
        role="progressbar"
        aria-valuenow={Math.round(ratioOfCap)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={`h-full rounded-full transition-all ${barColor}`}
          style={{ width: `${ratioOfCap}%` }}
        />
      </div>

      <p className="mt-2 text-xs text-[#444746] tabular-nums">
        {formatBytes(quota.usedBytes)} dari {formatBytes(quota.maxAllowedBytes)}{" "}
        terpakai
      </p>
      <p className="mt-0.5 text-[11px] text-[#747775] tabular-nums">
        Sisa kuota {formatBytes(quota.remainingQuotaBytes)}
      </p>
    </div>
  );
}
