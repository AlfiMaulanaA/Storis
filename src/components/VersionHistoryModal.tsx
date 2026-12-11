"use client";

import { useEffect, useState } from "react";
import type { FileVersionEntry } from "@/lib/version-service";
import { formatBytes, formatDate } from "@/lib/format";

export function VersionHistoryModal({
  filePath,
  onRestored,
  onClose,
}: {
  filePath: string | null;
  onRestored: () => Promise<void> | void;
  onClose: () => void;
}) {
  const [versions, setVersions] = useState<FileVersionEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");

  async function load() {
    if (!filePath) return;
    setLoading(true);
    setMsg("");
    try {
      const res = await fetch(`/api/versions?path=${encodeURIComponent(filePath)}`);
      if (res.ok) {
        const data = (await res.json()) as { versions?: FileVersionEntry[] };
        setVersions(data.versions || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (filePath) void load();
  }, [filePath]);

  useEffect(() => {
    if (!filePath) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [filePath, onClose]);

  if (!filePath) return null;

  async function handleRestore(versionId: string) {
    const res = await fetch("/api/versions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ versionId }),
    });
    if (res.ok) {
      setMsg("Version restored!");
      await onRestored();
      await load();
    }
  }

  async function handleDelete(versionId: string) {
    const res = await fetch(`/api/versions?id=${encodeURIComponent(versionId)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await load();
    }
  }

  return (
    <div
      className="fixed inset-0 z-[105] bg-black/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Version history"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[85vh] flex flex-col bg-white dark:bg-[#111827] border border-transparent dark:border-[#1E293B] rounded-2xl shadow-2xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#E5E9F0] dark:border-[#1E293B]">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-[#1F1F1F] dark:text-[#F1F5F9]">
              Version History
            </h2>
            <p className="text-xs text-[#5F6368] dark:text-[#94A3B8] truncate">
              /{filePath}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] px-3 rounded-full text-sm text-[#444746] dark:text-[#CBD5E1] hover:bg-[#F0F4F9] dark:hover:bg-[#1E293B] cursor-pointer"
          >
            Close
          </button>
        </div>

        {msg ? (
          <p className="mt-3 text-xs font-medium text-[#137333] dark:text-[#4ADE80]">
            {msg}
          </p>
        ) : null}

        <div className="mt-4 flex-1 overflow-y-auto space-y-2">
          {loading ? (
            <p className="text-sm text-[#5F6368] dark:text-[#94A3B8]">Loading versions...</p>
          ) : versions.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#5F6368] dark:text-[#94A3B8]">
              No previous versions saved yet. Snapshots are created automatically when a file is edited or overwritten.
            </p>
          ) : (
            versions.map((v) => (
              <div
                key={v.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F7F9FC] dark:bg-[#1E293B] border border-[#E5E9F0] dark:border-[#334155]"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#1F1F1F] dark:text-[#F1F5F9] tabular-nums">
                    {formatDate(v.createdAt)} · {formatBytes(v.size)}
                  </p>
                  <p className="text-[11px] text-[#5F6368] dark:text-[#94A3B8] font-mono">
                    {v.source} · {v.sha256.slice(0, 12)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleRestore(v.id)}
                    className="min-h-[32px] px-3 rounded-full bg-[#0B57D0] dark:bg-[#2563EB] text-white text-xs font-medium hover:bg-[#0842A0] cursor-pointer"
                  >
                    Restore
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(v.id)}
                    className="min-h-[32px] px-2.5 rounded-full text-xs font-medium text-[#B3261E] dark:text-[#F87171] hover:bg-[#FCE8E6] dark:hover:bg-[#7F1D1D]/40 cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
