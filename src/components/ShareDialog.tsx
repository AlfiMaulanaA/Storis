"use client";

import { useEffect, useRef, useState } from "react";
import type { FileEntry } from "@/lib/file-service";
import type { Messages } from "@/lib/i18n";
import { copyToClipboard } from "@/lib/clipboard";

export function ShareDialog({
  entry,
  onClose,
  t,
}: {
  entry: FileEntry | null;
  onClose: () => void;
  t: Messages;
}) {
  const [ttlSeconds, setTtlSeconds] = useState(3600);
  const [pin, setPin] = useState("");
  const [createdUrl, setCreatedUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const urlInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!entry) return;
    setTtlSeconds(3600);
    setPin("");
    setCreatedUrl("");
    setCopied(false);
    setError("");
  }, [entry]);

  useEffect(() => {
    if (!entry) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [entry, onClose]);

  if (!entry) return null;

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!entry) return;
    setError("");
    const res = await fetch("/api/share", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: entry.path, ttlSeconds, pin }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      link?: { id: string };
      error?: string;
    };
    if (!res.ok || !data.link) {
      setError(data.error || "Failed to create share link");
      return;
    }
    setCreatedUrl(`${window.location.origin}/share/${data.link.id}`);
  }

  async function handleCopy() {
    urlInputRef.current?.select();
    const ok = await copyToClipboard(createdUrl);
    if (ok) {
      setCopied(true);
      setError("");
    } else {
      setError("Could not copy automatically. Please press Ctrl+C / Cmd+C.");
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.shareTitle}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-[#1E293B] rounded-2xl shadow-2xl p-6 relative z-[101]"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-medium text-[#1F1F1F] dark:text-[#F1F5F9]">
          {t.shareTitle}
        </h2>
        <p className="mt-1 text-xs text-[#5F6368] dark:text-[#94A3B8] truncate">
          /{entry.path}
        </p>

        {createdUrl ? (
          <div className="mt-5 space-y-4">
            <input
              ref={urlInputRef}
              type="text"
              readOnly
              value={createdUrl}
              onClick={(e) => (e.target as HTMLInputElement).select()}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#E5E9F0] dark:border-[#334155] bg-[#F7F9FC] dark:bg-[#0F172A] text-xs text-[#1F1F1F] dark:text-[#F1F5F9] font-mono"
            />
            {copied ? (
              <p className="text-xs text-[#137333] dark:text-[#4ADE80]">
                {t.copiedMsg}
              </p>
            ) : null}
            {error ? (
              <p className="text-xs text-[#B3261E] dark:text-[#F87171]">
                {error}
              </p>
            ) : null}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-4 rounded-full text-sm font-medium text-[#444746] dark:text-[#CBD5E1] hover:bg-[#F0F4F9] dark:hover:bg-[#334155] cursor-pointer"
              >
                {t.close}
              </button>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="min-h-[40px] px-5 rounded-full bg-[#0B57D0] dark:bg-[#3B82F6] text-white text-sm font-medium hover:bg-[#0842A0] dark:hover:bg-[#2563EB] cursor-pointer"
              >
                {t.copyLinkBtn}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCreate} className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="share-ttl"
                className="block text-xs font-medium text-[#444746] dark:text-[#CBD5E1] mb-1"
              >
                {t.shareExpiryLabel}
              </label>
              <select
                id="share-ttl"
                value={ttlSeconds}
                onChange={(e) => setTtlSeconds(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#747775] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-sm text-[#1F1F1F] dark:text-[#F1F5F9]"
              >
                <option value={3600}>1 hour</option>
                <option value={86400}>24 hours</option>
                <option value={604800}>7 days</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="share-pin-input"
                className="block text-xs font-medium text-[#444746] dark:text-[#CBD5E1] mb-1"
              >
                {t.sharePinLabel}
              </label>
              <input
                id="share-pin-input"
                type="text"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder={t.sharePinPlaceholder}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#747775] dark:border-[#475569] bg-white dark:bg-[#0F172A] text-sm text-[#1F1F1F] dark:text-[#F1F5F9]"
              />
            </div>

            {error ? (
              <p className="text-xs text-[#B3261E] dark:text-[#F87171]">
                {error}
              </p>
            ) : null}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-4 rounded-full text-sm font-medium text-[#444746] dark:text-[#CBD5E1] hover:bg-[#F0F4F9] dark:hover:bg-[#334155] cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-5 rounded-full bg-[#0B57D0] dark:bg-[#3B82F6] text-white text-sm font-medium hover:bg-[#0842A0] dark:hover:bg-[#2563EB] cursor-pointer"
              >
                {t.createShareBtn}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
