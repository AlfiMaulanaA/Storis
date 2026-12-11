"use client";

import { useEffect, useRef, useState } from "react";
import type {
  DateRangeFilter,
  FileEntry,
  FileTypeFilter,
  SortOption,
} from "@/lib/file-service";
import type { Messages } from "@/lib/i18n";
import { formatBytes, formatDate } from "@/lib/format";

function FileTypeBadge({ entry }: { entry: FileEntry }) {
  const mime = entry.mimeType || "";
  const ext = entry.name.includes(".")
    ? entry.name.split(".").pop()?.toUpperCase().slice(0, 5) || "FILE"
    : "FILE";

  let badgeColor = "bg-[#E9EEF6] dark:bg-[#1E293B] text-[#444746] dark:text-[#CBD5E1]";
  if (mime.startsWith("video/")) badgeColor = "bg-[#FCE8E6] dark:bg-[#7F1D1D]/40 text-[#B3261E] dark:text-[#FCA5A5]";
  else if (mime === "application/pdf") badgeColor = "bg-[#FCE8E6] dark:bg-[#7F1D1D]/40 text-[#B3261E] dark:text-[#FCA5A5]";
  else if (mime.includes("zip")) badgeColor = "bg-[#FEF7E0] dark:bg-[#78350F]/40 text-[#B06000] dark:text-[#FCD34D]";
  else if (mime.startsWith("audio/")) badgeColor = "bg-[#E8F0FE] dark:bg-[#1E3A8A]/50 text-[#0B57D0] dark:text-[#93C5FD]";
  else if (mime.startsWith("text/") || mime.includes("json"))
    badgeColor = "bg-[#E6F4EA] dark:bg-[#14532D]/40 text-[#137333] dark:text-[#86EFAC]";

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
      <svg className="w-5 h-5 text-[#5F6368] dark:text-[#94A3B8] shrink-0" viewBox="0 0 24 24" fill="currentColor">
        <path d="M10 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z" />
      </svg>
    );
  }
  const mime = entry.mimeType || "";
  if (mime.startsWith("image/")) {
    return (
      <svg className="w-4 h-4 text-[#B3261E] dark:text-[#F87171] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <path d="m21 15-5-5L5 21" />
      </svg>
    );
  }
  if (mime.startsWith("video/")) {
    return (
      <svg className="w-4 h-4 text-[#B3261E] dark:text-[#F87171] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="2" y="5" width="15" height="14" rx="2" />
        <path d="m17 10 5-3v10l-5-3z" />
      </svg>
    );
  }
  return (
    <svg className="w-4 h-4 text-[#0B57D0] dark:text-[#60A5FA] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6" />
    </svg>
  );
}

