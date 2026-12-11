"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { FileEntry, TrashEntry } from "@/lib/file-service";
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
import { FormDialog, ConfirmDialog } from "@/components/DialogModal";
import { MoveDialog } from "@/components/MoveDialog";
import { SettingsModal } from "@/components/SettingsModal";
import { DICT, type Locale } from "@/lib/i18n";

const CHUNK_SIZE = 5 * 1024 * 1024; // 5 MB chunks

export default function HomePage() {
  const router = useRouter();
  const [section, setSection] = useState<NavSection>("drive");
  const [currentPath, setCurrentPath] = useState("");
  const [entries, setEntries] = useState<FileEntry[]>([]);
  const [trashItems, setTrashItems] = useState<TrashEntry[]>([]);
  const [quota, setQuota] = useState<QuotaInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [locale, setLocale] = useState<Locale>("en");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());
  const [previewEntry, setPreviewEntry] = useState<FileEntry | null>(null);
  const [uploadTasks, setUploadTasks] = useState<UploadTaskItem[]>([]);
  const [bannerError, setBannerError] = useState("");
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState<FileEntry | null>(null);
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
  const zipInputRef = useRef<HTMLInputElement>(null);

  const loadQuota = useCallback(async () => {
    const res = await fetch("/api/quota");
    if (res.ok) {
      setQuota((await res.json()) as QuotaInfo);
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
        error?: string;
      };
      if (!res.ok) {
        setBannerError(data.error || "Gagal memuat folder");
        return;
      }
      setEntries(data.entries || []);
    } finally {
      setLoading(false);
    }
  }, [router]);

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
  }, []);

  function toggleLocale() {
    const next: Locale = locale === "en" ? "id" : "en";
    setLocale(next);
    window.localStorage.setItem("storis_locale", next);
  }

  const t = DICT[locale];

  useEffect(() => {
    void loadQuota();
  }, [loadQuota]);

  useEffect(() => {
    setSelectedPaths(new Set());
    if (section === "trash") {
      void loadTrash();
      return;
    }
    if (searchQuery.trim()) {
      const timer = setTimeout(async () => {
        setLoading(true);
        try {
          const res = await fetch(
            `/api/files/search?q=${encodeURIComponent(searchQuery.trim())}`
          );
          if (res.ok) {
            const data = (await res.json()) as { entries?: FileEntry[] };
            setEntries(data.entries || []);
          }
        } finally {
          setLoading(false);
        }
      }, 250);
      return () => clearTimeout(timer);
    }
    void loadDirectory(currentPath);
  }, [section, currentPath, searchQuery, loadDirectory, loadTrash]);

  async function refreshCurrentView() {
    await loadQuota();
    if (section === "trash") {
      await loadTrash();
    } else if (!searchQuery.trim()) {
      await loadDirectory(currentPath);
    }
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

  async function uploadSingleFile(file: File, overwrite = false) {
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
          targetDir: currentPath,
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
          onConfirm: () => uploadSingleFile(file, true),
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
    <div className="min-h-screen flex flex-col bg-[#F7F9FC]">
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
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenDrawer={() => setDrawerOpen(true)}
        onLogout={handleLogout}
        t={t}
      />

      <div className="flex flex-1 min-h-0">
        <Sidebar
          activeSection={section}
          onSelectSection={(s) => {
            setSearchQuery("");
            setSection(s);
          }}
          quota={quota}
          drawerOpen={drawerOpen}
          onCloseDrawer={() => setDrawerOpen(false)}
          onCreateFolder={() => setNewFolderOpen(true)}
          onTriggerUploadFiles={() => fileInputRef.current?.click()}
          onTriggerUploadZip={() => zipInputRef.current?.click()}
          t={t}
        />

        <main className="flex-1 min-w-0 px-2 sm:px-4 pb-4">
          <div className="h-full bg-white rounded-2xl p-4 sm:p-6">
            {bannerError ? (
              <div
                role="alert"
                className="mb-4 px-4 py-3 rounded-xl bg-[#FCE8E6] text-sm text-[#B3261E] flex items-center justify-between gap-3"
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
                currentPath={currentPath}
                entries={entries}
                loading={loading}
                viewMode={viewMode}
                selectedPaths={selectedPaths}
                isSearchMode={searchQuery.trim().length > 0}
                onNavigate={(p) => {
                  setSearchQuery("");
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
                    setCurrentPath(entry.path);
                  } else {
                    setPreviewEntry(entry);
                  }
                }}
                onDownloadEntry={handleDownloadEntry}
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
        onClose={() => setPreviewEntry(null)}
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
    </div>
  );
}
