"use client";

import { useEffect, useState } from "react";
import type { FileEntry } from "@/lib/file-service";
import type { Messages } from "@/lib/i18n";

export function MoveDialog({
  open,
  itemCount,
  initialDir,
  onMove,
  onClose,
  t,
}: {
  open: boolean;
  itemCount: number;
  initialDir: string;
  onMove: (destDir: string) => void | Promise<void>;
  onClose: () => void;
  t: Messages;
}) {
  const [browseDir, setBrowseDir] = useState(initialDir);
  const [folders, setFolders] = useState<FileEntry[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setBrowseDir(initialDir);
  }, [open, initialDir]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    fetch(`/api/files?path=${encodeURIComponent(browseDir)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data: { entries?: FileEntry[] }) => {
        if (!cancelled) {
          setFolders((data.entries || []).filter((e) => e.isDir));
        }
      })
      .catch(() => {
        if (!cancelled) setFolders([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, browseDir]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const parentDir = browseDir.includes("/")
    ? browseDir.slice(0, browseDir.lastIndexOf("/"))
    : "";

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.moveTitle(itemCount)}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-6 relative z-[101]"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-medium text-[#1F1F1F]">
          {t.moveTitle(itemCount)}
        </h2>

        <div className="mt-3 flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#F0F4F9] text-xs">
          <span className="font-medium text-[#1F1F1F] truncate">
            /{browseDir || t.myDrive}
          </span>
          {browseDir ? (
            <button
              type="button"
              onClick={() => setBrowseDir(parentDir)}
              className="shrink-0 px-2.5 py-1 rounded-full bg-white text-[#0B57D0] font-medium hover:bg-[#E8F0FE] cursor-pointer"
            >
              {t.upFolder}
            </button>
          ) : null}
        </div>

        <div className="mt-3 border border-[#E5E9F0] rounded-xl h-56 overflow-y-auto divide-y divide-[#E5E9F0]">
          {loading ? (
            <p className="p-4 text-xs text-[#5F6368]">{t.loadingFolder}</p>
          ) : folders.length === 0 ? (
            <p className="p-4 text-xs text-[#5F6368]">{t.noSubfolders}</p>
          ) : (
            folders.map((folder) => (
              <button
                key={folder.path}
                type="button"
                onClick={() => setBrowseDir(folder.path)}
                className="w-full min-h-[44px] px-3.5 flex items-center gap-2.5 text-left text-sm text-[#1F1F1F] hover:bg-[#F0F4F9] cursor-pointer"
              >
                <svg className="w-4 h-4 text-[#5F6368] shrink-0" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M10 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z" />
                </svg>
                <span className="truncate">{folder.name}</span>
              </button>
            ))
          )}
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 rounded-full text-sm font-medium text-[#444746] hover:bg-[#F0F4F9] cursor-pointer"
          >
            {t.cancel}
          </button>
          <button
            type="button"
            onClick={() => {
              void onMove(browseDir);
              onClose();
            }}
            className="min-h-[42px] px-5 rounded-full bg-[#0B57D0] text-white text-sm font-medium hover:bg-[#0842A0] cursor-pointer"
          >
            {t.moveHereBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
