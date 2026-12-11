"use client";

import type { Messages } from "@/lib/i18n";
import { formatBytes } from "@/lib/format";

export interface QuotaInfo {
  totalBytes: number;
  usedBytes: number;
  freeBytes: number;
  maxAllowedBytes: number;
  remainingQuotaBytes: number;
  usagePercentOfTotal: number;
  maxPercent?: number;
}

export function StorageWidget({
  quota,
  t,
}: {
  quota: QuotaInfo | null;
  t: Messages;
}) {
  if (!quota) {
    return (
      <div className="px-2 pt-3 border-t border-[#E5E9F0] dark:border-[#1E293B]">
        <p className="text-xs font-medium text-[#444746] dark:text-[#CBD5E1]">
          {t.storage}
        </p>
        <p className="mt-1 text-xs text-[#747775] dark:text-[#94A3B8]">
          {t.loadingStorage}
        </p>
      </div>
    );
  }

  const ratioOfCap =
    quota.maxAllowedBytes > 0
      ? Math.min(100, (quota.usedBytes / quota.maxAllowedBytes) * 100)
      : 0;

  const maxPercent = quota.maxPercent ?? 100;
  let barColor = "bg-[#0B57D0] dark:bg-[#3B82F6]";
  if (quota.usagePercentOfTotal >= maxPercent) {
    barColor = "bg-[#B3261E] dark:bg-[#EF4444]";
  } else if (quota.usagePercentOfTotal >= maxPercent * 0.875) {
    barColor = "bg-[#D97706] dark:bg-[#F59E0B]";
  }

  return (
    <div className="px-2 pt-4 border-t border-[#E5E9F0] dark:border-[#1E293B]">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-[#1F1F1F] dark:text-[#F1F5F9]">
          {t.storage}
        </span>
        <span className="text-[#5F6368] dark:text-[#94A3B8] tabular-nums">
          {quota.usagePercentOfTotal.toFixed(1)}% / {maxPercent}%
        </span>
      </div>

      <div
        className="mt-2 h-1.5 w-full rounded-full bg-[#E1E5EA] dark:bg-[#1E293B] overflow-hidden"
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

      <p className="mt-2 text-xs text-[#444746] dark:text-[#CBD5E1] tabular-nums">
        {t.usedOf(formatBytes(quota.usedBytes), formatBytes(quota.maxAllowedBytes))}
      </p>
      <p className="mt-0.5 text-[11px] text-[#747775] dark:text-[#94A3B8] tabular-nums">
        {t.remainingQuota(formatBytes(quota.remainingQuotaBytes))}
      </p>
    </div>
  );
}
