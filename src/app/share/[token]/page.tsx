"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

export default function ShareDownloadPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token || "";
  const [meta, setMeta] = useState<{
    name: string;
    hasPin: boolean;
    expiresAt: number;
  } | null>(null);
  const [error, setError] = useState("");
  const [pin, setPin] = useState("");
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!token) return;
    fetch(`/api/share/${encodeURIComponent(token)}?meta=1`)
      .then(async (r) => {
        if (!r.ok) {
          const d = (await r.json().catch(() => ({}))) as { error?: string };
          throw new Error(d.error || "Link unavailable");
        }
        return r.json();
      })
      .then((d) => setMeta(d))
      .catch((e: Error) => setError(e.message));
  }, [token]);

  async function handleDownload(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setDownloading(true);
    try {
      if (meta?.hasPin) {
        const res = await fetch(`/api/share/${encodeURIComponent(token)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pin }),
        });
        if (!res.ok) {
          const d = (await res.json().catch(() => ({}))) as { error?: string };
          setError(d.error || "Invalid PIN");
          return;
        }
      }
      window.location.assign(`/api/share/${encodeURIComponent(token)}`);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#F0F4F9] dark:bg-[#0B1120] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-[#111827] rounded-3xl p-8 shadow-sm border border-[#E5E9F0] dark:border-[#1E293B]">
        <h1 className="text-xl font-semibold text-[#1F1F1F] dark:text-[#F1F5F9]">Storis Share</h1>
        {error && !meta ? (
          <p className="mt-4 text-sm text-[#B3261E] dark:text-[#F87171]">{error}</p>
        ) : !meta ? (
          <p className="mt-4 text-sm text-[#5F6368] dark:text-[#94A3B8]">Loading...</p>
        ) : (
          <form onSubmit={handleDownload} className="mt-5 space-y-4">
            <div className="p-3.5 rounded-xl bg-[#F7F9FC] dark:bg-[#1E293B] border border-[#E5E9F0] dark:border-[#334155]">
              <p className="text-sm font-medium text-[#1F1F1F] dark:text-[#F1F5F9] truncate">
                {meta.name}
              </p>
              <p className="mt-0.5 text-xs text-[#5F6368] dark:text-[#94A3B8]">
                Expires {new Date(meta.expiresAt).toLocaleString()}
              </p>
            </div>

            {meta.hasPin ? (
              <div>
                <label
                  htmlFor="share-pin"
                  className="block text-xs font-medium text-[#444746] dark:text-[#CBD5E1] mb-1"
                >
                  PIN
                </label>
                <input
                  id="share-pin"
                  type="password"
                  required
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="Enter PIN"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#747775] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-sm text-[#1F1F1F] dark:text-[#F1F5F9]"
                />
              </div>
            ) : null}

            {error ? <p className="text-xs text-[#B3261E] dark:text-[#F87171]">{error}</p> : null}

            <button
              type="submit"
              disabled={downloading}
              className="w-full min-h-[46px] rounded-full bg-[#0B57D0] dark:bg-[#2563EB] text-white text-sm font-medium hover:bg-[#0842A0] dark:hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer"
            >
              {downloading ? "Verifying..." : "Download"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
