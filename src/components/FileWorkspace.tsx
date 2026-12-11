"use client";

import type { FileEntry } from "@/lib/file-service";
import { formatBytes, formatDate } from "@/lib/format";

function EntryGlyph({ entry }: { entry: FileEntry }) {
  if (entry.isDir) {
    return (
      <svg className="w-5 h-5 text-[#475569] shrink-0" viewBox="0 0 24 24" fill="currentColor">
        <path d="M10 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z" />
      </svg>
    );
  }
  if (entry.mimeType?.startsWith("video/")) {
    return (
      <svg className="w-5 h-5 text-[#1A73E8] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="2" y="5" width="15" height="14" rx="2" />
        <path d="m17 10 5-3v10l-5-3z" />
      </svg>
    );
  }
  return (
    <svg className="w-5 h-5 text-[#64748B] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6" />
    </svg>
  );
}

export function FileWorkspace({
  currentPath,
  entries,
  loading,
  viewMode,
  selectedPaths,
  isSearchMode,
  onNavigate,
  onToggleSelect,
  onClearSelection,
  onOpenEntry,
  onRenameEntry,
  onMoveSelected,
  onDeleteSelected,
  onExportZip,
  onDropFiles,
  onTriggerUploadFiles,
}: {
  currentPath: string;
  entries: FileEntry[];
  loading: boolean;
  viewMode: "grid" | "list";
  selectedPaths: Set<string>;
  isSearchMode: boolean;
  onNavigate: (path: string) => void;
  onToggleSelect: (path: string) => void;
  onClearSelection: () => void;
  onOpenEntry: (entry: FileEntry) => void;
  onRenameEntry: (entry: FileEntry) => void;
  onMoveSelected: () => void;
  onDeleteSelected: () => void;
  onExportZip: () => void;
  onDropFiles: (files: FileList) => void;
  onTriggerUploadFiles: () => void;
}) {
  const parts = currentPath ? currentPath.split("/").filter(Boolean) : [];
  const selectedCount = selectedPaths.size;

  return (
    <section
      aria-label="Workspace file"
      onDragOver={(e) => {
        e.preventDefault();
      }}
      onDrop={(e) => {
        e.preventDefault();
        if (e.dataTransfer.files?.length) {
          onDropFiles(e.dataTransfer.files);
        }
      }}
      className="min-h-[60vh]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E2E8F0]">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-sm">
          <button
            type="button"
            onClick={() => onNavigate("")}
            className={`min-h-[36px] px-2 rounded-lg cursor-pointer ${
              currentPath === "" && !isSearchMode
                ? "font-semibold text-[#0F172A]"
                : "text-[#475569] hover:bg-[#F1F5F9]"
            }`}
          >
            Drive Saya
          </button>
          {parts.map((part, idx) => {
            const target = parts.slice(0, idx + 1).join("/");
            const isLast = idx === parts.length - 1;
            return (
              <span key={target} className="inline-flex items-center gap-1">
                <span className="text-[#94A3B8]">/</span>
                <button
                  type="button"
                  onClick={() => onNavigate(target)}
                  className={`min-h-[36px] px-2 rounded-lg cursor-pointer ${
                    isLast
                      ? "font-semibold text-[#0F172A]"
                      : "text-[#475569] hover:bg-[#F1F5F9]"
                  }`}
                >
                  {part}
                </button>
              </span>
            );
          })}
        </nav>

        {selectedCount > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[#0F172A] tabular-nums">
              {selectedCount} dipilih
            </span>
            <button
              type="button"
              onClick={onExportZip}
              className="min-h-[36px] px-3 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
            >
              Download ZIP
            </button>
            <button
              type="button"
              onClick={onMoveSelected}
              className="min-h-[36px] px-3 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
            >
              Pindah
            </button>
            <button
              type="button"
              onClick={onDeleteSelected}
              className="min-h-[36px] px-3 rounded-lg border border-[#F43F5E] bg-white text-xs font-medium text-[#F43F5E] hover:bg-[#FFF1F2] cursor-pointer"
            >
              Hapus
            </button>
            <button
              type="button"
              onClick={onClearSelection}
              className="min-h-[36px] px-2 text-xs text-[#475569] hover:text-[#0F172A] cursor-pointer"
            >
              Batal
            </button>
          </div>
        ) : null}
      </div>

      {loading ? (
        <p className="mt-6 text-sm text-[#475569]">Memuat isi folder...</p>
      ) : entries.length === 0 ? (
        <div className="mt-8 p-8 rounded-lg border border-dashed border-[#CBD5E1] bg-white text-center">
          <p className="text-sm font-medium text-[#0F172A]">
            {isSearchMode
              ? "Tidak ada file atau folder yang cocok"
              : "Folder ini masih kosong"}
          </p>
          {!isSearchMode ? (
            <>
              <p className="mt-1 text-xs text-[#475569]">
                Seret file ke area ini atau gunakan tombol upload untuk mulai menyimpan data.
              </p>
              <button
                type="button"
                onClick={onTriggerUploadFiles}
                className="mt-4 min-h-[44px] px-4 rounded-lg bg-[#1A73E8] text-white text-sm font-medium hover:bg-[#1557B0] cursor-pointer"
              >
                Upload File
              </button>
            </>
          ) : null}
        </div>
      ) : viewMode === "grid" ? (
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">
          {entries.map((entry) => {
            const isSelected = selectedPaths.has(entry.path);
            const isImage = entry.mimeType?.startsWith("image/");
            return (
              <div
                key={entry.path}
                className={`rounded-lg border bg-white p-2.5 flex flex-col justify-between transition-colors ${
                  isSelected
                    ? "border-[#1A73E8] bg-[#EFF6FF]"
                    : "border-[#E2E8F0] hover:border-[#CBD5E1]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenEntry(entry)}
                    className="flex-1 min-w-0 text-left flex items-center gap-2 min-h-[36px] cursor-pointer"
                  >
                    <EntryGlyph entry={entry} />
                    <span className="text-sm font-medium text-[#0F172A] truncate">
                      {entry.name}
                    </span>
                  </button>
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => onToggleSelect(entry.path)}
                    aria-label={`Pilih ${entry.name}`}
                    className="w-4 h-4 mt-2 accent-[#1A73E8] cursor-pointer"
                  />
                </div>

                {isImage ? (
                  <button
                    type="button"
                    onClick={() => onOpenEntry(entry)}
                    className="mt-2 h-28 w-full rounded bg-[#F8FAFC] overflow-hidden flex items-center justify-center cursor-pointer"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/files/content?path=${encodeURIComponent(entry.path)}`}
                      alt={entry.name}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ) : null}

                <div className="mt-2 flex items-center justify-between text-[11px] text-[#64748B]">
                  <span className="tabular-nums">
                    {entry.isDir ? "Folder" : formatBytes(entry.size)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRenameEntry(entry)}
                    className="text-[#475569] hover:text-[#1A73E8] cursor-pointer"
                  >
                    Rename
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="mt-4 bg-white border border-[#E2E8F0] rounded-lg overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#475569]">
              <tr>
                <th className="py-2.5 px-3 w-10">
                  <span className="sr-only">Pilih</span>
                </th>
                <th className="py-2.5 px-3 font-medium">Nama</th>
                <th className="py-2.5 px-3 font-medium">Ukuran</th>
                <th className="py-2.5 px-3 font-medium">Diubah</th>
                <th className="py-2.5 px-3 font-medium text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {entries.map((entry) => {
                const isSelected = selectedPaths.has(entry.path);
                return (
                  <tr
                    key={entry.path}
                    className={isSelected ? "bg-[#EFF6FF]" : "hover:bg-[#F8FAFC]"}
                  >
                    <td className="py-2 px-3">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onToggleSelect(entry.path)}
                        aria-label={`Pilih ${entry.name}`}
                        className="w-4 h-4 accent-[#1A73E8] cursor-pointer"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <button
                        type="button"
                        onClick={() => onOpenEntry(entry)}
                        className="flex items-center gap-2 text-left font-medium text-[#0F172A] hover:text-[#1A73E8] min-h-[36px] cursor-pointer"
                      >
                        <EntryGlyph entry={entry} />
                        <span>{entry.name}</span>
                      </button>
                    </td>
                    <td className="py-2 px-3 text-xs text-[#475569] tabular-nums">
                      {entry.isDir ? "-" : formatBytes(entry.size)}
                    </td>
                    <td className="py-2 px-3 text-xs text-[#475569] tabular-nums">
                      {formatDate(entry.updatedAt)}
                    </td>
                    <td className="py-2 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => onRenameEntry(entry)}
                        className="min-h-[36px] px-2.5 rounded-lg border border-[#E2E8F0] text-xs text-[#475569] hover:text-[#0F172A] cursor-pointer"
                      >
                        Rename
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
