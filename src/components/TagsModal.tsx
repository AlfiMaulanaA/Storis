"use client";

import { useEffect, useState } from "react";

export function TagsModal({
  targetPath,
  initialTags,
  onUpdated,
  onClose,
}: {
  targetPath: string | null;
  initialTags: string[];
  onUpdated: () => Promise<void> | void;
  onClose: () => void;
}) {
  const [tags, setTags] = useState<string[]>(initialTags);
  const [input, setInput] = useState("");

  useEffect(() => {
    setTags(initialTags);
    setInput("");
  }, [targetPath, initialTags]);

  useEffect(() => {
    if (!targetPath) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [targetPath, onClose]);

  if (!targetPath) return null;

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || !targetPath) return;
    const res = await fetch("/api/tags", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: targetPath, tag: trimmed }),
    });
    if (res.ok) {
      const data = (await res.json()) as { tags?: string[] };
      setTags(data.tags || []);
      setInput("");
      await onUpdated();
    }
  }

  async function handleRemove(tag: string) {
    if (!targetPath) return;
    const res = await fetch("/api/tags", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: targetPath, tag }),
    });
    if (res.ok) {
      const data = (await res.json()) as { tags?: string[] };
      setTags(data.tags || []);
      await onUpdated();
    }
  }

  return (
    <div
      className="fixed inset-0 z-[105] bg-black/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Manage Tags"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-[#111827] border border-transparent dark:border-[#1E293B] rounded-2xl shadow-2xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#E5E9F0] dark:border-[#1E293B]">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-[#1F1F1F] dark:text-[#F1F5F9]">
              Tags
            </h2>
            <p className="text-xs text-[#5F6368] dark:text-[#94A3B8] truncate">
              /{targetPath}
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

        <form onSubmit={handleAdd} className="mt-4 flex gap-2">
          <input
            type="text"
            autoFocus
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="e.g. pajak-2026, important"
            className="flex-1 min-h-[40px] px-3 rounded-xl border border-[#747775] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-sm text-[#1F1F1F] dark:text-[#F1F5F9]"
          />
          <button
            type="submit"
            disabled={!input.trim()}
            className="min-h-[40px] px-4 rounded-full bg-[#0B57D0] dark:bg-[#2563EB] text-white text-xs font-medium hover:bg-[#0842A0] disabled:opacity-50 cursor-pointer"
          >
            Add
          </button>
        </form>

        <div className="mt-4 flex flex-wrap gap-2">
          {tags.length === 0 ? (
            <p className="text-xs text-[#5F6368] dark:text-[#94A3B8]">
              No tags assigned yet.
            </p>
          ) : (
            tags.map((t) => (
              <span
                key={t}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E8F0FE] dark:bg-[#1E3A8A]/60 text-xs font-medium text-[#0B57D0] dark:text-[#93C5FD]"
              >
                <span>#{t}</span>
                <button
                  type="button"
                  onClick={() => void handleRemove(t)}
                  aria-label={`Remove ${t}`}
                  className="hover:opacity-75 cursor-pointer"
                >
                  ×
                </button>
              </span>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