function ItemMenu({
  entry,
  isStarred,
  isOpen,
  onToggle,
  onClose,
  onOpen,
  onDownload,
  onToggleStar,
  onShowDetails,
  onShare,
  onManageTags,
  onViewVersions,
  onDuplicate,
  onRename,
  onMove,
  onDelete,
  t,
}: {
  entry: FileEntry;
  isStarred: boolean;
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  onOpen: () => void;
  onDownload: () => void;
  onToggleStar: () => void;
  onShowDetails: () => void;
  onShare: () => void;
  onManageTags: () => void;
  onViewVersions: () => void;
  onDuplicate: () => void;
  onRename: () => void;
  onMove: () => void;
  onDelete: () => void;
  t: Messages;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    function onDocClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [isOpen, onClose]);

  return (
    <div className="relative shrink-0" ref={ref}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
        aria-label={`${t.moreActions} ${entry.name}`}
        aria-expanded={isOpen}
        className="w-9 h-9 rounded-full flex items-center justify-center text-[#444746] dark:text-[#94A3B8] hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
      >
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
          <circle cx="12" cy="5" r="2" />
          <circle cx="12" cy="12" r="2" />
          <circle cx="12" cy="19" r="2" />
        </svg>
      </button>

      {isOpen ? (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute right-0 mt-1 w-48 bg-white dark:bg-[#1E293B] border border-[#E5E9F0] dark:border-[#334155] rounded-xl shadow-xl py-1.5 z-40"
        >
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpen();
            }}
            className="w-full min-h-[40px] px-4 text-left text-sm text-[#1F1F1F] dark:text-[#F1F5F9] hover:bg-[#F0F4F9] dark:hover:bg-[#334155] cursor-pointer"
          >
            {t.openItem}
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onDownload();
            }}
            className="w-full min-h-[40px] px-4 text-left text-sm text-[#1F1F1F] dark:text-[#F1F5F9] hover:bg-[#F0F4F9] dark:hover:bg-[#334155] cursor-pointer"
          >
            {entry.isDir ? t.downloadZip : t.download}
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onToggleStar();
            }}
            className="w-full min-h-[40px] px-4 text-left text-sm text-[#1F1F1F] dark:text-[#F1F5F9] hover:bg-[#F0F4F9] dark:hover:bg-[#334155] cursor-pointer"
          >
            {isStarred ? t.removeFromStarred : t.addToStarred}
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onShowDetails();
            }}
            className="w-full min-h-[40px] px-4 text-left text-sm text-[#1F1F1F] dark:text-[#F1F5F9] hover:bg-[#F0F4F9] dark:hover:bg-[#334155] cursor-pointer"
          >
            {t.details}
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onShare();
            }}
            className="w-full min-h-[40px] px-4 text-left text-sm text-[#1F1F1F] dark:text-[#F1F5F9] hover:bg-[#F0F4F9] dark:hover:bg-[#334155] cursor-pointer"
          >
            {t.shareLink}
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onManageTags();
            }}
            className="w-full min-h-[40px] px-4 text-left text-sm text-[#1F1F1F] dark:text-[#F1F5F9] hover:bg-[#F0F4F9] dark:hover:bg-[#334155] cursor-pointer"
          >
            Tags
          </button>
          {!entry.isDir ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onViewVersions();
              }}
              className="w-full min-h-[40px] px-4 text-left text-sm text-[#1F1F1F] dark:text-[#F1F5F9] hover:bg-[#F0F4F9] dark:hover:bg-[#334155] cursor-pointer"
            >
              Version history
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => {
              onClose();
              onDuplicate();
            }}
            className="w-full min-h-[40px] px-4 text-left text-sm text-[#1F1F1F] dark:text-[#F1F5F9] hover:bg-[#F0F4F9] dark:hover:bg-[#334155] cursor-pointer"
          >
            {t.duplicate}
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onRename();
            }}
            className="w-full min-h-[40px] px-4 text-left text-sm text-[#1F1F1F] dark:text-[#F1F5F9] hover:bg-[#F0F4F9] dark:hover:bg-[#334155] cursor-pointer"
          >
            {t.rename}
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onMove();
            }}
            className="w-full min-h-[40px] px-4 text-left text-sm text-[#1F1F1F] dark:text-[#F1F5F9] hover:bg-[#F0F4F9] dark:hover:bg-[#334155] cursor-pointer"
          >
            {t.move}
          </button>
          <div className="my-1 border-t border-[#E5E9F0] dark:border-[#334155]" />
          <button
            type="button"
            onClick={() => {
              onClose();
              onDelete();
            }}
            className="w-full min-h-[40px] px-4 text-left text-sm text-[#B3261E] dark:text-[#F87171] hover:bg-[#FCE8E6] dark:hover:bg-[#7F1D1D]/40 cursor-pointer"
          >
            {t.delete}
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function FileWorkspace({
  titleOverride,
  currentPath,
  entries,
  starredPaths,
  tagsByPath,
  loading,
  viewMode,
  selectedPaths,
  isSearchMode,
  typeFilter,
  dateFilter,
  dateFrom,
  dateTo,
  sortOption,
  onTypeFilterChange,
  onDateFilterChange,
  onDateFromChange,
  onDateToChange,
  onSortChange,
  onResetFilters,
  onSaveSmartFilter,
  onNavigate,
  onToggleSelect,
  onToggleSelectAll,
  onClearSelection,
  onOpenEntry,
  onDownloadEntry,
  onToggleStar,
  onShowDetails,
  onShareEntry,
  onManageTags,
  onViewVersions,
  onDuplicateEntry,
  onRenameEntry,
  onMoveEntry,
  onDeleteEntry,
  onDropMoveToFolder,
  onRefresh,
  onMoveSelected,
  onDeleteSelected,
  onExportZip,
  onDropFiles,
  onTriggerUploadFiles,
  t,
}: {
  titleOverride?: string;
  currentPath: string;
  entries: FileEntry[];
  starredPaths: Set<string>;
  tagsByPath: Record<string, string[]>;
  loading: boolean;
  viewMode: "grid" | "list";
  selectedPaths: Set<string>;
  isSearchMode: boolean;
  typeFilter: FileTypeFilter;
  dateFilter: DateRangeFilter;
  dateFrom: string;
  dateTo: string;
  sortOption: SortOption;
  onTypeFilterChange: (v: FileTypeFilter) => void;
  onDateFilterChange: (v: DateRangeFilter) => void;
  onDateFromChange: (v: string) => void;
  onDateToChange: (v: string) => void;
  onSortChange: (v: SortOption) => void;
  onResetFilters: () => void;
  onSaveSmartFilter: () => void;
  onNavigate: (path: string) => void;
  onToggleSelect: (path: string) => void;
  onToggleSelectAll: () => void;
  onClearSelection: () => void;
  onOpenEntry: (entry: FileEntry) => void;
  onDownloadEntry: (entry: FileEntry) => void;
  onToggleStar: (entry: FileEntry) => void;
  onShowDetails: (entry: FileEntry) => void;
  onShareEntry: (entry: FileEntry) => void;
  onManageTags: (entry: FileEntry) => void;
  onViewVersions: (entry: FileEntry) => void;
  onDuplicateEntry: (entry: FileEntry) => void;
  onRenameEntry: (entry: FileEntry) => void;
  onMoveEntry: (entry: FileEntry) => void;
  onDeleteEntry: (entry: FileEntry) => void;
  onDropMoveToFolder: (sourcePath: string, targetFolderPath: string) => void;
  onRefresh: () => void;
  onMoveSelected: () => void;
  onDeleteSelected: () => void;
  onExportZip: () => void;
  onDropFiles: (files: FileList) => void;
  onTriggerUploadFiles: () => void;
  t: Messages;
}) {
  const [openMenuPath, setOpenMenuPath] = useState<string | null>(null);
  const [dragTargetFolder, setDragTargetFolder] = useState<string | null>(null);
  const parts = currentPath ? currentPath.split("/").filter(Boolean) : [];
  const selectedCount = selectedPaths.size;
  const folders = entries.filter((e) => e.isDir);
  const files = entries.filter((e) => !e.isDir);
  const hasActiveFilters =
    typeFilter !== "all" || dateFilter !== "all" || sortOption !== "name_asc";

  return (
    <section
      aria-label="Workspace"
      onDragOver={(e) => {
        e.preventDefault();
      }}
      onDrop={(e) => {
        e.preventDefault();
        if (e.dataTransfer.types.includes("application/x-storis-path")) return;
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
                ? "font-medium text-[#1F1F1F] dark:text-[#F1F5F9]"
                : "text-[#5F6368] dark:text-[#94A3B8] hover:bg-[#F0F4F9] dark:hover:bg-[#1E293B]"
            }`}
          >
            {titleOverride || (isSearchMode ? t.searchResults : t.myDrive)}
          </button>
          {!isSearchMode && !titleOverride &&
            parts.map((part, idx) => {
              const target = parts.slice(0, idx + 1).join("/");
              const isLast = idx === parts.length - 1;
              return (
                <span key={target} className="inline-flex items-center gap-1">
                  <svg className="w-4 h-4 text-[#747775] dark:text-[#64748B]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="m9 18 6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <button
                    type="button"
                    onClick={() => onNavigate(target)}
                    className={`min-h-[44px] px-3 rounded-full cursor-pointer transition-colors ${
                      isLast
                        ? "font-medium text-[#1F1F1F] dark:text-[#F1F5F9]"
                        : "text-[#5F6368] dark:text-[#94A3B8] hover:bg-[#F0F4F9] dark:hover:bg-[#1E293B]"
                    }`}
                  >
                    {part}
                  </button>
                </span>
              );
            })}
        </nav>

        {selectedCount > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5 bg-[#F0F4F9] dark:bg-[#1E293B] px-3 py-1 rounded-full">
            <button
              type="button"
              onClick={onClearSelection}
              aria-label={t.cancel}
              className="min-w-[36px] min-h-[36px] px-2 rounded-full text-xs text-[#444746] dark:text-[#CBD5E1] hover:bg-[#E1E5EA] dark:hover:bg-[#334155] cursor-pointer"
            >
              ×
            </button>
            <span className="text-xs font-medium text-[#1F1F1F] dark:text-[#F1F5F9] pr-2 tabular-nums">
              {t.selectedCount(selectedCount)}
            </span>
            <button
              type="button"
              onClick={onExportZip}
              className="min-h-[36px] px-3 rounded-full bg-white dark:bg-[#0F172A] text-xs font-medium text-[#1F1F1F] dark:text-[#F1F5F9] hover:bg-[#E1E5EA] dark:hover:bg-[#334155] cursor-pointer"
            >
              {t.downloadZip}
            </button>
            <button
              type="button"
              onClick={onMoveSelected}
              className="min-h-[36px] px-3 rounded-full bg-white dark:bg-[#0F172A] text-xs font-medium text-[#1F1F1F] dark:text-[#F1F5F9] hover:bg-[#E1E5EA] dark:hover:bg-[#334155] cursor-pointer"
            >
              {t.move}
            </button>
            <button
              type="button"
              onClick={onDeleteSelected}
              className="min-h-[36px] px-3 rounded-full bg-white dark:bg-[#0F172A] text-xs font-medium text-[#B3261E] dark:text-[#F87171] hover:bg-[#FCE8E6] dark:hover:bg-[#7F1D1D]/40 cursor-pointer"
            >
              {t.delete}
            </button>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2 pb-4">
        <div className="relative inline-flex items-center">
          <select
            aria-label={t.filterType}
            value={typeFilter}
            onChange={(e) => onTypeFilterChange(e.target.value as FileTypeFilter)}
            className="h-9 pl-3 pr-8 rounded-lg border border-[#C4C7C5] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs font-medium text-[#1F1F1F] dark:text-[#F1F5F9] appearance-none cursor-pointer focus:outline-none focus:border-[#0B57D0] dark:focus:border-[#60A5FA]"
          >
            <option value="all">{t.typeAll}</option>
            <option value="folder">{t.typeFolder}</option>
            <option value="image">{t.images}</option>
            <option value="video">{t.videos}</option>
            <option value="audio">{t.audio}</option>
            <option value="document">{t.documents}</option>
            <option value="archive">{t.archives}</option>
          </select>
          <svg className="w-3.5 h-3.5 text-[#5F6368] dark:text-[#94A3B8] pointer-events-none absolute right-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>

        <div className="relative inline-flex items-center">
          <select
            aria-label={t.filterDate}
            value={dateFilter}
            onChange={(e) => onDateFilterChange(e.target.value as DateRangeFilter)}
            className="h-9 pl-3 pr-8 rounded-lg border border-[#C4C7C5] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs font-medium text-[#1F1F1F] dark:text-[#F1F5F9] appearance-none cursor-pointer focus:outline-none focus:border-[#0B57D0] dark:focus:border-[#60A5FA]"
          >
            <option value="all">{t.dateAll}</option>
            <option value="today">{t.dateToday}</option>
            <option value="7d">{t.date7d}</option>
            <option value="30d">{t.date30d}</option>
            <option value="year">{t.dateYear}</option>
            <option value="custom">{t.dateCustom}</option>
          </select>
          <svg className="w-3.5 h-3.5 text-[#5F6368] dark:text-[#94A3B8] pointer-events-none absolute right-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>

        {dateFilter === "custom" ? (
          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => onDateFromChange(e.target.value)}
              aria-label="From date"
              className="h-9 px-2.5 rounded-lg border border-[#C4C7C5] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs text-[#1F1F1F] dark:text-[#F1F5F9]"
            />
            <span className="text-xs text-[#5F6368] dark:text-[#94A3B8]">–</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => onDateToChange(e.target.value)}
              aria-label="To date"
              className="h-9 px-2.5 rounded-lg border border-[#C4C7C5] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs text-[#1F1F1F] dark:text-[#F1F5F9]"
            />
          </div>
        ) : null}

        <div className="relative inline-flex items-center">
          <select
            aria-label={t.sortBy}
            value={sortOption}
            onChange={(e) => onSortChange(e.target.value as SortOption)}
            className="h-9 pl-3 pr-8 rounded-lg border border-[#C4C7C5] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs font-medium text-[#1F1F1F] dark:text-[#F1F5F9] appearance-none cursor-pointer focus:outline-none focus:border-[#0B57D0] dark:focus:border-[#60A5FA]"
          >
            <option value="name_asc">{t.sortNameAsc}</option>
            <option value="name_desc">{t.sortNameDesc}</option>
            <option value="newest">{t.sortNewest}</option>
            <option value="oldest">{t.sortOldest}</option>
            <option value="largest">{t.sortLargest}</option>
            <option value="smallest">{t.sortSmallest}</option>
          </select>
          <svg className="w-3.5 h-3.5 text-[#5F6368] dark:text-[#94A3B8] pointer-events-none absolute right-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>

        {hasActiveFilters || isSearchMode ? (
          <>
            <button
              type="button"
              onClick={onSaveSmartFilter}
              className="h-9 px-3 rounded-lg border border-[#C4C7C5] dark:border-[#334155] text-xs font-medium text-[#1F1F1F] dark:text-[#F1F5F9] hover:bg-[#F0F4F9] dark:hover:bg-[#1E293B] cursor-pointer"
            >
              Save Smart Filter
            </button>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={onResetFilters}
                className="h-9 px-3 rounded-lg text-xs font-medium text-[#0B57D0] dark:text-[#60A5FA] hover:bg-[#E8F0FE] dark:hover:bg-[#1E3A8A]/40 cursor-pointer"
              >
                {t.resetFilters}
              </button>
            ) : null}
          </>
        ) : null}

        <button
          type="button"
          onClick={onRefresh}
          aria-label={t.refreshBtn}
          title={t.refreshBtn}
          className="ml-auto h-9 px-3 rounded-lg border border-[#C4C7C5] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs font-medium text-[#444746] dark:text-[#CBD5E1] hover:bg-[#F0F4F9] dark:hover:bg-[#334155] flex items-center gap-1.5 cursor-pointer"
        >
          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 12a9 9 0 1 1-2.64-6.36" strokeLinecap="round" />
            <polyline points="21 3 21 9 15 9" />
          </svg>
          <span>{t.refreshBtn}</span>
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-sm text-[#5F6368] dark:text-[#94A3B8]">{t.loadingFolder}</div>
      ) : entries.length === 0 ? (
        <div className="mt-6 p-12 rounded-2xl bg-[#F7F9FC] dark:bg-[#1E293B] text-center">
          <p className="text-base font-medium text-[#1F1F1F] dark:text-[#F1F5F9]">
            {isSearchMode ? t.noSearchResults : t.emptyFolder}
          </p>
          {!isSearchMode ? (
            <>
              <p className="mt-1 text-sm text-[#5F6368] dark:text-[#94A3B8]">
                {t.emptyFolderHint}
              </p>
              <button
                type="button"
                onClick={onTriggerUploadFiles}
                className="mt-5 min-h-[44px] px-6 rounded-full bg-[#0B57D0] dark:bg-[#2563EB] text-white text-sm font-medium hover:bg-[#0842A0] dark:hover:bg-[#1D4ED8] transition-colors cursor-pointer"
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
              <h2 className="text-xs font-medium text-[#444746] dark:text-[#94A3B8] mb-3 px-1">
                {t.folders}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
                {folders.map((folder) => {
                  const isSelected = selectedPaths.has(folder.path);
                  const isDropHover = dragTargetFolder === folder.path;
                  return (
                    <div
                      key={folder.path}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData("application/x-storis-path", folder.path);
                      }}
                      onDragOver={(e) => {
                        if (e.dataTransfer.types.includes("application/x-storis-path")) {
                          e.preventDefault();
                          setDragTargetFolder(folder.path);
                        }
                      }}
                      onDragLeave={() => {
                        if (dragTargetFolder === folder.path) setDragTargetFolder(null);
                      }}
                      onDrop={(e) => {
                        const srcPath = e.dataTransfer.getData("application/x-storis-path");
                        setDragTargetFolder(null);
                        if (srcPath && srcPath !== folder.path) {
                          e.preventDefault();
                          e.stopPropagation();
                          onDropMoveToFolder(srcPath, folder.path);
                        }
                      }}
                      className={`rounded-xl px-3 py-2 flex items-center gap-2 transition-colors ${
                        isDropHover
                          ? "bg-[#C2E7FF] dark:bg-[#1E3A8A] ring-2 ring-[#0B57D0] dark:ring-[#60A5FA]"
                          : isSelected
                            ? "bg-[#C2E7FF] dark:bg-[#1E3A8A] text-[#001D35] dark:text-[#EFF6FF]"
                            : "bg-[#F0F4F9] dark:bg-[#1E293B] hover:bg-[#E1E5EA] dark:hover:bg-[#334155] text-[#1F1F1F] dark:text-[#F1F5F9]"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onToggleSelect(folder.path)}
                        aria-label={folder.name}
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
                      {starredPaths.has(folder.path) ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleStar(folder);
                          }}
                          aria-label={t.removeFromStarred}
                          title={t.removeFromStarred}
                          className="w-7 h-7 rounded-full flex items-center justify-center text-[#F59E0B] hover:bg-black/5 shrink-0 cursor-pointer"
                        >
                          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                          </svg>
                        </button>
                      ) : null}
                      <ItemMenu
                        entry={folder}
                        isStarred={starredPaths.has(folder.path)}
                        isOpen={openMenuPath === folder.path}
                        onToggle={() =>
                          setOpenMenuPath((p) =>
                            p === folder.path ? null : folder.path
                          )
                        }
                        onClose={() => setOpenMenuPath(null)}
                        onOpen={() => onOpenEntry(folder)}
                        onDownload={() => onDownloadEntry(folder)}
                        onToggleStar={() => onToggleStar(folder)}
                        onShowDetails={() => onShowDetails(folder)}
                        onShare={() => onShareEntry(folder)}
                        onManageTags={() => onManageTags(folder)}
                        onViewVersions={() => onViewVersions(folder)}
                        onDuplicate={() => onDuplicateEntry(folder)}
                        onRename={() => onRenameEntry(folder)}
                        onMove={() => onMoveEntry(folder)}
                        onDelete={() => onDeleteEntry(folder)}
                        t={t}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {files.length > 0 ? (
            <div>
              <h2 className="text-xs font-medium text-[#444746] dark:text-[#94A3B8] mb-3 px-1">
                {t.files}
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3.5">
                {files.map((file) => {
                  const isSelected = selectedPaths.has(file.path);
                  const isImage = file.mimeType?.startsWith("image/");
                  return (
                    <div
                      key={file.path}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData("application/x-storis-path", file.path);
                      }}
                      className={`rounded-xl p-2.5 flex flex-col transition-colors ${
                        isSelected
                          ? "bg-[#C2E7FF] dark:bg-[#1E3A8A]"
                          : "bg-[#F0F4F9] dark:bg-[#1E293B] hover:bg-[#E6EBF2] dark:hover:bg-[#334155]"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 mb-2">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => onToggleSelect(file.path)}
                          aria-label={file.name}
                          className="w-4 h-4 accent-[#0B57D0] cursor-pointer shrink-0"
                        />
                        <button
                          type="button"
                          onClick={() => onOpenEntry(file)}
                          className="flex-1 min-w-0 flex items-center gap-1.5 text-left cursor-pointer"
                        >
                          <EntryIcon entry={file} />
                          <span className="text-xs font-medium text-[#1F1F1F] dark:text-[#F1F5F9] truncate">
                            {file.name}
                          </span>
                        </button>
                        <ItemMenu
                          entry={file}
                          isStarred={starredPaths.has(file.path)}
                          isOpen={openMenuPath === file.path}
                          onToggle={() =>
                            setOpenMenuPath((p) =>
                              p === file.path ? null : file.path
                            )
                          }
                          onClose={() => setOpenMenuPath(null)}
                          onOpen={() => onOpenEntry(file)}
                          onDownload={() => onDownloadEntry(file)}
                          onToggleStar={() => onToggleStar(file)}
                          onShowDetails={() => onShowDetails(file)}
                          onShare={() => onShareEntry(file)}
                          onManageTags={() => onManageTags(file)}
                          onViewVersions={() => onViewVersions(file)}
                          onDuplicate={() => onDuplicateEntry(file)}
                          onRename={() => onRenameEntry(file)}
                          onMove={() => onMoveEntry(file)}
                          onDelete={() => onDeleteEntry(file)}
                          t={t}
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenEntry(file)}
                        className="w-full aspect-[16/10] rounded-lg bg-white dark:bg-[#0F172A] overflow-hidden flex items-center justify-center cursor-pointer"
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

                      <div className="mt-2 flex items-center justify-between text-[11px] text-[#5F6368] dark:text-[#94A3B8] px-0.5">
                        <span className="tabular-nums">
                          {formatBytes(file.size)}
                        </span>
                        <div className="flex items-center gap-1 min-w-0">
                          {(tagsByPath[file.path] || []).slice(0, 2).map((tg) => (
                            <span
                              key={tg}
                              className="px-1.5 py-0.5 rounded bg-[#E8F0FE] dark:bg-[#1E3A8A]/60 text-[10px] font-medium text-[#0B57D0] dark:text-[#93C5FD] truncate max-w-[68px]"
                            >
                              #{tg}
                            </span>
                          ))}
                          {starredPaths.has(file.path) ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleStar(file);
                              }}
                              aria-label={t.removeFromStarred}
                              title={t.removeFromStarred}
                              className="text-[#F59E0B] hover:opacity-80 cursor-pointer"
                            >
                              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                              </svg>
                            </button>
                          ) : null}
                        </div>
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
            <thead className="border-b border-[#E5E9F0] dark:border-[#1E293B] text-xs text-[#444746] dark:text-[#94A3B8]">
              <tr>
                <th className="py-2.5 px-3 w-10">
                  <input
                    type="checkbox"
                    checked={
                      entries.length > 0 && selectedPaths.size === entries.length
                    }
                    onChange={onToggleSelectAll}
                    aria-label={t.selectAll}
                    className="w-4 h-4 accent-[#0B57D0] cursor-pointer"
                  />
                </th>
                <th className="py-2.5 px-3 font-medium">{t.nameCol}</th>
                <th className="py-2.5 px-3 font-medium">{t.sizeCol}</th>
                <th className="py-2.5 px-3 font-medium">{t.modifiedCol}</th>
                <th className="py-2.5 px-3 font-medium text-right">{t.actionsCol}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E9F0] dark:divide-[#1E293B]">
              {entries.map((entry) => {
                const isSelected = selectedPaths.has(entry.path);
                return (
                  <tr
                    key={entry.path}
                    className={`transition-colors ${
                      isSelected ? "bg-[#C2E7FF]/50 dark:bg-[#1E3A8A]/40" : "hover:bg-[#F0F4F9] dark:hover:bg-[#1E293B]"
                    }`}
                  >
                    <td className="py-2 px-3">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onToggleSelect(entry.path)}
                        aria-label={entry.name}
                        className="w-4 h-4 accent-[#0B57D0] cursor-pointer"
                      />
                    </td>
                    <td className="py-1.5 px-3">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenEntry(entry)}
                          className="flex items-center gap-2.5 text-left font-medium text-[#1F1F1F] dark:text-[#F1F5F9] hover:text-[#0B57D0] dark:hover:text-[#60A5FA] min-h-[44px] cursor-pointer"
                        >
                          <EntryIcon entry={entry} />
                          <span>{entry.name}</span>
                        </button>
                        {starredPaths.has(entry.path) ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleStar(entry);
                            }}
                            aria-label={t.removeFromStarred}
                            title={t.removeFromStarred}
                            className="text-[#F59E0B] hover:opacity-80 cursor-pointer shrink-0"
                          >
                            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                            </svg>
                          </button>
                        ) : null}
                      </div>
                    </td>
                    <td className="py-2 px-3 text-xs text-[#5F6368] dark:text-[#94A3B8] tabular-nums">
                      {entry.isDir ? "-" : formatBytes(entry.size)}
                    </td>
                    <td className="py-2 px-3 text-xs text-[#5F6368] dark:text-[#94A3B8] tabular-nums">
                      {formatDate(entry.updatedAt)}
                    </td>
                    <td className="py-2 px-3 text-right">
                      <div className="inline-flex justify-end">
                        <ItemMenu
                          entry={entry}
                          isStarred={starredPaths.has(entry.path)}
                          isOpen={openMenuPath === entry.path}
                          onToggle={() =>
                            setOpenMenuPath((p) =>
                              p === entry.path ? null : entry.path
                            )
                          }
                          onClose={() => setOpenMenuPath(null)}
                          onOpen={() => onOpenEntry(entry)}
                          onDownload={() => onDownloadEntry(entry)}
                          onToggleStar={() => onToggleStar(entry)}
                          onShowDetails={() => onShowDetails(entry)}
                          onShare={() => onShareEntry(entry)}
                          onManageTags={() => onManageTags(entry)}
                          onViewVersions={() => onViewVersions(entry)}
                          onDuplicate={() => onDuplicateEntry(entry)}
                          onRename={() => onRenameEntry(entry)}
                          onMove={() => onMoveEntry(entry)}
                          onDelete={() => onDeleteEntry(entry)}
                          t={t}
                        />
                      </div>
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
