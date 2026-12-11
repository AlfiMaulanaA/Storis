"use client";

import { useEffect, useState } from "react";
import type { Messages } from "@/lib/i18n";
import { formatBytes, formatDate } from "@/lib/format";

interface StatusResponse {
  health: {
    hostname: string;
    platform: string;
    uptimeSeconds: number;
    loadAvg: number[];
    totalMemBytes: number;
    freeMemBytes: number;
  };
  breakdown: {
    categories: Record<string, number>;
    trashBytes: number;
  };
  logs: Array<{
    id: number;
    action: string;
    target: string;
    detail: string | null;
    createdAt: number;
  }>;
}

function formatUptime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return `${h}h ${m}m`;
}

export function ServerStatusModal({
  open,
  onClose,
  t,
}: {
  open: boolean;
  onClose: () => void;
  t: Messages;
}) {
  const [data, setData] = useState<StatusResponse | null>(null);

  useEffect(() => {
    if (!open) return;
    fetch("/api/server/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: StatusResponse | null) => setData(d))
      .catch(() => setData(null));
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const usedMem = data
    ? data.health.totalMemBytes - data.health.freeMemBytes
    : 0;

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.serverStatusTitle}
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[88vh] flex flex-col bg-white dark:bg-[#111827] border border-transparent dark:border-[#1E293B] rounded-2xl shadow-2xl p-6 relative z-[101]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 border-b border-[#E5E9F0] dark:border-[#1E293B]">
          <h2 className="text-lg font-semibold text-[#1F1F1F] dark:text-[#F1F5F9]">
            {t.serverStatusTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] px-3 rounded-full text-sm font-medium text-[#444746] dark:text-[#CBD5E1] hover:bg-[#F0F4F9] dark:hover:bg-[#1E293B] cursor-pointer"
          >
            {t.close}
          </button>
        </div>

        {!data ? (
          <p className="py-8 text-sm text-[#5F6368] dark:text-[#94A3B8]">{t.loadingStorage}</p>
        ) : (
          <div className="mt-4 flex-1 overflow-y-auto space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-[#F7F9FC] dark:bg-[#1E293B] p-3">
                <p className="text-[11px] text-[#5F6368] dark:text-[#94A3B8]">{t.hostLabel}</p>
                <p className="mt-1 text-xs font-semibold text-[#1F1F1F] dark:text-[#F1F5F9] truncate">
                  {data.health.hostname}
                </p>
                <p className="text-[11px] text-[#747775] dark:text-[#94A3B8]">{data.health.platform}</p>
              </div>
              <div className="rounded-xl bg-[#F7F9FC] dark:bg-[#1E293B] p-3">
                <p className="text-[11px] text-[#5F6368] dark:text-[#94A3B8]">{t.memoryLabel}</p>
                <p className="mt-1 text-xs font-semibold text-[#1F1F1F] dark:text-[#F1F5F9] tabular-nums">
                  {formatBytes(usedMem)} / {formatBytes(data.health.totalMemBytes)}
                </p>
              </div>
              <div className="rounded-xl bg-[#F7F9FC] dark:bg-[#1E293B] p-3">
                <p className="text-[11px] text-[#5F6368] dark:text-[#94A3B8]">{t.loadLabel}</p>
                <p className="mt-1 text-xs font-semibold text-[#1F1F1F] dark:text-[#F1F5F9] tabular-nums">
                  {data.health.loadAvg.join(" · ")}
                </p>
              </div>
              <div className="rounded-xl bg-[#F7F9FC] dark:bg-[#1E293B] p-3">
                <p className="text-[11px] text-[#5F6368] dark:text-[#94A3B8]">{t.uptimeLabel}</p>
                <p className="mt-1 text-xs font-semibold text-[#1F1F1F] dark:text-[#F1F5F9] tabular-nums">
                  {formatUptime(data.health.uptimeSeconds)}
                </p>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-[#444746] dark:text-[#CBD5E1] mb-2">
                {t.storageBreakdownTitle}
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                {[
                  [t.images, data.breakdown.categories.image || 0],
                  [t.videos, data.breakdown.categories.video || 0],
                  [t.documents, data.breakdown.categories.document || 0],
                  [t.archives, data.breakdown.categories.archive || 0],
                  [t.audio, data.breakdown.categories.audio || 0],
                  ["Other", data.breakdown.categories.other || 0],
                  [t.trash, data.breakdown.trashBytes || 0],
                ].map(([label, bytes]) => (
                  <div
                    key={String(label)}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#F0F4F9] dark:bg-[#1E293B]"
                  >
                    <span className="text-[#444746] dark:text-[#CBD5E1]">{label}</span>
                    <span className="font-medium text-[#1F1F1F] dark:text-[#F1F5F9] tabular-nums">
                      {formatBytes(Number(bytes))}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-[#444746] dark:text-[#CBD5E1] mb-2">
                {t.recentActivityTitle}
              </h3>
              {data.logs.length === 0 ? (
                <p className="text-xs text-[#5F6368] dark:text-[#94A3B8]">{t.noActivityYet}</p>
              ) : (
                <div className="border border-[#E5E9F0] dark:border-[#1E293B] rounded-xl overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F7F9FC] dark:bg-[#1E293B] border-b border-[#E5E9F0] dark:border-[#334155] text-[#444746] dark:text-[#94A3B8]">
                      <tr>
                        <th className="py-2 px-3 font-medium">Action</th>
                        <th className="py-2 px-3 font-medium">Target</th>
                        <th className="py-2 px-3 font-medium">Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E9F0] dark:divide-[#1E293B]">
                      {data.logs.map((log) => (
                        <tr key={log.id}>
                          <td className="py-2 px-3 font-medium text-[#1F1F1F] dark:text-[#F1F5F9]">
                            {log.action}
                          </td>
                          <td className="py-2 px-3 text-[#5F6368] dark:text-[#94A3B8] truncate max-w-xs">
                            {log.target}
                            {log.detail ? ` (${log.detail})` : ""}
                          </td>
                          <td className="py-2 px-3 text-[#5F6368] dark:text-[#94A3B8] tabular-nums">
                            {formatDate(log.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
