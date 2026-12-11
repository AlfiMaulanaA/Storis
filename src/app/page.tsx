"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type {
  DateRangeFilter,
  FileEntry,
  FileTypeFilter,
  SortOption,
  TrashEntry,
} from "@/lib/file-service";
import { TopBar } from "@/components/TopBar";
import { Sidebar, type NavSection } from "@/components/Sidebar";
import type { QuotaInfo } from "@/components/StorageWidget";
import { FileWorkspace } from "@/components/FileWorkspace";
import { TrashView } from "@/components/TrashView";
import {
  UploadProgress,
  type UploadTaskItem,
} from "@/components/UploadProgress";
import { PreviewModal } from "@/components/PreviewModal";
import {
  FormDialog,
  ConfirmDialog,
  DetailsDialog,
} from "@/components/DialogModal";
import { MoveDialog } from "@/components/MoveDialog";
import { SettingsModal } from "@/components/SettingsModal";
import { DuplicatesModal } from "@/components/DuplicatesModal";
import { ServerStatusModal } from "@/components/ServerStatusModal";
import { ShareDialog } from "@/components/ShareDialog";
import { CommandPalette } from "@/components/CommandPalette";
import { VaultModal } from "@/components/VaultModal";
import { DropzoneModal } from "@/components/DropzoneModal";
import { VersionHistoryModal } from "@/components/VersionHistoryModal";
import { TagsModal } from "@/components/TagsModal";
import type { SmartFilter, TagSummary } from "@/lib/tag-service";
import { DICT, type Locale } from "@/lib/i18n";
import { formatBytes, formatDate } from "@/lib/format";

const CHUNK_SIZE = 5 * 1024 * 1024; // 5 MB chunks

