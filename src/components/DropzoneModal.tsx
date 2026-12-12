"use client";

import { useEffect, useState } from "react";
import type { UploadRequestRecord } from "@/lib/dropzone-service";
import { copyToClipboard } from "@/lib/clipboard";
import { formatDate } from "@/lib/format";

export function DropzoneModal({
  open,
  currentPath,
  onClose,
}: {
  open: boolean;
  currentPath: string;
  onClose: () => void;
}) {
  const [requests, setRequests] = useState<UploadRequestRecord[]>([]);
  const [title, setTitle] = useState("Upload Files");
  const [targetDir, setTargetDir] = useState(currentPath);
  const [ttlSeconds, setTtlSeconds] = useState(86400 * 7);
  const [pin, setPin] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/drop");
    if (res.ok) {
      const data = (await res.json()) as { requests?: UploadRequestRecord[] };
      setRequests(data.requests || []);
    }
  }

  useEffect(() => {
    if (open) {
      setTargetDir(currentPath);
      setTitle("Upload Files");
      setPin("");
      setCopiedId(null);
      void load();
    }
  }, [open, currentPath]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/drop", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetDir, title, ttlSeconds, pin }),
    });
    if (res.ok) {
      setPin("");
      await load();
    }
  }

  async function handleRevoke(id: string) {
    await fetch(`/api/drop?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await load();
  }

  async function handleCopy(id: string) {
    const url = `${window.location.origin}/drop/${id}`;
    const ok = await copyToClipboard(url);
    if (ok) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Upload Request Links"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[88vh] flex flex-col bg-white dark:bg-[#111827] border border-transparent dark:border-[#1E293B] rounded-2xl shadow-2xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#E5E9F0] dark:border-[#1E293B]">
          <div>
            <h2 className="text-lg font-semibold text-[#1F1F1F] dark:text-[#F1F5F9]">
              Upload Request Links (Dropzone)
            </h2>
            <p className="text-xs text-[#5F6368] dark:text-[#94A3B8]">
              Let anyone on your LAN upload files into a target folder without seeing your Drive.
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

        <form onSubmit={handleCreate} className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 pb-4 border-b border-[#E5E9F0] dark:border-[#1E293B]">
          <div>
            <label className="block text-xs font-medium text-[#444746] dark:text-[#CBD5E1] mb-1">
              Dropzone Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full min-h-[38px] px-3 rounded-xl border border-[#747775] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs text-[#1F1F1F] dark:text-[#F1F5F9]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#444746] dark:text-[#CBD5E1] mb-1">
              Target Folder (relative)
            </label>
            <input
              type="text"
              value={targetDir}
              onChange={(e) => setTargetDir(e.target.value)}
              placeholder="e.g. Inbox or Photos/Event"
              className="w-full min-h-[38px] px-3 rounded-xl border border-[#747775] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs text-[#1F1F1F] dark:text-[#F1F5F9]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#444746] dark:text-[#CBD5E1] mb-1">
              Expires In
            </label>
            <select
              value={ttlSeconds}
              onChange={(e) => setTtlSeconds(Number(e.target.value))}
              className="w-full min-h-[38px] px-3 rounded-xl border border-[#747775] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs text-[#1F1F1F] dark:text-[#F1F5F9]"
            >
              <option value={3600}>1 hour</option>
              <option value={86400}>24 hours</option>
              <option value={604800}>7 days</option>
              <option value={2592000}>30 days</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#444746] dark:text-[#CBD5E1] mb-1">
              Optional PIN
            </label>
            <input
              type="password"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Leave empty for no PIN"
              className="w-full min-h-[38px] px-3 rounded-xl border border-[#747775] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs text-[#1F1F1F] dark:text-[#F1F5F9]"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <button
              type="submit"
              className="min-h-[38px] px-4 rounded-full bg-[#0B57D0] dark:bg-[#2563EB] text-white text-xs font-medium hover:bg-[#0842A0] cursor-pointer"
            >
              Create Dropzone Link
            </button>
          </div>
        </form>

        <div className="mt-4 flex-1 overflow-y-auto space-y-2">
          {requests.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#5F6368] dark:text-[#94A3B8]">
              No active upload request links.
            </p>
          ) : (
            requests.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F7F9FC] dark:bg-[#1E293B] border border-[#E5E9F0] dark:border-[#334155]"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#1F1F1F] dark:text-[#F1F5F9] truncate flex items-center gap-1.5">
                    <span>{r.title}</span>
                    {r.hasPin ? (
                      <svg className="w-3.5 h-3.5 text-[#5F6368] dark:text-[#94A3B8] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <rect x="3" y="11" width="18" height="11" rx="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                      </svg>
                    ) : null}
                  </p>
                  <p className="text-[11px] text-[#5F6368] dark:text-[#94A3B8] truncate">
                    /{r.targetDir || "My Drive"} · {r.uploadCount} file(s) · Expires {formatDate(r.expiresAt)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleCopy(r.id)}
                    className="min-h-[32px] px-3 rounded-full bg-white dark:bg-[#0F172A] border border-[#E5E9F0] dark:border-[#334155] text-xs font-medium text-[#0B57D0] dark:text-[#60A5FA] cursor-pointer"
                  >
                    {copiedId === r.id ? "Copied" : "Copy Link"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRevoke(r.id)}
                    className="min-h-[32px] px-2.5 rounded-full text-xs font-medium text-[#B3261E] dark:text-[#F87171] hover:bg-[#FCE8E6] dark:hover:bg-[#7F1D1D]/40 cursor-pointer"
                  >
                    Revoke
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
