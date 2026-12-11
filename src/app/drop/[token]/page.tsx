"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";

export default function DropzonePublicPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token || "";
  const [meta, setMeta] = useState<{
    title: string;
    hasPin: boolean;
    expiresAt: number;
    uploadCount: number;
  } | null>(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!token) return;
    fetch(`/api/drop/${encodeURIComponent(token)}`)
      .then(async (r) => {
        if (!r.ok) {
          const d = (await r.json().catch(() => ({}))) as { error?: string };
          throw new Error(d.error || "Dropzone unavailable");
        }
        return r.json();
      })
      .then((d) => setMeta(d))
      .catch((e: Error) => setError(e.message));
  }, [token]);

  async function handleFiles(files: FileList | null) {
    if (!files?.length || !token) return;
    setError("");
    setStatus("");
    setUploading(true);
    let uploaded = 0;
    try {
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append("file", file);
        if (meta?.hasPin) fd.append("pin", pin);
        const res = await fetch(`/api/drop/${encodeURIComponent(token)}`, {
          method: "POST",
          body: fd,
        });
        if (!res.ok) {
          const d = (await res.json().catch(() => ({}))) as { error?: string };
          setError(d.error || `Failed to upload ${file.name}`);
          return;
        }
        uploaded++;
      }
      setStatus(`Uploaded ${uploaded} file(s) successfully.`);
    } finally {
      setUploading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#F0F4F9] dark:bg-[#0B1120] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-[#111827] rounded-3xl p-8 shadow-sm border border-[#E5E9F0] dark:border-[#1E293B]">
        <h1 className="text-xl font-semibold text-[#1F1F1F] dark:text-[#F1F5F9]">
          Storis Dropzone
        </h1>

        {error && !meta ? (
          <p className="mt-4 text-sm text-[#B3261E] dark:text-[#F87171]">{error}</p>
        ) : !meta ? (
          <p className="mt-4 text-sm text-[#5F6368] dark:text-[#94A3B8]">Loading...</p>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="p-3.5 rounded-xl bg-[#F7F9FC] dark:bg-[#1E293B] border border-[#E5E9F0] dark:border-[#334155]">
              <p className="text-sm font-medium text-[#1F1F1F] dark:text-[#F1F5F9]">
                {meta.title}
              </p>
              <p className="mt-0.5 text-xs text-[#5F6368] dark:text-[#94A3B8]">
                Expires {new Date(meta.expiresAt).toLocaleString()}
              </p>
            </div>

            {meta.hasPin ? (
              <div>
                <label className="block text-xs font-medium text-[#444746] dark:text-[#CBD5E1] mb-1">
                  PIN
                </label>
                <input
                  type="password"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="Enter upload PIN"
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#747775] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-sm text-[#1F1F1F] dark:text-[#F1F5F9]"
                />
              </div>
            ) : null}

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                void handleFiles(e.dataTransfer.files);
              }}
              className="border-2 border-dashed border-[#C4C7C5] dark:border-[#334155] rounded-2xl p-8 text-center"
            >
              <input
                ref={fileRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => void handleFiles(e.target.files)}
              />
              <p className="text-sm text-[#444746] dark:text-[#CBD5E1]">
                Drag & drop files here
              </p>
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
                className="mt-3 min-h-[40px] px-5 rounded-full bg-[#0B57D0] dark:bg-[#2563EB] text-white text-sm font-medium hover:bg-[#0842A0] disabled:opacity-50 cursor-pointer"
              >
                {uploading ? "Uploading..." : "Select Files"}
              </button>
            </div>

            {error ? <p className="text-xs text-[#B3261E] dark:text-[#F87171]">{error}</p> : null}
            {status ? <p className="text-xs text-[#137333] dark:text-[#4ADE80]">{status}</p> : null}
          </div>
        )}
      </div>
    </main>
  );
}