export default function HomePage() {
  const router = useRouter();
  const [section, setSection] = useState<NavSection>("drive");
  const [activeCategory, setActiveCategory] = useState<FileTypeFilter>("image");
  const [activeTag, setActiveTag] = useState("");
  const [currentPath, setCurrentPath] = useState("");
  const [entries, setEntries] = useState<FileEntry[]>([]);
  const [rootFolders, setRootFolders] = useState<FileEntry[]>([]);
  const [starredPaths, setStarredPaths] = useState<Set<string>>(new Set());
  const [tagsByPath, setTagsByPath] = useState<Record<string, string[]>>({});
  const [allTags, setAllTags] = useState<TagSummary[]>([]);
  const [smartFilters, setSmartFilters] = useState<SmartFilter[]>([]);
  const [trashItems, setTrashItems] = useState<TrashEntry[]>([]);
  const [quota, setQuota] = useState<QuotaInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [locale, setLocale] = useState<Locale>("en");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<FileTypeFilter>("all");
  const [dateFilter, setDateFilter] = useState<DateRangeFilter>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortOption, setSortOption] = useState<SortOption>("name_asc");
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());
  const [previewEntry, setPreviewEntry] = useState<FileEntry | null>(null);
  const [uploadTasks, setUploadTasks] = useState<UploadTaskItem[]>([]);
  const [bannerError, setBannerError] = useState("");
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newTextFileOpen, setNewTextFileOpen] = useState(false);
  const [duplicatesOpen, setDuplicatesOpen] = useState(false);
  const [serverStatusOpen, setServerStatusOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState<FileEntry | null>(null);
  const [detailsTarget, setDetailsTarget] = useState<FileEntry | null>(null);
  const [shareTarget, setShareTarget] = useState<FileEntry | null>(null);
  const [tagsTarget, setTagsTarget] = useState<FileEntry | null>(null);
  const [versionsTargetPath, setVersionsTargetPath] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [dropzoneOpen, setDropzoneOpen] = useState(false);
  const [saveFilterOpen, setSaveFilterOpen] = useState(false);
  const [moveTargets, setMoveTargets] = useState<string[] | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    cancelLabel?: string;
    destructive?: boolean;
    onConfirm: () => void | Promise<void>;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const zipInputRef = useRef<HTMLInputElement>(null);

  const loadQuota = useCallback(async () => {
    const res = await fetch("/api/quota");
    if (res.ok) {
      setQuota((await res.json()) as QuotaInfo);
    }
  }, []);

  const loadRootFolders = useCallback(async () => {
    const res = await fetch("/api/files?path=");
    if (res.ok) {
      const data = (await res.json()) as {
        entries?: FileEntry[];
        starredPaths?: string[];
      };
      setRootFolders((data.entries || []).filter((e) => e.isDir));
      if (data.starredPaths) setStarredPaths(new Set(data.starredPaths));
    }
  }, []);

  const loadTagsAndFilters = useCallback(async () => {
    const [tRes, sfRes] = await Promise.all([
      fetch("/api/tags"),
      fetch("/api/smart-filters"),
    ]);
    if (tRes.ok) {
      const td = (await tRes.json()) as { tags?: TagSummary[] };
      setAllTags(td.tags || []);
    }
    if (sfRes.ok) {
      const sfd = (await sfRes.json()) as { filters?: SmartFilter[] };
      setSmartFilters(sfd.filters || []);
    }
  }, []);

  const loadDirectory = useCallback(async (dirPath: string) => {
    setLoading(true);
    setBannerError("");
    try {
      const res = await fetch(
        `/api/files?path=${encodeURIComponent(dirPath)}`
      );
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      const data = (await res.json()) as {
        entries?: FileEntry[];
        starredPaths?: string[];
        tagsByPath?: Record<string, string[]>;
        error?: string;
      };
      if (!res.ok) {
        setBannerError(data.error || "Failed to load folder");
        return;
      }
      setEntries(data.entries || []);
      if (data.starredPaths) setStarredPaths(new Set(data.starredPaths));
      setTagsByPath(data.tagsByPath || {});
    } finally {
      setLoading(false);
    }
  }, [router]);

  const loadTagEntries = useCallback(async (tag: string) => {
    setLoading(true);
    setBannerError("");
    try {
      const res = await fetch(`/api/tags?tag=${encodeURIComponent(tag)}`);
      if (res.ok) {
        const data = (await res.json()) as {
          entries?: FileEntry[];
          tags?: TagSummary[];
        };
        setEntries(data.entries || []);
        if (data.tags) setAllTags(data.tags);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const loadFilteredSearch = useCallback(
    async (opts: {
      q?: string;
      type?: FileTypeFilter;
      date?: DateRangeFilter;
      from?: string;
      to?: string;
      sort?: SortOption;
      limit?: number;
    }) => {
      setLoading(true);
      setBannerError("");
      try {
        const sp = new URLSearchParams();
        if (opts.q) sp.set("q", opts.q);
        if (opts.type && opts.type !== "all") sp.set("type", opts.type);
        if (opts.date && opts.date !== "all") sp.set("date", opts.date);
        if (opts.date === "custom" && opts.from) sp.set("dateFrom", opts.from);
        if (opts.date === "custom" && opts.to) sp.set("dateTo", opts.to);
        if (opts.sort) sp.set("sort", opts.sort);
        if (opts.limit) sp.set("limit", String(opts.limit));
        const res = await fetch(`/api/files/search?${sp.toString()}`);
        if (res.ok) {
          const data = (await res.json()) as {
            entries?: FileEntry[];
            starredPaths?: string[];
            tagsByPath?: Record<string, string[]>;
          };
          setEntries(data.entries || []);
          if (data.starredPaths) setStarredPaths(new Set(data.starredPaths));
          if (data.tagsByPath) setTagsByPath(data.tagsByPath);
        }
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const loadStarred = useCallback(async () => {
    setLoading(true);
    setBannerError("");
    try {
      const res = await fetch("/api/starred");
      if (res.ok) {
        const data = (await res.json()) as {
          entries?: FileEntry[];
          starredPaths?: string[];
        };
        setEntries(data.entries || []);
        if (data.starredPaths) setStarredPaths(new Set(data.starredPaths));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const loadTrash = useCallback(async () => {
    setLoading(true);
    setBannerError("");
    try {
      const res = await fetch("/api/trash");
      if (!res.ok) return;
      const data = (await res.json()) as { items?: TrashEntry[] };
      setTrashItems(data.items || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const saved = window.localStorage.getItem("storis_locale");
    if (saved === "en" || saved === "id") setLocale(saved);
    const savedTheme = window.localStorage.getItem("storis_theme");
    if (savedTheme === "dark" || savedTheme === "light") {
      setTheme(savedTheme);
      document.documentElement.classList.toggle("dark", savedTheme === "dark");
    }
  }, []);

  function toggleLocale() {
    const next: Locale = locale === "en" ? "id" : "en";
    setLocale(next);
    window.localStorage.setItem("storis_locale", next);
  }

  function toggleTheme() {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    window.localStorage.setItem("storis_theme", next);
    document.documentElement.classList.toggle("dark", next === "dark");
  }

  const t = DICT[locale];

  useEffect(() => {
    void loadQuota();
    void loadRootFolders();
    void loadTagsAndFilters();
  }, [loadQuota, loadRootFolders, loadTagsAndFilters]);

  useEffect(() => {
    function handleShortcut(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;
      if (isInput) return;

      if (e.key === "/") {
        e.preventDefault();
        const searchEl = document.getElementById("storis-search");
        searchEl?.focus();
      } else if (
        (e.key === "Delete" || e.key === "Backspace") &&
        selectedPaths.size > 0 &&
        section !== "trash"
      ) {
        e.preventDefault();
        setConfirmState({
          title: t.moveToTrashTitle(selectedPaths.size),
          message: t.moveToTrashMsg,
          confirmLabel: t.moveToTrashBtn,
          destructive: true,
          onConfirm: () => deletePaths(Array.from(selectedPaths)),
        });
      } else if (e.key === "Escape" && selectedPaths.size > 0) {
        setSelectedPaths(new Set());
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [selectedPaths, section, t]);

  const hasFilters =
    typeFilter !== "all" || dateFilter !== "all" || sortOption !== "name_asc";

  useEffect(() => {
    setSelectedPaths(new Set());
    if (section === "trash") {
      void loadTrash();
      return;
    }
    if (section === "starred") {
      void loadStarred();
      return;
    }
    if (section === "tag" && activeTag) {
      void loadTagEntries(activeTag);
      return;
    }
    if (section === "recent") {
      void loadFilteredSearch({
        q: searchQuery.trim(),
        type: typeFilter,
        date: dateFilter,
        from: dateFrom,
        to: dateTo,
        sort: sortOption === "name_asc" ? "newest" : sortOption,
        limit: 50,
      });
      return;
    }
    if (section === "all" || section === "category") {
      void loadFilteredSearch({
        q: searchQuery.trim(),
        type: section === "category" ? activeCategory : typeFilter,
        date: dateFilter,
        from: dateFrom,
        to: dateTo,
        sort: sortOption,
      });
      return;
    }
    if (searchQuery.trim() || hasFilters) {
      const timer = setTimeout(() => {
        void loadFilteredSearch({
          q: searchQuery.trim(),
          type: typeFilter,
          date: dateFilter,
          from: dateFrom,
          to: dateTo,
          sort: sortOption,
        });
      }, 200);
      return () => clearTimeout(timer);
    }
    void loadDirectory(currentPath);
  }, [
    section,
    activeCategory,
    currentPath,
    searchQuery,
    typeFilter,
    dateFilter,
    dateFrom,
    dateTo,
    sortOption,
    hasFilters,
    loadDirectory,
    loadFilteredSearch,
    loadStarred,
    loadTrash,
  ]);

  async function refreshCurrentView() {
    await loadQuota();
    await loadRootFolders();
    if (section === "trash") {
      await loadTrash();
    } else if (section === "starred") {
      await loadStarred();
    } else if (section === "recent") {
      await loadFilteredSearch({
        q: searchQuery.trim(),
        type: typeFilter,
        date: dateFilter,
        from: dateFrom,
        to: dateTo,
        sort: sortOption === "name_asc" ? "newest" : sortOption,
        limit: 50,
      });
    } else if (section === "all" || section === "category" || searchQuery.trim() || hasFilters) {
      await loadFilteredSearch({
        q: searchQuery.trim(),
        type: section === "category" ? activeCategory : typeFilter,
        date: dateFilter,
        from: dateFrom,
        to: dateTo,
        sort: sortOption,
      });
    } else {
      await loadDirectory(currentPath);
    }
  }

  async function handleToggleStar(entry: FileEntry) {
    const res = await fetch("/api/starred", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: entry.path }),
    });
    if (res.ok) {
      const data = (await res.json()) as { starred: boolean };
      setStarredPaths((prev) => {
        const next = new Set(prev);
        if (data.starred) next.add(entry.path);
        else next.delete(entry.path);
        return next;
      });
      if (section === "starred") {
        await loadStarred();
      }
    }
  }

  async function submitCreateTextFile(name: string) {
    const trimmed = name.trim();
    if (!trimmed) return;
    const relPath = currentPath ? `${currentPath}/${trimmed}` : trimmed;
    const res = await fetch("/api/files/content", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: relPath, content: "", createOnly: true }),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setBannerError(data.error || "Failed to create text file");
      return;
    }
    const data = (await res.json()) as { entry: FileEntry };
    await refreshCurrentView();
    setPreviewEntry(data.entry);
  }

  async function submitCreateFolder(name: string) {
    if (!name.trim()) return;
    const res = await fetch("/api/files", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: currentPath, name: name.trim() }),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setBannerError(data.error || "Gagal membuat folder");
      return;
    }
    await refreshCurrentView();
  }

  async function uploadSingleFile(
    file: File,
    overwrite = false,
    targetDirOverride?: string
  ) {
    const destDir = targetDirOverride ?? currentPath;
    const taskId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setUploadTasks((prev) => [
      ...prev,
      { id: taskId, fileName: file.name, progress: 0, status: "uploading" },
    ]);

    try {
      const initRes = await fetch("/api/uploads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetDir: destDir,
          fileName: file.name,
          totalSize: file.size,
          overwrite,
        }),
      });
      if (initRes.status === 409 && !overwrite) {
        setUploadTasks((prev) => prev.filter((tItem) => tItem.id !== taskId));
        setConfirmState({
          title: t.replaceTitle,
          message: t.replaceMsg(file.name),
          confirmLabel: t.replaceBtn,
          cancelLabel: t.skipBtn,
          onConfirm: () => uploadSingleFile(file, true, destDir),
        });
        return;
      }
      const initData = (await initRes.json().catch(() => ({}))) as {
        uploadId?: string;
        error?: string;
      };
      if (!initRes.ok || !initData.uploadId) {
        throw new Error(initData.error || "Failed to initialize upload");
      }

      const uploadId = initData.uploadId;
      const totalChunks = Math.max(1, Math.ceil(file.size / CHUNK_SIZE));

      for (let i = 0; i < totalChunks; i++) {
        const start = i * CHUNK_SIZE;
        const end = Math.min(file.size, start + CHUNK_SIZE);
        const chunk = file.slice(start, end);
        const chunkRes = await fetch(
          `/api/uploads/${encodeURIComponent(uploadId)}?chunkIndex=${i}`,
          { method: "PATCH", body: chunk }
        );
        if (!chunkRes.ok) {
          const errData = (await chunkRes.json().catch(() => ({}))) as {
            error?: string;
          };
          await fetch(`/api/uploads/${encodeURIComponent(uploadId)}`, {
            method: "DELETE",
          });
          throw new Error(errData.error || "Gagal mengunggah potongan file");
        }
        const pct = Math.round(((i + 1) / totalChunks) * 100);
        setUploadTasks((prev) =>
          prev.map((t) => (t.id === taskId ? { ...t, progress: pct } : t))
        );
      }

      const finRes = await fetch(
        `/api/uploads/${encodeURIComponent(uploadId)}`,
        { method: "POST" }
      );
      if (!finRes.ok) {
        const errData = (await finRes.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(errData.error || "Gagal menyelesaikan upload");
      }

      setUploadTasks((prev) =>
        prev.map((t) =>
          t.id === taskId ? { ...t, progress: 100, status: "done" } : t
        )
      );
      await refreshCurrentView();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload gagal";
      setUploadTasks((prev) =>
        prev.map((t) =>
          t.id === taskId ? { ...t, status: "error", error: msg } : t
        )
      );
    }
  }

  async function handleFilesSelected(files: FileList | null) {
    if (!files?.length) return;
    for (const file of Array.from(files)) {
      await uploadSingleFile(file);
    }
  }

  async function handleFolderSelected(files: FileList | null) {
    if (!files?.length) return;
    const createdDirs = new Set<string>();
    for (const file of Array.from(files)) {
      const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
      const parts = rel.split("/").filter(Boolean);
      const subDir = parts.slice(0, -1).join("/");
      const targetDir = subDir
        ? currentPath
          ? `${currentPath}/${subDir}`
          : subDir
        : currentPath;

      if (subDir) {
        const segments = subDir.split("/");
        let acc = currentPath;
        for (const seg of segments) {
          const full = acc ? `${acc}/${seg}` : seg;
          if (!createdDirs.has(full)) {
            await fetch("/api/files", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ path: acc, name: seg }),
            }).catch(() => {});
            createdDirs.add(full);
          }
          acc = full;
        }
      }

      await uploadSingleFile(file, false, targetDir);
    }
  }

  async function handleDuplicateEntry(entry: FileEntry) {
    const res = await fetch("/api/files/duplicate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: entry.path }),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setBannerError(data.error || "Failed to duplicate item");
      return;
    }
    await refreshCurrentView();
  }

  async function handleZipImport(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setBannerError("");
    const res = await fetch(
      `/api/zip/import?targetDir=${encodeURIComponent(currentPath)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/zip" },
        body: file,
      }
    );
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setBannerError(data.error || "Gagal mengekstrak ZIP");
      return;
    }
    await refreshCurrentView();
  }

  async function submitRename(entry: FileEntry, newName: string) {
    if (!newName.trim() || newName.trim() === entry.name) return;
    const parent = entry.path.includes("/")
      ? entry.path.slice(0, entry.path.lastIndexOf("/"))
      : "";
    const targetPath = parent ? `${parent}/${newName.trim()}` : newName.trim();
    const res = await fetch("/api/files", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sourcePath: entry.path, targetPath }),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setBannerError(data.error || "Gagal mengubah nama");
      return;
    }
    await refreshCurrentView();
  }

  async function submitMovePaths(pathsToMove: string[], destDir: string) {
    const cleanDest = destDir.trim().replace(/^\/+|\/+$/g, "");
    const errors: string[] = [];
    for (const src of pathsToMove) {
      const name = src.split("/").pop() || src;
      const targetPath = cleanDest ? `${cleanDest}/${name}` : name;
      const res = await fetch("/api/files", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourcePath: src, targetPath }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        errors.push(data.error || `Failed to move ${name}`);
      }
    }
    setSelectedPaths(new Set());
    await refreshCurrentView();
    if (errors.length > 0) {
      setBannerError(errors.join("; "));
    }
  }

  async function deletePaths(paths: string[]) {
    if (!paths.length) return;
    const res = await fetch("/api/files", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paths }),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setBannerError(data.error || "Failed to move to Trash");
      return;
    }
    setSelectedPaths(new Set());
    await refreshCurrentView();
  }

  async function exportZipPaths(paths: string[], archiveName = "storis-export.zip") {
    if (!paths.length) return;
    const res = await fetch("/api/zip/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paths, archiveName }),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setBannerError(data.error || "Failed to create ZIP");
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = archiveName;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleDownloadEntry(entry: FileEntry) {
    if (entry.isDir) {
      void exportZipPaths([entry.path], `${entry.name}.zip`);
      return;
    }
    const a = document.createElement("a");
    a.href = `/api/files/content?path=${encodeURIComponent(entry.path)}&download=1`;
    a.download = entry.name;
    a.click();
  }

  async function handleRestoreTrash(id: string) {
    const res = await fetch("/api/trash", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setBannerError(data.error || "Gagal memulihkan item");
      return;
    }
    await refreshCurrentView();
  }

  async function handleDeletePermanent(id?: string) {
    const url = id ? `/api/trash?id=${encodeURIComponent(id)}` : "/api/trash";
    const res = await fetch(url, { method: "DELETE" });
    if (!res.ok) {
      setBannerError("Gagal menghapus permanen");
      return;
    }
    await refreshCurrentView();
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC] dark:bg-[#0B1120] transition-colors">
      <TopBar
        searchQuery={searchQuery}
        onSearchChange={(q) => {
          setSection("drive");
          setSearchQuery(q);
        }}
        viewMode={viewMode}
        onToggleViewMode={() =>
          setViewMode((v) => (v === "grid" ? "list" : "grid"))
        }
        locale={locale}
        onToggleLocale={toggleLocale}
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenDrawer={() => setDrawerOpen(true)}
        t={t}
      />

      <div className="flex flex-1 min-h-0">
        <Sidebar
          activeSection={section}
          activeCategory={activeCategory}
          activeTag={activeTag}
          currentPath={currentPath}
          rootFolders={rootFolders}
          tags={allTags}
          smartFilters={smartFilters}
          onSelectSection={(s) => {
            setSearchQuery("");
            setActiveTag("");
            setTypeFilter("all");
            setDateFilter("all");
            setSortOption(s === "recent" ? "newest" : "name_asc");
            if (s === "drive") setCurrentPath("");
            setSection(s);
          }}
          onSelectCategory={(cat) => {
            setSearchQuery("");
            setActiveTag("");
            setActiveCategory(cat);
            setTypeFilter(cat);
            setSection("category");
          }}
          onSelectTag={(tag) => {
            setSearchQuery("");
            setActiveTag(tag);
            setSection("tag");
          }}
          onApplySmartFilter={(sf) => {
            setSearchQuery(sf.query);
            setTypeFilter((sf.typeFilter as FileTypeFilter) || "all");
            setDateFilter((sf.dateFilter as DateRangeFilter) || "all");
            setSortOption((sf.sortOption as SortOption) || "name_asc");
            if (sf.tagFilter) {
              setActiveTag(sf.tagFilter);
              setSection("tag");
            } else {
              setSection("all");
            }
          }}
          onDeleteSmartFilter={(id) => {
            void fetch(`/api/smart-filters?id=${encodeURIComponent(id)}`, {
              method: "DELETE",
            }).then(() => loadTagsAndFilters());
          }}
          onSelectFolder={(folderPath) => {
            setSearchQuery("");
            setActiveTag("");
            setTypeFilter("all");
            setDateFilter("all");
            setSection("drive");
            setCurrentPath(folderPath);
          }}
          onOpenVault={() => setVaultOpen(true)}
          onOpenDropzone={() => setDropzoneOpen(true)}
          onOpenDuplicates={() => setDuplicatesOpen(true)}
          onOpenServerStatus={() => setServerStatusOpen(true)}
          quota={quota}
          drawerOpen={drawerOpen}
          onCloseDrawer={() => setDrawerOpen(false)}
          onCreateFolder={() => setNewFolderOpen(true)}
          onCreateTextFile={() => setNewTextFileOpen(true)}
          onTriggerUploadFiles={() => fileInputRef.current?.click()}
          onTriggerUploadFolder={() => folderInputRef.current?.click()}
          onTriggerUploadZip={() => zipInputRef.current?.click()}
          onLogout={handleLogout}
          t={t}
        />

        <main className="flex-1 min-w-0 px-2 sm:px-4 pb-4">
          <div className="h-full bg-white dark:bg-[#111827] rounded-2xl p-4 sm:p-6">
            {bannerError ? (
              <div
                role="alert"
                className="mb-4 px-4 py-3 rounded-xl bg-[#FCE8E6] dark:bg-[#7F1D1D]/40 text-sm text-[#B3261E] dark:text-[#FCA5A5] flex items-center justify-between gap-3"
              >
                <span>{bannerError}</span>
                <button
                  type="button"
                  onClick={() => setBannerError("")}
                  className="text-xs font-medium underline cursor-pointer"
                >
                  {t.close}
                </button>
              </div>
            ) : null}

            {section === "trash" ? (
              <TrashView
                items={trashItems}
                loading={loading}
                onRestore={handleRestoreTrash}
                onDeletePermanent={(id) =>
                  setConfirmState({
                    title: t.deletePermanentTitle,
                    message: t.deletePermanentMsg,
                    confirmLabel: t.deleteForever,
                    destructive: true,
                    onConfirm: () => handleDeletePermanent(id),
                  })
                }
                onEmptyTrash={() =>
                  setConfirmState({
                    title: t.emptyTrashTitle,
                    message: t.emptyTrashMsg,
                    confirmLabel: t.emptyTrash,
                    destructive: true,
                    onConfirm: () => handleDeletePermanent(),
                  })
                }
                t={t}
              />
            ) : (
              <FileWorkspace
                titleOverride={
                  section === "all"
                    ? t.allFiles
                    : section === "recent"
                      ? t.recent
                      : section === "starred"
                        ? t.starred
                        : section === "tag" && activeTag
                          ? `#${activeTag}`
                          : section === "category"
                            ? {
                                image: t.images,
                                video: t.videos,
                                document: t.documents,
                                archive: t.archives,
                                audio: t.audio,
                                folder: t.folders,
                                all: t.allFiles,
                              }[activeCategory]
                            : undefined
                }
                currentPath={currentPath}
                entries={entries}
                starredPaths={starredPaths}
                tagsByPath={tagsByPath}
                loading={loading}
                viewMode={viewMode}
                selectedPaths={selectedPaths}
                isSearchMode={searchQuery.trim().length > 0 || hasFilters}
                typeFilter={typeFilter}
                dateFilter={dateFilter}
                dateFrom={dateFrom}
                dateTo={dateTo}
                sortOption={sortOption}
                onTypeFilterChange={setTypeFilter}
                onDateFilterChange={setDateFilter}
                onDateFromChange={setDateFrom}
                onDateToChange={setDateTo}
                onSortChange={setSortOption}
                onResetFilters={() => {
                  setTypeFilter("all");
                  setDateFilter("all");
                  setDateFrom("");
                  setDateTo("");
                  setSortOption("name_asc");
                }}
                onSaveSmartFilter={() => setSaveFilterOpen(true)}
                onNavigate={(p) => {
                  setSearchQuery("");
                  setSection("drive");
                  setCurrentPath(p);
                }}
                onToggleSelect={(p) => {
                  setSelectedPaths((prev) => {
                    const next = new Set(prev);
                    if (next.has(p)) next.delete(p);
                    else next.add(p);
                    return next;
                  });
                }}
                onToggleSelectAll={() => {
                  setSelectedPaths((prev) =>
                    prev.size === entries.length
                      ? new Set()
                      : new Set(entries.map((e) => e.path))
                  );
                }}
                onClearSelection={() => setSelectedPaths(new Set())}
                onOpenEntry={(entry) => {
                  if (entry.isDir) {
                    setSearchQuery("");
                    setSection("drive");
                    setTypeFilter("all");
                    setCurrentPath(entry.path);
                  } else {
                    setPreviewEntry(entry);
                  }
                }}
                onDownloadEntry={handleDownloadEntry}
                onToggleStar={handleToggleStar}
                onShowDetails={(entry) => setDetailsTarget(entry)}
                onShareEntry={(entry) => setShareTarget(entry)}
                onManageTags={(entry) => setTagsTarget(entry)}
                onViewVersions={(entry) => setVersionsTargetPath(entry.path)}
                onDuplicateEntry={(entry) => void handleDuplicateEntry(entry)}
                onRenameEntry={(entry) => setRenameTarget(entry)}
                onMoveEntry={(entry) => setMoveTargets([entry.path])}
                onDeleteEntry={(entry) =>
                  setConfirmState({
                    title: t.moveToTrashTitle(1),
                    message: t.moveToTrashMsg,
                    confirmLabel: t.moveToTrashBtn,
                    destructive: true,
                    onConfirm: () => deletePaths([entry.path]),
                  })
                }
                onDropMoveToFolder={(src, destFolder) =>
                  void submitMovePaths([src], destFolder)
                }
                onRefresh={() => void refreshCurrentView()}
                onMoveSelected={() => setMoveTargets(Array.from(selectedPaths))}
                onDeleteSelected={() =>
                  setConfirmState({
                    title: t.moveToTrashTitle(selectedPaths.size),
                    message: t.moveToTrashMsg,
                    confirmLabel: t.moveToTrashBtn,
                    destructive: true,
                    onConfirm: () => deletePaths(Array.from(selectedPaths)),
                  })
                }
                onExportZip={() => exportZipPaths(Array.from(selectedPaths))}
                onDropFiles={handleFilesSelected}
                onTriggerUploadFiles={() => fileInputRef.current?.click()}
                t={t}
              />
            )}
          </div>
        </main>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          void handleFilesSelected(e.target.files);
          e.target.value = "";
        }}
      />

      <input
        ref={folderInputRef}
        type="file"
        multiple
        webkitdirectory=""
        className="hidden"
        onChange={(e) => {
          void handleFolderSelected(e.target.files);
          e.target.value = "";
        }}
      />

      <input
        ref={zipInputRef}
        type="file"
        accept=".zip,application/zip"
        className="hidden"
        onChange={(e) => {
          void handleZipImport(e.target.files);
          e.target.value = "";
        }}
      />

      <UploadProgress
        tasks={uploadTasks}
        onClearFinished={() =>
          setUploadTasks((prev) => prev.filter((tItem) => tItem.status === "uploading"))
        }
        t={t}
      />

      <PreviewModal
        entry={previewEntry}
        galleryEntries={entries.filter(
          (e) => !e.isDir && (e.mimeType || "").startsWith("image/")
        )}
        hasPrev={
          previewEntry !== null &&
          entries.filter((e) => !e.isDir).findIndex((e) => e.path === previewEntry.path) > 0
        }
        hasNext={
          previewEntry !== null &&
          (() => {
            const fileList = entries.filter((e) => !e.isDir);
            const idx = fileList.findIndex((e) => e.path === previewEntry.path);
            return idx >= 0 && idx < fileList.length - 1;
          })()
        }
        onPrev={() => {
          if (!previewEntry) return;
          const fileList = entries.filter((e) => !e.isDir);
          const idx = fileList.findIndex((e) => e.path === previewEntry.path);
          if (idx > 0) setPreviewEntry(fileList[idx - 1]);
        }}
        onNext={() => {
          if (!previewEntry) return;
          const fileList = entries.filter((e) => !e.isDir);
          const idx = fileList.findIndex((e) => e.path === previewEntry.path);
          if (idx >= 0 && idx < fileList.length - 1) setPreviewEntry(fileList[idx + 1]);
        }}
        onSelectEntry={(e) => setPreviewEntry(e)}
        onOpenVersions={(e) => setVersionsTargetPath(e.path)}
        onClose={() => setPreviewEntry(null)}
        onSaved={refreshCurrentView}
        t={t}
      />

      <CommandPalette
        open={paletteOpen}
        onSelectEntry={(entry) => {
          if (entry.isDir) {
            setSearchQuery("");
            setSection("drive");
            setCurrentPath(entry.path);
          } else {
            setPreviewEntry(entry);
          }
        }}
        actions={[
          { id: "new-folder", label: "New Folder", run: () => setNewFolderOpen(true) },
          { id: "new-file", label: "New Text File", run: () => setNewTextFileOpen(true) },
          { id: "upload", label: "Upload Files", run: () => fileInputRef.current?.click() },
          { id: "vault", label: "Open Encrypted Vault", run: () => setVaultOpen(true) },
          { id: "dropzone", label: "Upload Request Links (Dropzone)", run: () => setDropzoneOpen(true) },
          { id: "theme", label: theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode", run: toggleTheme },
          { id: "status", label: "Server Status", run: () => setServerStatusOpen(true) },
          { id: "dups", label: "Duplicate Files", run: () => setDuplicatesOpen(true) },
          { id: "drive", label: "Go to My Drive", run: () => { setSection("drive"); setCurrentPath(""); } },
          { id: "starred", label: "Go to Starred", run: () => setSection("starred") },
          { id: "trash", label: "Go to Trash", run: () => setSection("trash") },
        ]}
        onClose={() => setPaletteOpen(false)}
      />

      <VaultModal open={vaultOpen} onClose={() => setVaultOpen(false)} />

      <DropzoneModal
        open={dropzoneOpen}
        currentPath={currentPath}
        onClose={() => setDropzoneOpen(false)}
      />

      <VersionHistoryModal
        filePath={versionsTargetPath}
        onRestored={refreshCurrentView}
        onClose={() => setVersionsTargetPath(null)}
      />

      <TagsModal
        targetPath={tagsTarget?.path || null}
        initialTags={tagsTarget ? tagsByPath[tagsTarget.path] || [] : []}
        onUpdated={async () => {
          await loadTagsAndFilters();
          await refreshCurrentView();
        }}
        onClose={() => setTagsTarget(null)}
      />

      <FormDialog
        open={saveFilterOpen}
        title="Save Smart Filter"
        label="Filter Name"
        placeholder="e.g. Recent PDFs"
        submitLabel={t.saveBtn}
        cancelLabel={t.cancel}
        onSubmit={async (name) => {
          await fetch("/api/smart-filters", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name,
              query: searchQuery,
              typeFilter,
              dateFilter,
              tagFilter: activeTag,
              sortOption,
            }),
          });
          await loadTagsAndFilters();
        }}
        onClose={() => setSaveFilterOpen(false)}
      />

      <DuplicatesModal
        open={duplicatesOpen}
        onTrashPath={async (p) => {
          await deletePaths([p]);
        }}
        onClose={() => setDuplicatesOpen(false)}
        t={t}
      />

      <ServerStatusModal
        open={serverStatusOpen}
        onClose={() => setServerStatusOpen(false)}
        t={t}
      />

      <ShareDialog
        entry={shareTarget}
        onClose={() => setShareTarget(null)}
        t={t}
      />

      <FormDialog
        open={newFolderOpen}
        title={t.newFolderTitle}
        label={t.folderNameLabel}
        placeholder={t.folderNamePlaceholder}
        submitLabel={t.createBtn}
        cancelLabel={t.cancel}
        onSubmit={submitCreateFolder}
        onClose={() => setNewFolderOpen(false)}
      />

      <FormDialog
        open={newTextFileOpen}
        title={t.newTextFile}
        label={t.textFileNameLabel}
        placeholder={t.textFileNamePlaceholder}
        submitLabel={t.createBtn}
        cancelLabel={t.cancel}
        onSubmit={submitCreateTextFile}
        onClose={() => setNewTextFileOpen(false)}
      />

      <FormDialog
        open={renameTarget !== null}
        title={t.renameTitle}
        label={t.newNameLabel}
        initialValue={renameTarget?.name || ""}
        submitLabel={t.saveBtn}
        cancelLabel={t.cancel}
        onSubmit={(val) => {
          if (renameTarget) return submitRename(renameTarget, val);
        }}
        onClose={() => setRenameTarget(null)}
      />

      <MoveDialog
        open={moveTargets !== null}
        itemCount={moveTargets?.length ?? 0}
        initialDir={currentPath}
        onMove={(dest) => {
          if (moveTargets) return submitMovePaths(moveTargets, dest);
        }}
        onClose={() => setMoveTargets(null)}
        t={t}
      />

      <ConfirmDialog
        open={confirmState !== null}
        title={confirmState?.title || ""}
        message={confirmState?.message || ""}
        confirmLabel={confirmState?.confirmLabel}
        cancelLabel={confirmState?.cancelLabel || t.cancel}
        destructive={confirmState?.destructive}
        onConfirm={() => {
          if (confirmState) return confirmState.onConfirm();
        }}
        onClose={() => setConfirmState(null)}
      />

      <SettingsModal
        open={settingsOpen}
        initialQuotaPercent={quota?.maxPercent ?? 100}
        onSavedQuota={loadQuota}
        onClose={() => setSettingsOpen(false)}
        t={t}
      />

      <DetailsDialog
        open={detailsTarget !== null}
        title={t.fileDetailsTitle}
        closeLabel={t.close}
        rows={
          detailsTarget
            ? [
                { label: t.nameCol, value: detailsTarget.name },
                { label: t.pathLabel, value: `/${detailsTarget.path}` },
                {
                  label: t.typeLabel,
                  value: detailsTarget.isDir
                    ? t.folderType
                    : detailsTarget.mimeType || "application/octet-stream",
                },
                {
                  label: t.sizeCol,
                  value: detailsTarget.isDir
                    ? "-"
                    : `${formatBytes(detailsTarget.size)} (${detailsTarget.size.toLocaleString()} B)`,
                },
                {
                  label: t.modifiedCol,
                  value: formatDate(detailsTarget.updatedAt),
                },
              ]
            : []
        }
        onClose={() => setDetailsTarget(null)}
      />
    </div>
  );
}
