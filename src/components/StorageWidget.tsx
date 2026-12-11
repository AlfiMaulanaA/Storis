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
      <div className="p-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]">
        <p className="text-xs font-medium text-[#475569]">Penyimpanan</p>
        <p className="mt-1 text-xs text-[#64748B]">Memuat kapasitas...</p>
      </div>
    );
  }

  const ratioOfCap =
    quota.maxAllowedBytes > 0
      ? Math.min(100, (quota.usedBytes / quota.maxAllowedBytes) * 100)
      : 0;

  let barColor = "bg-[#10B981]";
  if (quota.usagePercentOfTotal >= 80) {
    barColor = "bg-[#F43F5E]";
  } else if (quota.usagePercentOfTotal >= 70) {
    barColor = "bg-[#F59E0B]";
  }

  return (
    <div className="p-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-[#0F172A]">Penyimpanan</span>
        <span className="text-xs font-medium text-[#475569] tabular-nums">
          {quota.usagePercentOfTotal.toFixed(1)}% / 80%
        </span>
      </div>

      <div
        className="mt-2 h-2 w-full rounded bg-[#E2E8F0] overflow-hidden"
        role="progressbar"
        aria-valuenow={Math.round(ratioOfCap)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={`h-full transition-all ${barColor}`}
          style={{ width: `${ratioOfCap}%` }}
        />
      </div>

      <p className="mt-2 text-xs text-[#475569] tabular-nums">
        Terpakai {formatBytes(quota.usedBytes)} dari batas{" "}
        {formatBytes(quota.maxAllowedBytes)}
      </p>
      <p className="mt-0.5 text-[11px] text-[#64748B] tabular-nums">
        Sisa kuota: {formatBytes(quota.remainingQuotaBytes)} (Total disk{" "}
        {formatBytes(quota.totalBytes)})
      </p>
    </div>
  );
}
