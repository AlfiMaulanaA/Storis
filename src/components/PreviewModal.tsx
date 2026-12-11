"use client";

import { useEffect, useState } from "react";
import type { FileEntry } from "@/lib/file-service";
import type { Messages } from "@/lib/i18n";
import { formatBytes } from "@/lib/format";
import { RichTextPreview } from "@/components/RichPreview";

export function PreviewModal({
  entry,
  galleryEntries,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  onSelectEntry,
  onOpenVersions,
  onClose,
  onSaved,
  t,
}: {
  entry: FileEntry | null;
  galleryEntries?: FileEntry[];
  hasPrev?: boolean;
  hasNext?: boolean;
  onPrev?: () => void;
  onNext?: () => void;
  onSelectEntry?: (entry: FileEntry) => void;
  onOpenVersions?: (entry: FileEntry) => void;
  onClose: () => void;
  onSaved?: () => Promise<void> | void;
  t: Messages;
}) {
  const [videoError, setVideoError] = useState(false);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [textLoadError, setTextLoadError] = useState("");
  const [isTruncated, setIsTruncated] = useState(false);
  const [editing, setEditing] = useState(false);
  const [rawMode, setRawMode] = useState(false);
  const [imgZoomed, setImgZoomed] = useState(false);
  const [imgDims, setImgDims] = useState<{ w: number; h: number } | null>(null);
  const [draftText, setDraftText] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");

  useEffect(() => {
    setVideoError(false);
    setTextContent(null);
    setTextLoadError("");
    setIsTruncated(false);
    setEditing(false);
    setRawMode(false);
    setImgZoomed(false);
    setImgDims(null);
    setSaveMsg("");
    if (!entry) return;

    const mime = entry.mimeType || "";
    if (mime.startsWith("text/") || mime.includes("json")) {
      fetch(`/api/files/content?path=${encodeURIComponent(entry.path)}`)
        .then((r) => (r.ok ? r.text() : Promise.reject()))
        .then((txt) => {
          const truncated = txt.length > 200000;
          const sliced = truncated ? txt.slice(0, 200000) : txt;
          setIsTruncated(truncated);
          setTextContent(sliced);
          setDraftText(sliced);
        })
        .catch(() => setTextLoadError("Failed to load text file."));
    }
  }, [entry]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!entry) return;
      if (e.key === "Escape") onClose();
      if (!editing) {
        if (e.key === "ArrowLeft" && hasPrev && onPrev) onPrev();
        if (e.key === "ArrowRight" && hasNext && onNext) onNext();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [entry, editing, hasPrev, hasNext, onPrev, onNext, onClose]);

  if (!entry) return null;

  const contentUrl = `/api/files/content?path=${encodeURIComponent(entry.path)}`;
  const downloadUrl = `${contentUrl}&download=1`;
  const mime = entry.mimeType || "";
  const isTextEditable = mime.startsWith("text/") || mime.includes("json");

  async function handleSaveText() {
    if (!entry) return;
    setSaving(true);
    setSaveMsg("");
    try {
      const res = await fetch("/api/files/content", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: entry.path, content: draftText }),
      });
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        setSaveMsg(d.error || "Failed to save");
        return;
      }
      setTextContent(draftText);
      setEditing(false);
      setSaveMsg(t.textSaved);
      await onSaved?.();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${entry.name}`}
    >
      <div className="w-full max-w-4xl max-h-[90vh] bg-white dark:bg-[#111827] border border-transparent dark:border-[#1E293B] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E5E9F0] dark:border-[#1E293B] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[#1F1F1F] dark:text-[#F1F5F9] truncate">
              {entry.name}
            </h2>
            <p className="text-xs text-[#5F6368] dark:text-[#94A3B8] tabular-nums">
              {formatBytes(entry.size)}
              {imgDims ? ` · ${imgDims.w}×${imgDims.h}` : ""}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
            {mime.startsWith("image/") ? (
              <button
                type="button"
                onClick={() => setImgZoomed((z) => !z)}
                className="min-h-[36px] px-3 rounded-full border border-[#E5E9F0] dark:border-[#334155] text-xs font-medium text-[#444746] dark:text-[#CBD5E1] hover:bg-[#F0F4F9] dark:hover:bg-[#1E293B] cursor-pointer"
              >
                {imgZoomed ? "Fit" : "100%"}
              </button>
            ) : null}
            {isTextEditable && textContent !== null && !editing ? (
              <button
                type="button"
                onClick={() => setRawMode((r) => !r)}
                className="min-h-[36px] px-3 rounded-full border border-[#E5E9F0] dark:border-[#334155] text-xs font-medium text-[#444746] dark:text-[#CBD5E1] hover:bg-[#F0F4F9] dark:hover:bg-[#1E293B] cursor-pointer"
              >
                {rawMode ? "Rich" : "Raw"}
              </button>
            ) : null}
            {onOpenVersions ? (
              <button
                type="button"
                onClick={() => onOpenVersions(entry)}
                className="min-h-[36px] px-3 rounded-full border border-[#E5E9F0] dark:border-[#334155] text-xs font-medium text-[#444746] dark:text-[#CBD5E1] hover:bg-[#F0F4F9] dark:hover:bg-[#1E293B] cursor-pointer"
              >
                Versions
              </button>
            ) : null}
            {hasPrev ? (
              <button
                type="button"
                onClick={onPrev}
                aria-label={t.prevItem}
                title={t.prevItem}
                className="min-w-[36px] min-h-[36px] px-2.5 rounded-full border border-[#E5E9F0] dark:border-[#334155] text-sm text-[#444746] dark:text-[#CBD5E1] hover:bg-[#F0F4F9] dark:hover:bg-[#1E293B] cursor-pointer"
              >
                ←
              </button>
            ) : null}
            {hasNext ? (
              <button
                type="button"
                onClick={onNext}
                aria-label={t.nextItem}
                title={t.nextItem}
                className="min-w-[36px] min-h-[36px] px-2.5 rounded-full border border-[#E5E9F0] dark:border-[#334155] text-sm text-[#444746] dark:text-[#CBD5E1] hover:bg-[#F0F4F9] dark:hover:bg-[#1E293B] cursor-pointer"
              >
                →
              </button>
            ) : null}
            {saveMsg ? (
              <span className="text-xs text-[#137333] dark:text-[#4ADE80] font-medium">{saveMsg}</span>
            ) : null}
            {isTextEditable &&
            textContent !== null &&
            !textLoadError &&
            !isTruncated ? (
              editing ? (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveText()}
                  className="min-h-[40px] px-4 rounded-full bg-[#137333] text-white text-sm font-medium hover:opacity-90 disabled:opacity-50 cursor-pointer"
                >
                  {saving ? t.savingBtn : t.saveChangesBtn}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setDraftText(textContent);
                    setEditing(true);
                    setSaveMsg("");
                  }}
                  className="min-h-[40px] px-4 rounded-full bg-[#E8F0FE] dark:bg-[#1E3A8A] text-[#0B57D0] dark:text-[#EFF6FF] text-sm font-medium hover:bg-[#D2E3FC] dark:hover:bg-[#1D4ED8] cursor-pointer"
                >
                  {t.editBtn}
                </button>
              )
            ) : null}
            <a
              href={downloadUrl}
              className="min-h-[40px] px-4 rounded-full bg-[#0B57D0] dark:bg-[#2563EB] text-white text-sm font-medium inline-flex items-center hover:bg-[#0842A0] dark:hover:bg-[#1D4ED8]"
            >
              {t.download}
            </a>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 rounded-full text-sm font-medium text-[#444746] dark:text-[#CBD5E1] hover:bg-[#F0F4F9] dark:hover:bg-[#1E293B] cursor-pointer"
            >
              {t.close}
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-[#F7F9FC] dark:bg-[#0B1120] p-4 flex flex-col items-center justify-center min-h-[300px]">
          {mime.startsWith("image/") ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={contentUrl}
              alt={entry.name}
              loading="lazy"
              onLoad={(e) => {
                const img = e.currentTarget;
                if (img.naturalWidth && img.naturalHeight) {
                  setImgDims({ w: img.naturalWidth, h: img.naturalHeight });
                }
              }}
              onClick={() => setImgZoomed((z) => !z)}
              className={
                imgZoomed
                  ? "max-w-none cursor-zoom-out rounded-lg"
                  : "max-w-full max-h-[65vh] object-contain rounded-lg cursor-zoom-in"
              }
            />
          ) : mime.startsWith("video/") ? (
            videoError ? (
              <div className="text-center max-w-sm">
                <p className="text-sm text-[#1F1F1F] dark:text-[#F1F5F9] font-medium">
                  {t.unsupportedCodec}
                </p>
                <p className="mt-1 text-xs text-[#5F6368] dark:text-[#94A3B8]">
                  {t.unsupportedCodecHint}
                </p>
                <a
                  href={downloadUrl}
                  className="mt-4 inline-flex items-center min-h-[44px] px-5 rounded-full bg-[#0B57D0] text-white text-sm font-medium hover:bg-[#0842A0]"
                >
                  {t.downloadVideo}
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
          ) : textLoadError ? (
            <p className="text-sm text-[#B3261E] dark:text-[#F87171]">{textLoadError}</p>
          ) : textContent !== null ? (
            editing ? (
              <textarea
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                className="w-full h-[70vh] p-4 bg-white dark:bg-[#111827] border border-[#0B57D0] dark:border-[#3B82F6] rounded-xl text-xs text-[#1F1F1F] dark:text-[#F1F5F9] font-mono focus:outline-none resize-none"
              />
            ) : rawMode ? (
              <pre className="w-full h-full max-h-[70vh] overflow-auto p-4 bg-white dark:bg-[#111827] border border-[#E5E9F0] dark:border-[#1E293B] rounded-xl text-xs text-[#1F1F1F] dark:text-[#F1F5F9] font-mono whitespace-pre-wrap">
                {textContent}
              </pre>
            ) : (
              <RichTextPreview fileName={entry.name} text={textContent} />
            )
          ) : (
            <div className="text-center">
              <p className="text-sm text-[#5F6368] dark:text-[#94A3B8]">{t.previewUnavailable}</p>
              <a
                href={downloadUrl}
                className="mt-3 inline-flex items-center min-h-[44px] px-5 rounded-full bg-[#0B57D0] text-white text-sm font-medium hover:bg-[#0842A0]"
              >
                {t.downloadFile}
              </a>
            </div>
          )}
        </div>
        {mime.startsWith("image/") &&
        galleryEntries &&
        galleryEntries.length > 1 &&
        onSelectEntry ? (
          <div className="px-4 py-2.5 border-t border-[#E5E9F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] flex items-center gap-2 overflow-x-auto">
            {galleryEntries.map((g) => (
              <button
                key={g.path}
                type="button"
                onClick={() => onSelectEntry(g)}
                className={`w-12 h-12 rounded-lg overflow-hidden shrink-0 border-2 cursor-pointer ${
                  g.path === entry.path
                    ? "border-[#0B57D0] dark:border-[#60A5FA]"
                    : "border-transparent opacity-60 hover:opacity-100"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/files/content?path=${encodeURIComponent(g.path)}`}
                  alt={g.name}
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
