"use client";

import type { FileEntry } from "@/lib/file-service";
import type { Messages } from "@/lib/i18n";
import { formatBytes, formatDate } from "@/lib/format";

function FileTypeBadge({ entry }: { entry: FileEntry }) {
  const mime = entry.mimeType || "";
  const ext = entry.name.includes(".")
    ? entry.name.split(".").pop()?.toUpperCase().slice(0, 5) || "FILE"
    : "FILE";

  let badgeColor = "bg-[#E9EEF6] text-[#444746]";
  if (mime.startsWith("video/")) badgeColor = "bg-[#FCE8E6] text-[#B3261E]";
  else if (mime === "application/pdf") badgeColor = "bg-[#FCE8E6] text-[#B3261E]";
  else if (mime.includes("zip")) badgeColor = "bg-[#FEF7E0] text-[#B06000]";
  else if (mime.startsWith("audio/")) badgeColor = "bg-[#E8F0FE] text-[#0B57D0]";
  else if (mime.startsWith("text/") || mime.includes("json"))
    badgeColor = "bg-[#E6F4EA] text-[#137333]";

  return (
    <span
      className={`inline-flex items-center justify-center px-2 py-0.5 rounded text-[11px] font-semibold tracking-wide ${badgeColor}`}
    >
      {ext}
    </span>
  );
}

