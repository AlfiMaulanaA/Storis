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
      const url = `/api/share/${encodeURIComponent(token)}${
        pin ? `?pin=${encodeURIComponent(pin)}` : ""
      }`;
      const res = await fetch(url);
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        setError(d.error || "Failed to download");
        return;
      }
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objUrl;
      a.download = meta?.name || "storis-share";
      a.click();
      URL.revokeObjectURL(objUrl);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#F0F4F9] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl p-8 shadow-sm border border-[#E5E9F0]">
        <h1 className="text-xl font-semibold text-[#1F1F1F]">Storis Share</h1>
        {error && !meta ? (
          <p className="mt-4 text-sm text-[#B3261E]">{error}</p>
        ) : !meta ? (
          <p className="mt-4 text-sm text-[#5F6368]">Loading...</p>
        ) : (
          <form onSubmit={handleDownload} className="mt-5 space-y-4">
            <div className="p-3.5 rounded-xl bg-[#F7F9FC] border border-[#E5E9F0]">
              <p className="text-sm font-medium text-[#1F1F1F] truncate">
                {meta.name}
              </p>
              <p className="mt-0.5 text-xs text-[#5F6368]">
                Expires {new Date(meta.expiresAt).toLocaleString()}
              </p>
            </div>

            {meta.hasPin ? (
              <div>
                <label
                  htmlFor="share-pin"
                  className="block text-xs font-medium text-[#444746] mb-1"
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
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#747775] text-sm text-[#1F1F1F]"
                />
              </div>
            ) : null}

            {error ? <p className="text-xs text-[#B3261E]">{error}</p> : null}

            <button
              type="submit"
              disabled={downloading}
              className="w-full min-h-[46px] rounded-full bg-[#0B57D0] text-white text-sm font-medium hover:bg-[#0842A0] disabled:opacity-60 cursor-pointer"
            >
              {downloading ? "Downloading..." : "Download"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
