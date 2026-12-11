"use client";

import { useEffect, useState } from "react";
import type { DuplicateGroup } from "@/lib/file-service";
import type { Messages } from "@/lib/i18n";
import { formatBytes } from "@/lib/format";

export function DuplicatesModal({
  open,
  onTrashPath,
  onClose,
  t,
}: {
  open: boolean;
  onTrashPath: (path: string) => Promise<void>;
  onClose: () => void;
  t: Messages;
}) {
  const [groups, setGroups] = useState<DuplicateGroup[]>([]);
  const [loading, setLoading] = useState(false);

  async function loadDuplicates() {
    setLoading(true);
    try {
      const res = await fetch("/api/files/duplicates");
      if (res.ok) {
        const data = (await res.json()) as { groups?: DuplicateGroup[] };
        setGroups(data.groups || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (open) void loadDuplicates();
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

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.duplicatesTitle}
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[85vh] flex flex-col bg-white rounded-2xl shadow-2xl p-6 relative z-[101]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 border-b border-[#E5E9F0]">
          <h2 className="text-lg font-semibold text-[#1F1F1F]">
            {t.duplicatesTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] px-3 rounded-full text-sm font-medium text-[#444746] hover:bg-[#F0F4F9] cursor-pointer"
          >
            {t.close}
          </button>
        </div>

        <div className="mt-4 flex-1 overflow-y-auto space-y-4">
          {loading ? (
            <p className="text-sm text-[#5F6368]">{t.scanningDuplicates}</p>
          ) : groups.length === 0 ? (
            <p className="text-sm text-[#5F6368] py-8 text-center">
              {t.duplicatesEmpty}
            </p>
          ) : (
            groups.map((g) => (
              <div
                key={g.hash}
                className="rounded-xl border border-[#E5E9F0] bg-[#F7F9FC] p-3.5"
              >
                <div className="flex items-center justify-between text-xs text-[#5F6368] pb-2 border-b border-[#E5E9F0]">
                  <span className="font-mono">{g.hash.slice(0, 12)}</span>
                  <span className="tabular-nums font-medium text-[#1F1F1F]">
                    {formatBytes(g.size)} × {g.entries.length}
                  </span>
                </div>
                <ul className="mt-2 space-y-1.5">
                  {g.entries.map((entry) => (
                    <li
                      key={entry.path}
                      className="flex items-center justify-between gap-2 text-xs bg-white rounded-lg px-3 py-2"
                    >
                      <span className="truncate text-[#1F1F1F]">
                        /{entry.path}
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          await onTrashPath(entry.path);
                          await loadDuplicates();
                        }}
                        className="shrink-0 px-2.5 py-1 rounded-full text-[#B3261E] hover:bg-[#FCE8E6] font-medium cursor-pointer"
                      >
                        {t.delete}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