function EntryIcon({ entry }: { entry: FileEntry }) {
  if (entry.isDir) {
    return (
      <svg className="w-5 h-5 text-[#5F6368] shrink-0" viewBox="0 0 24 24" fill="currentColor">
        <path d="M10 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z" />
      </svg>
    );
  }
  const mime = entry.mimeType || "";
  if (mime.startsWith("image/")) {
    return (
      <svg className="w-4 h-4 text-[#B3261E] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <path d="m21 15-5-5L5 21" />
      </svg>
    );
  }
  if (mime.startsWith("video/")) {
    return (
      <svg className="w-4 h-4 text-[#B3261E] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="2" y="5" width="15" height="14" rx="2" />
        <path d="m17 10 5-3v10l-5-3z" />
      </svg>
    );
  }
  return (
    <svg className="w-4 h-4 text-[#0B57D0] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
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
  t,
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
  t: Messages;
}) {
  const parts = currentPath ? currentPath.split("/").filter(Boolean) : [];
  const selectedCount = selectedPaths.size;
  const folders = entries.filter((e) => e.isDir);
  const files = entries.filter((e) => !e.isDir);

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
      className="min-h-[70vh]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-lg">
          <button
            type="button"
            onClick={() => onNavigate("")}
            className={`min-h-[44px] px-3 rounded-full cursor-pointer transition-colors ${
              currentPath === "" && !isSearchMode
                ? "font-medium text-[#1F1F1F]"
                : "text-[#5F6368] hover:bg-[#F0F4F9]"
            }`}
          >
            {isSearchMode ? t.searchResults : t.myDrive}
          </button>
          {!isSearchMode &&
            parts.map((part, idx) => {
              const target = parts.slice(0, idx + 1).join("/");
              const isLast = idx === parts.length - 1;
              return (
                <span key={target} className="inline-flex items-center gap-1">
                  <svg className="w-4 h-4 text-[#747775]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="m9 18 6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <button
                    type="button"
                    onClick={() => onNavigate(target)}
                    className={`min-h-[44px] px-3 rounded-full cursor-pointer transition-colors ${
                      isLast
                        ? "font-medium text-[#1F1F1F]"
                        : "text-[#5F6368] hover:bg-[#F0F4F9]"
                    }`}
                  >
                    {part}
                  </button>
                </span>
              );
            })}
        </nav>

        {selectedCount > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5 bg-[#F0F4F9] px-3 py-1 rounded-full">
            <button
              type="button"
              onClick={onClearSelection}
              aria-label="Batalkan pilihan"
              className="min-w-[36px] min-h-[36px] px-2 rounded-full text-xs text-[#444746] hover:bg-[#E1E5EA] cursor-pointer"
            >
              ×
            </button>
            <span className="text-xs font-medium text-[#1F1F1F] pr-2 tabular-nums">
              {t.selectedCount(selectedCount)}
            </span>
            <button
              type="button"
              onClick={onExportZip}
              className="min-h-[36px] px-3 rounded-full bg-white text-xs font-medium text-[#1F1F1F] hover:bg-[#E1E5EA] cursor-pointer"
            >
              {t.downloadZip}
            </button>
            <button
              type="button"
              onClick={onMoveSelected}
              className="min-h-[36px] px-3 rounded-full bg-white text-xs font-medium text-[#1F1F1F] hover:bg-[#E1E5EA] cursor-pointer"
            >
              {t.move}
            </button>
            <button
              type="button"
              onClick={onDeleteSelected}
              className="min-h-[36px] px-3 rounded-full bg-white text-xs font-medium text-[#B3261E] hover:bg-[#FCE8E6] cursor-pointer"
            >
              {t.delete}
            </button>
          </div>
        ) : null}
      </div>

      {loading ? (
        <div className="py-12 text-sm text-[#5F6368]">{t.loadingFolder}</div>
      ) : entries.length === 0 ? (
        <div className="mt-6 p-12 rounded-2xl bg-[#F7F9FC] text-center">
          <p className="text-base font-medium text-[#1F1F1F]">
            {isSearchMode ? t.noSearchResults : t.emptyFolder}
          </p>
          {!isSearchMode ? (
            <>
              <p className="mt-1 text-sm text-[#5F6368]">
                {t.emptyFolderHint}
              </p>
              <button
                type="button"
                onClick={onTriggerUploadFiles}
                className="mt-5 min-h-[44px] px-6 rounded-full bg-[#0B57D0] text-white text-sm font-medium hover:bg-[#0842A0] transition-colors cursor-pointer"
              >
                {t.uploadFiles}
              </button>
            </>
          ) : null}
        </div>
      ) : viewMode === "grid" ? (
        <div className="space-y-6">
          {folders.length > 0 ? (
            <div>
              <h2 className="text-xs font-medium text-[#444746] mb-3 px-1">
                {t.folders}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
                {folders.map((folder) => {
                  const isSelected = selectedPaths.has(folder.path);
                  return (
                    <div
                      key={folder.path}
                      className={`group rounded-xl px-3.5 py-2.5 flex items-center gap-2.5 transition-colors ${
                        isSelected
                          ? "bg-[#C2E7FF] text-[#001D35]"
                          : "bg-[#F0F4F9] hover:bg-[#E1E5EA] text-[#1F1F1F]"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onToggleSelect(folder.path)}
                        aria-label={`Pilih ${folder.name}`}
                        className="w-4 h-4 accent-[#0B57D0] cursor-pointer shrink-0"
                      />
                      <button
                        type="button"
                        onClick={() => onOpenEntry(folder)}
                        className="flex-1 min-w-0 min-h-[36px] flex items-center gap-2.5 text-left cursor-pointer"
                      >
                        <EntryIcon entry={folder} />
                        <span className="text-sm font-medium truncate">
                          {folder.name}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRenameEntry(folder)}
                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 min-h-[32px] px-2 rounded-full text-xs text-[#444746] hover:bg-white/70 cursor-pointer"
                      >
                        Rename
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {files.length > 0 ? (
            <div>
              <h2 className="text-xs font-medium text-[#444746] mb-3 px-1">
                {t.files}
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3.5">
                {files.map((file) => {
                  const isSelected = selectedPaths.has(file.path);
                  const isImage = file.mimeType?.startsWith("image/");
                  return (
                    <div
                      key={file.path}
                      className={`group rounded-xl p-2.5 flex flex-col transition-colors ${
                        isSelected
                          ? "bg-[#C2E7FF]"
                          : "bg-[#F0F4F9] hover:bg-[#E6EBF2]"
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-2">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => onToggleSelect(file.path)}
                          aria-label={`Pilih ${file.name}`}
                          className="w-4 h-4 accent-[#0B57D0] cursor-pointer shrink-0"
                        />
                        <button
                          type="button"
                          onClick={() => onOpenEntry(file)}
                          className="flex-1 min-w-0 flex items-center gap-1.5 text-left cursor-pointer"
                        >
                          <EntryIcon entry={file} />
                          <span className="text-xs font-medium text-[#1F1F1F] truncate">
                            {file.name}
                          </span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenEntry(file)}
                        className="w-full aspect-[16/10] rounded-lg bg-white overflow-hidden flex items-center justify-center cursor-pointer"
                      >
                        {isImage ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={`/api/files/content?path=${encodeURIComponent(file.path)}`}
                            alt={file.name}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <FileTypeBadge entry={file} />
                        )}
                      </button>

                      <div className="mt-2 flex items-center justify-between text-[11px] text-[#5F6368] px-0.5">
                        <span className="tabular-nums">
                          {formatBytes(file.size)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onRenameEntry(file)}
                          className="opacity-0 group-hover:opacity-100 focus:opacity-100 text-[#0B57D0] font-medium cursor-pointer"
                        >
                          Rename
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E5E9F0] text-xs text-[#444746]">
              <tr>
                <th className="py-2.5 px-3 w-10">
                  <span className="sr-only">Pilih</span>
                </th>
                <th className="py-2.5 px-3 font-medium">{t.nameCol}</th>
                <th className="py-2.5 px-3 font-medium">{t.sizeCol}</th>
                <th className="py-2.5 px-3 font-medium">{t.modifiedCol}</th>
                <th className="py-2.5 px-3 font-medium text-right">{t.actionsCol}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E9F0]">
              {entries.map((entry) => {
                const isSelected = selectedPaths.has(entry.path);
                return (
                  <tr
                    key={entry.path}
                    className={`group transition-colors ${
                      isSelected ? "bg-[#C2E7FF]/50" : "hover:bg-[#F0F4F9]"
                    }`}
                  >
                    <td className="py-2 px-3">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onToggleSelect(entry.path)}
                        aria-label={`Pilih ${entry.name}`}
                        className="w-4 h-4 accent-[#0B57D0] cursor-pointer"
                      />
                    </td>
                    <td className="py-1.5 px-3">
                      <button
                        type="button"
                        onClick={() => onOpenEntry(entry)}
                        className="flex items-center gap-2.5 text-left font-medium text-[#1F1F1F] hover:text-[#0B57D0] min-h-[44px] cursor-pointer"
                      >
                        <EntryIcon entry={entry} />
                        <span>{entry.name}</span>
                      </button>
                    </td>
                    <td className="py-2 px-3 text-xs text-[#5F6368] tabular-nums">
                      {entry.isDir ? "-" : formatBytes(entry.size)}
                    </td>
                    <td className="py-2 px-3 text-xs text-[#5F6368] tabular-nums">
                      {formatDate(entry.updatedAt)}
                    </td>
                    <td className="py-2 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => onRenameEntry(entry)}
                        className="min-h-[36px] px-3 rounded-full text-xs font-medium text-[#444746] hover:bg-[#E1E5EA] hover:text-[#1F1F1F] cursor-pointer"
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
