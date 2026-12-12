"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { FileEntry } from "@/lib/file-service";

export interface PaletteAction {
  id: string;
  label: string;
  hint?: string;
  run: () => void;
}

export function CommandPalette({
  open,
  actions,
  onSelectEntry,
  onClose,
}: {
  open: boolean;
  actions: PaletteAction[];
  onSelectEntry: (entry: FileEntry) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<FileEntry[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setResults([]);
      setActiveIdx(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      const res = await fetch(
        `/api/files/search?q=${encodeURIComponent(trimmed)}&limit=10`
      );
      if (res.ok) {
        const data = (await res.json()) as { entries?: FileEntry[] };
        setResults(data.entries || []);
        setActiveIdx(0);
      }
    }, 140);
    return () => clearTimeout(timer);
  }, [open, query]);

  const filteredActions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter((a) => a.label.toLowerCase().includes(q));
  }, [actions, query]);

  const combined = useMemo(() => {
    const list: Array<
      | { kind: "file"; entry: FileEntry }
      | { kind: "action"; action: PaletteAction }
    > = [];
    for (const entry of results) list.push({ kind: "file", entry });
    for (const action of filteredActions) list.push({ kind: "action", action });
    return list;
  }, [results, filteredActions]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIdx((i) => (combined.length ? (i + 1) % combined.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIdx((i) =>
          combined.length ? (i - 1 + combined.length) % combined.length : 0
        );
      } else if (e.key === "Enter" && combined[activeIdx]) {
        e.preventDefault();
        const picked = combined[activeIdx];
        onClose();
        if (picked.kind === "file") onSelectEntry(picked.entry);
        else picked.action.run();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, combined, activeIdx, onSelectEntry, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[110] bg-black/50 flex items-start justify-center pt-[12vh] p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white dark:bg-[#111827] border border-[#E5E9F0] dark:border-[#1E293B] rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[#E5E9F0] dark:border-[#1E293B] flex items-center gap-3">
          <svg className="w-4 h-4 text-[#5F6368] dark:text-[#94A3B8] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" strokeLinecap="round" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search files, folders, or commands..."
            className="w-full bg-transparent text-sm text-[#1F1F1F] dark:text-[#F1F5F9] placeholder-[#5F6368] dark:placeholder-[#94A3B8] focus:outline-none"
          />
          <kbd className="text-[11px] px-1.5 py-0.5 rounded bg-[#F0F4F9] dark:bg-[#1E293B] text-[#5F6368] dark:text-[#94A3B8]">
            Esc
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-0.5">
          {combined.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#5F6368] dark:text-[#94A3B8]">
              No matching files or commands.
            </p>
          ) : (
            combined.map((item, idx) => {
              const active = idx === activeIdx;
              if (item.kind === "file") {
                return (
                  <button
                    key={`file-${item.entry.path}`}
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectEntry(item.entry);
                    }}
                    className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between text-left text-sm cursor-pointer ${
                      active
                        ? "bg-[#E8F0FE] dark:bg-[#1E3A8A] text-[#0B57D0] dark:text-white"
                        : "text-[#1F1F1F] dark:text-[#F1F5F9] hover:bg-[#F0F4F9] dark:hover:bg-[#1E293B]"
                    }`}
                  >
                    <span className="truncate font-medium flex items-center gap-2">
                      {item.entry.isDir ? (
                        <svg className="w-4 h-4 shrink-0 opacity-80" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M10 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z" />
                        </svg>
                      ) : (
                        <svg className="w-4 h-4 shrink-0 opacity-80" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                          <path d="M14 2v6h6" />
                        </svg>
                      )}
                      <span className="truncate">{item.entry.name}</span>
                    </span>
                    <span className="text-[11px] text-[#5F6368] dark:text-[#94A3B8] truncate ml-2">
                      /{item.entry.path}
                    </span>
                  </button>
                );
              }
              return (
                <button
                  key={`act-${item.action.id}`}
                  type="button"
                  onClick={() => {
                    onClose();
                    item.action.run();
                  }}
                  className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between text-left text-sm cursor-pointer ${
                    active
                      ? "bg-[#E8F0FE] dark:bg-[#1E3A8A] text-[#0B57D0] dark:text-white"
                      : "text-[#1F1F1F] dark:text-[#F1F5F9] hover:bg-[#F0F4F9] dark:hover:bg-[#1E293B]"
                  }`}
                >
                  <span>{item.action.label}</span>
                  {item.action.hint ? (
                    <span className="text-[11px] text-[#5F6368] dark:text-[#94A3B8]">
                      {item.action.hint}
                    </span>
                  ) : null}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
