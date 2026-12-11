"use client";

import { useEffect, useRef, useState } from "react";
import type { FileEntry, FileTypeFilter } from "@/lib/file-service";
import type { Messages } from "@/lib/i18n";
import type { SmartFilter, TagSummary } from "@/lib/tag-service";
import { StorageWidget, type QuotaInfo } from "@/components/StorageWidget";

export type NavSection =
  | "drive"
  | "all"
  | "recent"
  | "starred"
  | "category"
  | "tag"
  | "trash";

export function Sidebar({
  activeSection,
  activeCategory,
  activeTag,
  currentPath,
  rootFolders,
  tags,
  smartFilters,
  onSelectSection,
  onSelectCategory,
  onSelectTag,
  onApplySmartFilter,
  onDeleteSmartFilter,
  onSelectFolder,
  onOpenVault,
  onOpenDropzone,
  onOpenDuplicates,
  onOpenServerStatus,
  quota,
  drawerOpen,
  onCloseDrawer,
  onCreateFolder,
  onCreateTextFile,
  onTriggerUploadFiles,
  onTriggerUploadFolder,
  onTriggerUploadZip,
  onLogout,
  t,
}: {
  activeSection: NavSection;
  activeCategory: FileTypeFilter;
  activeTag: string;
  currentPath: string;
  rootFolders: FileEntry[];
  tags: TagSummary[];
  smartFilters: SmartFilter[];
  onSelectSection: (s: NavSection) => void;
  onSelectCategory: (cat: FileTypeFilter) => void;
  onSelectTag: (tag: string) => void;
  onApplySmartFilter: (filter: SmartFilter) => void;
  onDeleteSmartFilter: (id: string) => void;
  onSelectFolder: (folderPath: string) => void;
  onOpenVault: () => void;
  onOpenDropzone: () => void;
  onOpenDuplicates: () => void;
  onOpenServerStatus: () => void;
  quota: QuotaInfo | null;
  drawerOpen: boolean;
  onCloseDrawer: () => void;
  onCreateFolder: () => void;
  onCreateTextFile: () => void;
  onTriggerUploadFiles: () => void;
  onTriggerUploadFolder: () => void;
  onTriggerUploadZip: () => void;
  onLogout: () => void;
  t: Messages;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [foldersOpen, setFoldersOpen] = useState(true);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMenuOpen(false);
        if (drawerOpen) onCloseDrawer();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [drawerOpen, onCloseDrawer]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    if (menuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [menuOpen]);

  const navClass = (active: boolean) =>
    `w-full min-h-[40px] px-3.5 rounded-full text-left text-sm flex items-center gap-3 transition-colors cursor-pointer ${
      active
        ? "bg-[#C2E7FF] dark:bg-[#1D4ED8] text-[#001D35] dark:text-white font-semibold"
        : "text-[#444746] dark:text-[#CBD5E1] hover:bg-[#E9EEF6] dark:hover:bg-[#1E293B]"
    }`;

  const content = (
    <div className="h-full flex flex-col justify-between px-3 pb-4 pt-2 bg-[#F7F9FC] dark:bg-[#0B1120] overflow-y-auto">
      <div>
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            className="min-h-[50px] px-5 rounded-2xl bg-white dark:bg-[#1E293B] border border-[#E5E9F0] dark:border-[#334155] shadow-sm hover:bg-[#EDF2FA] dark:hover:bg-[#334155] hover:shadow text-[#1F1F1F] dark:text-[#F1F5F9] text-sm font-medium inline-flex items-center gap-3 transition-all cursor-pointer"
          >
            <svg className="w-5 h-5 text-[#0B57D0] dark:text-[#60A5FA]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M12 5v14M5 12h14" strokeLinecap="round" />
            </svg>
            <span>{t.newBtn}</span>
          </button>

          {menuOpen ? (
            <div className="absolute left-0 w-60 mt-2 bg-white dark:bg-[#1E293B] border border-[#E5E9F0] dark:border-[#334155] rounded-xl shadow-lg py-1.5 z-30">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onCloseDrawer();
                  onCreateFolder();
                }}
                className="w-full min-h-[44px] px-4 text-left text-sm text-[#1F1F1F] dark:text-[#F1F5F9] hover:bg-[#F0F4F9] dark:hover:bg-[#334155] flex items-center gap-3 cursor-pointer"
              >
                <svg className="w-4 h-4 text-[#5F6368] dark:text-[#94A3B8]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                  <path d="M12 11v6M9 14h6" strokeLinecap="round" />
                </svg>
                <span>{t.newFolder}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onCloseDrawer();
                  onCreateTextFile();
                }}
                className="w-full min-h-[44px] px-4 text-left text-sm text-[#1F1F1F] dark:text-[#F1F5F9] hover:bg-[#F0F4F9] dark:hover:bg-[#334155] flex items-center gap-3 cursor-pointer"
              >
                <svg className="w-4 h-4 text-[#5F6368] dark:text-[#94A3B8]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <path d="M14 2v6h6M12 18v-6M9 15h6" strokeLinecap="round" />
                </svg>
                <span>{t.newTextFile}</span>
              </button>
              <div className="my-1 border-t border-[#E5E9F0] dark:border-[#334155]" />
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onCloseDrawer();
                  onTriggerUploadFiles();
                }}
                className="w-full min-h-[44px] px-4 text-left text-sm text-[#1F1F1F] dark:text-[#F1F5F9] hover:bg-[#F0F4F9] dark:hover:bg-[#334155] flex items-center gap-3 cursor-pointer"
              >
                <svg className="w-4 h-4 text-[#5F6368] dark:text-[#94A3B8]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="17 8 12 3 7 8" />
                  <line x1="12" y1="3" x2="12" y2="15" />
                </svg>
                <span>{t.uploadFiles}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onCloseDrawer();
                  onTriggerUploadFolder();
                }}
                className="w-full min-h-[44px] px-4 text-left text-sm text-[#1F1F1F] dark:text-[#F1F5F9] hover:bg-[#F0F4F9] dark:hover:bg-[#334155] flex items-center gap-3 cursor-pointer"
              >
                <svg className="w-4 h-4 text-[#5F6368] dark:text-[#94A3B8]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                  <polyline points="15 13 12 10 9 13" />
                  <line x1="12" y1="10" x2="12" y2="17" />
                </svg>
                <span>{t.uploadFolder}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onCloseDrawer();
                  onTriggerUploadZip();
                }}
                className="w-full min-h-[44px] px-4 text-left text-sm text-[#1F1F1F] dark:text-[#F1F5F9] hover:bg-[#F0F4F9] dark:hover:bg-[#334155] flex items-center gap-3 cursor-pointer"
              >
                <svg className="w-4 h-4 text-[#5F6368] dark:text-[#94A3B8]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 8v13H3V8M1 3h22v5H1zM10 12h4" />
                </svg>
                <span>{t.importZip}</span>
              </button>
            </div>
          ) : null}
        </div>

        <nav aria-label="Main navigation" className="mt-4 space-y-0.5">
          <button
            type="button"
            onClick={() => {
              onSelectSection("drive");
              onCloseDrawer();
            }}
            className={navClass(activeSection === "drive" && currentPath === "")}
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor">
              <path d="M10 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z" />
            </svg>
            <span>{t.myDrive}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectSection("all");
              onCloseDrawer();
            }}
            className={navClass(activeSection === "all")}
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="3" width="7" height="7" rx="1" />
              <rect x="14" y="3" width="7" height="7" rx="1" />
              <rect x="3" y="14" width="7" height="7" rx="1" />
              <rect x="14" y="14" width="7" height="7" rx="1" />
            </svg>
            <span>{t.allFiles}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectSection("recent");
              onCloseDrawer();
            }}
            className={navClass(activeSection === "recent")}
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 3" strokeLinecap="round" />
            </svg>
            <span>{t.recent}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectSection("starred");
              onCloseDrawer();
            }}
            className={navClass(activeSection === "starred")}
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
            </svg>
            <span>{t.starred}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onCloseDrawer();
              onOpenVault();
            }}
            className={navClass(false)}
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="11" width="18" height="11" rx="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            <span>Encrypted Vault</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onCloseDrawer();
              onOpenDropzone();
            }}
            className={navClass(false)}
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" strokeLinecap="round" />
              <polyline points="17 8 12 3 7 8" strokeLinecap="round" />
              <line x1="12" y1="3" x2="12" y2="15" strokeLinecap="round" />
            </svg>
            <span>Upload Requests</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onCloseDrawer();
              onOpenDuplicates();
            }}
            className={navClass(false)}
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="9" y="9" width="13" height="13" rx="2" />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </svg>
            <span>{t.duplicatesTitle}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onCloseDrawer();
              onOpenServerStatus();
            }}
            className={navClass(false)}
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="2" y="3" width="20" height="8" rx="2" />
              <rect x="2" y="13" width="20" height="8" rx="2" />
              <circle cx="6" cy="7" r="1" fill="currentColor" />
              <circle cx="6" cy="17" r="1" fill="currentColor" />
            </svg>
            <span>{t.serverStatusTitle}</span>
          </button>
        </nav>

        <div className="mt-5 pt-3 border-t border-[#E5E9F0] dark:border-[#1E293B]">
          <p className="px-3 text-[11px] font-semibold text-[#5F6368] dark:text-[#94A3B8] mb-1.5">
            {t.categories}
          </p>
          <div className="space-y-0.5">
            {(
              [
                ["image", t.images],
                ["video", t.videos],
                ["document", t.documents],
                ["archive", t.archives],
              ] as Array<[FileTypeFilter, string]>
            ).map(([cat, label]) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  onSelectCategory(cat);
                  onCloseDrawer();
                }}
                className={navClass(
                  activeSection === "category" && activeCategory === cat
                )}
              >
                <span className="w-2 h-2 rounded-full bg-[#747775] shrink-0" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        {smartFilters.length > 0 || tags.length > 0 ? (
          <div className="mt-4 pt-3 border-t border-[#E5E9F0] dark:border-[#1E293B] space-y-2">
            {smartFilters.length > 0 ? (
              <div>
                <p className="px-3 text-[11px] font-semibold text-[#5F6368] dark:text-[#94A3B8] mb-1">
                  Smart Filters
                </p>
                <div className="space-y-0.5">
                  {smartFilters.map((sf) => (
                    <div key={sf.id} className="flex items-center group">
                      <button
                        type="button"
                        onClick={() => {
                          onApplySmartFilter(sf);
                          onCloseDrawer();
                        }}
                        className="flex-1 min-w-0 min-h-[34px] px-3 rounded-full text-left text-xs text-[#444746] dark:text-[#CBD5E1] hover:bg-[#E1E5EA]/70 dark:hover:bg-[#1E293B] truncate cursor-pointer"
                      >
                        ⚡ {sf.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSmartFilter(sf.id)}
                        aria-label={`Delete ${sf.name}`}
                        className="opacity-0 group-hover:opacity-100 px-2 text-xs text-[#747775] hover:text-[#B3261E] cursor-pointer"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {tags.length > 0 ? (
              <div>
                <p className="px-3 text-[11px] font-semibold text-[#5F6368] dark:text-[#94A3B8] mb-1.5">
                  Tags
                </p>
                <div className="px-3 flex flex-wrap gap-1.5">
                  {tags.map((tg) => {
                    const active = activeSection === "tag" && activeTag === tg.tag;
                    return (
                      <button
                        key={tg.tag}
                        type="button"
                        onClick={() => {
                          onSelectTag(tg.tag);
                          onCloseDrawer();
                        }}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer transition-colors ${
                          active
                            ? "bg-[#0B57D0] text-white"
                            : "bg-[#E9EEF6] dark:bg-[#1E293B] text-[#444746] dark:text-[#CBD5E1] hover:bg-[#D2E3FC] dark:hover:bg-[#334155]"
                        }`}
                      >
                        #{tg.tag} ({tg.count})
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="mt-4 pt-3 border-t border-[#E5E9F0] dark:border-[#1E293B]">
          <button
            type="button"
            onClick={() => setFoldersOpen((v) => !v)}
            className="w-full px-3 py-1 flex items-center justify-between text-[11px] font-semibold text-[#5F6368] dark:text-[#94A3B8] hover:text-[#1F1F1F] dark:hover:text-white cursor-pointer"
          >
            <span>{t.sidebarFolders}</span>
            <span>{foldersOpen ? "−" : "+"}</span>
          </button>
          {foldersOpen ? (
            <div className="mt-1 space-y-0.5 max-h-44 overflow-y-auto">
              {rootFolders.length === 0 ? (
                <p className="px-3 py-1.5 text-xs text-[#747775]">
                  {t.noFoldersYet}
                </p>
              ) : (
                rootFolders.map((folder) => {
                  const isFolderActive =
                    activeSection === "drive" &&
                    (currentPath === folder.path ||
                      currentPath.startsWith(folder.path + "/"));
                  return (
                    <button
                      key={folder.path}
                      type="button"
                      onClick={() => {
                        onSelectFolder(folder.path);
                        onCloseDrawer();
                      }}
                      className={navClass(isFolderActive)}
                    >
                      <svg className="w-4 h-4 shrink-0 text-[#5F6368]" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M10 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z" />
                      </svg>
                      <span className="truncate">{folder.name}</span>
                    </button>
                  );
                })
              )}
            </div>
          ) : null}
        </div>
      </div>

      <div className="mt-4 space-y-2">
        <StorageWidget quota={quota} t={t} />

        <div className="pt-2 border-t border-[#E5E9F0] dark:border-[#1E293B] space-y-0.5">
          <button
            type="button"
            onClick={() => {
              onSelectSection("trash");
              onCloseDrawer();
            }}
            className={navClass(activeSection === "trash")}
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6m5 0V4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v2" />
            </svg>
            <span>{t.trash}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onCloseDrawer();
              onLogout();
            }}
            className="w-full min-h-[40px] px-4 rounded-full flex items-center gap-3 text-sm text-[#B3261E] dark:text-[#F87171] hover:bg-[#FCE8E6] dark:hover:bg-[#7F1D1D]/30 transition-colors cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" strokeLinecap="round" strokeLinejoin="round" />
              <polyline points="16 17 21 12 16 7" strokeLinecap="round" strokeLinejoin="round" />
              <line x1="21" y1="12" x2="9" y2="12" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>{t.signOut}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0 bg-[#F7F9FC] dark:bg-[#0B1120]">
        {content}
      </aside>

      {drawerOpen ? (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={onCloseDrawer}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] h-full bg-[#F7F9FC] dark:bg-[#0B1120] shadow-xl z-50">
            <div className="flex items-center justify-between px-4 h-16">
              <span className="font-semibold text-base text-[#1F1F1F] dark:text-[#F1F5F9]">Storis</span>
              <button
                type="button"
                onClick={onCloseDrawer}
                aria-label={t.closeMenu}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-[#444746] dark:text-[#CBD5E1] hover:bg-[#E1E5EA] dark:hover:bg-[#1E293B] cursor-pointer"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
                </svg>
              </button>
            </div>
            <div className="h-[calc(100%-4rem)]">{content}</div>
          </aside>
        </div>
      ) : null}
    </>
  );
}
