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
    if (mime.startsWith("text/") || mime.includes("json")) {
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
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${entry.name}`}
    >
      <div className="w-full max-w-4xl max-h-[90vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E5E9F0] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[#1F1F1F] truncate">
              {entry.name}
            </h2>
            <p className="text-xs text-[#5F6368] tabular-nums">
              {formatBytes(entry.size)}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={downloadUrl}
              className="min-h-[40px] px-4 rounded-full bg-[#0B57D0] text-white text-sm font-medium inline-flex items-center hover:bg-[#0842A0]"
            >
              Download
            </a>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 rounded-full text-sm font-medium text-[#444746] hover:bg-[#F0F4F9] cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-[#F7F9FC] p-4 flex items-center justify-center min-h-[300px]">
          {mime.startsWith("image/") ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={contentUrl}
              alt={entry.name}
              loading="lazy"
              className="max-w-full max-h-[70vh] object-contain rounded-lg"
            />
          ) : mime.startsWith("video/") ? (
            videoError ? (
              <div className="text-center max-w-sm">
                <p className="text-sm text-[#1F1F1F] font-medium">
                  Format atau codec video ini tidak didukung oleh browser.
                </p>
                <p className="mt-1 text-xs text-[#5F6368]">
                  Anda tetap dapat mengunduh file aslinya untuk diputar di perangkat.
                </p>
                <a
                  href={downloadUrl}
                  className="mt-4 inline-flex items-center min-h-[44px] px-5 rounded-full bg-[#0B57D0] text-white text-sm font-medium hover:bg-[#0842A0]"
                >
                  Download Video
                </a>
              </div>
            ) : (
              <video
                src={contentUrl}
                controls
                onError={() => setVideoError(true)}
                className="max-w-full max-h-[70vh] rounded-lg bg-black"
              />
            )
          ) : mime.startsWith("audio/") ? (
            <audio src={contentUrl} controls className="w-full max-w-md" />
          ) : mime === "application/pdf" ? (
            <iframe
              src={contentUrl}
              title={entry.name}
              className="w-full h-[70vh] rounded-lg border border-[#E5E9F0] bg-white"
            />
          ) : textContent !== null ? (
            <pre className="w-full h-full max-h-[70vh] overflow-auto p-4 bg-white border border-[#E5E9F0] rounded-xl text-xs text-[#1F1F1F] font-mono whitespace-pre-wrap">
              {textContent}
            </pre>
          ) : (
            <div className="text-center">
              <p className="text-sm text-[#5F6368]">
                Preview tidak tersedia untuk jenis file ini.
              </p>
              <a
                href={downloadUrl}
                className="mt-3 inline-flex items-center min-h-[44px] px-5 rounded-full bg-[#0B57D0] text-white text-sm font-medium hover:bg-[#0842A0]"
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
