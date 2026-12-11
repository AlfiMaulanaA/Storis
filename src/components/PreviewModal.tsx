"use client";

import { useEffect, useState } from "react";
import type { FileEntry } from "@/lib/file-service";
import { formatBytes } from "@/lib/format";

export function PreviewModal({
  entry,
  onClose,
}: {
  entry: FileEntry | null;
  onClose: () => void;
}) {
  const [videoError, setVideoError] = useState(false);
  const [textContent, setTextContent] = useState<string | null>(null);

  useEffect(() => {
    setVideoError(false);
    setTextContent(null);
    if (!entry) return;

    const mime = entry.mimeType || "";
    if (
      mime.startsWith("text/") ||
      mime.includes("json")
    ) {
      fetch(`/api/files/content?path=${encodeURIComponent(entry.path)}`)
        .then((r) => (r.ok ? r.text() : Promise.reject()))
        .then((txt) => setTextContent(txt.slice(0, 200000)))
        .catch(() => setTextContent("Gagal memuat isi file teks."));
    }
  }, [entry]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && entry) onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [entry, onClose]);

  if (!entry) return null;

  const contentUrl = `/api/files/content?path=${encodeURIComponent(entry.path)}`;
  const downloadUrl = `${contentUrl}&download=1`;
  const mime = entry.mimeType || "";

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${entry.name}`}
    >
      <div className="w-full max-w-4xl max-h-[90vh] bg-white rounded-xl border border-[#E2E8F0] shadow-xl flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[#0F172A] truncate">
              {entry.name}
            </h2>
            <p className="text-xs text-[#64748B] tabular-nums">
              {formatBytes(entry.size)}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={downloadUrl}
              className="min-h-[44px] px-3 rounded-lg bg-[#1A73E8] text-white text-sm font-medium flex items-center hover:bg-[#1557B0]"
            >
              Download
            </a>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-3 rounded-lg border border-[#E2E8F0] text-sm text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-[#F8FAFC] p-4 flex items-center justify-center min-h-[280px]">
          {mime.startsWith("image/") ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={contentUrl}
              alt={entry.name}
              loading="lazy"
              className="max-w-full max-h-[70vh] object-contain rounded"
            />
          ) : mime.startsWith("video/") ? (
            videoError ? (
              <div className="text-center max-w-sm">
                <p className="text-sm text-[#0F172A] font-medium">
                  Format atau codec video ini tidak didukung oleh browser.
                </p>
                <p className="mt-1 text-xs text-[#475569]">
                  Anda tetap dapat mengunduh file aslinya untuk diputar di perangkat.
                </p>
                <a
                  href={downloadUrl}
                  className="mt-4 inline-flex items-center min-h-[44px] px-4 rounded-lg bg-[#1A73E8] text-white text-sm font-medium hover:bg-[#1557B0]"
                >
                  Download Video
                </a>
              </div>
            ) : (
              <video
                src={contentUrl}
                controls
                onError={() => setVideoError(true)}
                className="max-w-full max-h-[70vh] rounded bg-black"
              />
            )
          ) : mime.startsWith("audio/") ? (
            <audio src={contentUrl} controls className="w-full max-w-md" />
          ) : mime === "application/pdf" ? (
            <iframe
              src={contentUrl}
              title={entry.name}
              className="w-full h-[70vh] rounded border border-[#E2E8F0] bg-white"
            />
          ) : textContent !== null ? (
            <pre className="w-full h-full max-h-[70vh] overflow-auto p-4 bg-white border border-[#E2E8F0] rounded-lg text-xs text-[#0F172A] font-mono whitespace-pre-wrap">
              {textContent}
            </pre>
          ) : (
            <div className="text-center">
              <p className="text-sm text-[#475569]">
                Preview tidak tersedia untuk jenis file ini.
              </p>
              <a
                href={downloadUrl}
                className="mt-3 inline-flex items-center min-h-[44px] px-4 rounded-lg bg-[#1A73E8] text-white text-sm font-medium hover:bg-[#1557B0]"
              >
                Download File
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
