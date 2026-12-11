"use client";

import { useEffect, useRef, useState } from "react";
import type { VaultItem } from "@/lib/vault-service";
import { formatBytes, formatDate } from "@/lib/format";

export function VaultModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [configured, setConfigured] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [items, setItems] = useState<VaultItem[]>([]);
  const [passphrase, setPassphrase] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function refresh() {
    setLoading(true);
    try {
      const res = await fetch("/api/vault");
      if (res.ok) {
        const data = (await res.json()) as {
          configured: boolean;
          unlocked: boolean;
          items: VaultItem[];
        };
        setConfigured(data.configured);
        setUnlocked(data.unlocked);
        setItems(data.items || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (open) {
      setError("");
      setPassphrase("");
      void refresh();
    }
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

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/vault", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: configured ? "unlock" : "setup",
        passphrase,
      }),
    });
    if (!res.ok) {
      const d = (await res.json().catch(() => ({}))) as { error?: string };
      setError(d.error || "Failed");
      return;
    }
    setPassphrase("");
    await refresh();
  }

  async function handleLock() {
    await fetch("/api/vault", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "lock" }),
    });
    setUnlocked(false);
    setItems([]);
  }

  async function handleUpload(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    setError("");
    try {
      for (const f of Array.from(files)) {
        const fd = new FormData();
        fd.append("file", f);
        const res = await fetch("/api/vault", { method: "PUT", body: fd });
        if (!res.ok) {
          const d = (await res.json().catch(() => ({}))) as { error?: string };
          setError(d.error || "Upload failed");
        }
      }
      await refresh();
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(id: string) {
    await fetch(`/api/vault?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    await refresh();
  }

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Encrypted Vault"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[85vh] flex flex-col bg-white dark:bg-[#111827] border border-transparent dark:border-[#1E293B] rounded-2xl shadow-2xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 border-b border-[#E5E9F0] dark:border-[#1E293B]">
          <div>
            <h2 className="text-lg font-semibold text-[#1F1F1F] dark:text-[#F1F5F9]">
              Encrypted Vault (AES-256-GCM)
            </h2>
            <p className="text-xs text-[#5F6368] dark:text-[#94A3B8]">
              Server-side encrypted storage protected by a second PIN/passphrase.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {unlocked ? (
              <button
                type="button"
                onClick={() => void handleLock()}
                className="min-h-[36px] px-3 rounded-full bg-[#FCE8E6] dark:bg-[#7F1D1D]/40 text-xs font-medium text-[#B3261E] dark:text-[#FCA5A5] cursor-pointer"
              >
                Lock Vault
              </button>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[36px] px-3 rounded-full text-sm text-[#444746] dark:text-[#CBD5E1] hover:bg-[#F0F4F9] dark:hover:bg-[#1E293B] cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>

        {loading ? (
          <p className="py-10 text-sm text-[#5F6368] dark:text-[#94A3B8]">Loading...</p>
        ) : !unlocked ? (
          <form onSubmit={handleAuth} className="mt-6 space-y-4 max-w-sm mx-auto w-full py-6">
            <h3 className="text-sm font-medium text-[#1F1F1F] dark:text-[#F1F5F9]">
              {configured ? "Enter Vault PIN / Passphrase" : "Create Vault PIN / Passphrase"}
            </h3>
            <input
              type="password"
              required
              minLength={4}
              autoFocus
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              placeholder="Minimum 4 characters"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#747775] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-sm text-[#1F1F1F] dark:text-[#F1F5F9]"
            />
            {error ? <p className="text-xs text-[#B3261E] dark:text-[#F87171]">{error}</p> : null}
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-full bg-[#0B57D0] dark:bg-[#2563EB] text-white text-sm font-medium hover:bg-[#0842A0] cursor-pointer"
            >
              {configured ? "Unlock Vault" : "Initialize & Unlock"}
            </button>
          </form>
        ) : (
          <div className="mt-4 flex-1 overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#5F6368] dark:text-[#94A3B8]">
                {items.length} encrypted file(s)
              </span>
              <div>
                <input
                  ref={fileRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => void handleUpload(e.target.files)}
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileRef.current?.click()}
                  className="min-h-[38px] px-4 rounded-full bg-[#0B57D0] dark:bg-[#2563EB] text-white text-xs font-medium hover:bg-[#0842A0] disabled:opacity-50 cursor-pointer"
                >
                  {uploading ? "Encrypting..." : "+ Add Encrypted File"}
                </button>
              </div>
            </div>

            {error ? <p className="text-xs text-[#B3261E] dark:text-[#F87171]">{error}</p> : null}

            {items.length === 0 ? (
              <p className="py-10 text-center text-sm text-[#5F6368] dark:text-[#94A3B8]">
                Vault is empty. Files uploaded here are encrypted with AES-256-GCM.
              </p>
            ) : (
              <div className="space-y-2">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F7F9FC] dark:bg-[#1E293B] border border-[#E5E9F0] dark:border-[#334155]"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#1F1F1F] dark:text-[#F1F5F9] truncate">
                        {item.name}
                      </p>
                      <p className="text-xs text-[#5F6368] dark:text-[#94A3B8] tabular-nums">
                        {formatBytes(item.size)} · {formatDate(item.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <a
                        href={`/api/vault/${encodeURIComponent(item.id)}?download=1`}
                        className="min-h-[32px] px-3 rounded-full bg-white dark:bg-[#0F172A] border border-[#E5E9F0] dark:border-[#334155] text-xs font-medium text-[#1F1F1F] dark:text-[#F1F5F9] inline-flex items-center hover:bg-[#F0F4F9]"
                      >
                        Download
                      </a>
                      <button
                        type="button"
                        onClick={() => void handleDelete(item.id)}
                        className="min-h-[32px] px-2.5 rounded-full text-xs font-medium text-[#B3261E] dark:text-[#F87171] hover:bg-[#FCE8E6] dark:hover:bg-[#7F1D1D]/40 cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
