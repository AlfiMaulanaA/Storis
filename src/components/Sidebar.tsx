"use client";

import { useEffect, useRef, useState } from "react";
import { StorageWidget, type QuotaInfo } from "@/components/StorageWidget";

export type NavSection = "drive" | "trash";

export function Sidebar({
  activeSection,
  onSelectSection,
  quota,
  drawerOpen,
  onCloseDrawer,
  onCreateFolder,
  onTriggerUploadFiles,
  onTriggerUploadZip,
}: {
  activeSection: NavSection;
  onSelectSection: (s: NavSection) => void;
  quota: QuotaInfo | null;
  drawerOpen: boolean;
  onCloseDrawer: () => void;
  onCreateFolder: () => void;
  onTriggerUploadFiles: () => void;
  onTriggerUploadZip: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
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

  const content = (
    <div className="h-full flex flex-col justify-between p-4 bg-white">
      <div>
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            className="w-full min-h-[44px] px-4 rounded-lg bg-[#1A73E8] text-white text-sm font-medium hover:bg-[#1557B0] flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>+ Baru</span>
          </button>

          {menuOpen ? (
            <div className="absolute left-0 right-0 mt-2 bg-white border border-[#E2E8F0] rounded-lg shadow-lg py-1 z-30">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onCreateFolder();
                }}
                className="w-full min-h-[44px] px-3 text-left text-sm text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
              >
                Folder Baru
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onTriggerUploadFiles();
                }}
                className="w-full min-h-[44px] px-3 text-left text-sm text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
              >
                Upload File
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onTriggerUploadZip();
                }}
                className="w-full min-h-[44px] px-3 text-left text-sm text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
              >
                Import & Ekstrak ZIP
              </button>
            </div>
          ) : null}
        </div>

        <nav aria-label="Menu utama" className="mt-5 space-y-1">
          <button
            type="button"
            onClick={() => {
              onSelectSection("drive");
              onCloseDrawer();
            }}
            className={`w-full min-h-[44px] px-3 rounded-lg text-left text-sm flex items-center gap-2.5 cursor-pointer ${
              activeSection === "drive"
                ? "bg-[#EFF6FF] text-[#1A73E8] font-semibold border-l-4 border-[#1A73E8]"
                : "text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
            }`}
          >
            <span>Drive Saya</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectSection("trash");
              onCloseDrawer();
            }}
            className={`w-full min-h-[44px] px-3 rounded-lg text-left text-sm flex items-center gap-2.5 cursor-pointer ${
              activeSection === "trash"
                ? "bg-[#EFF6FF] text-[#1A73E8] font-semibold border-l-4 border-[#1A73E8]"
                : "text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
            }`}
          >
            <span>Trash</span>
          </button>
        </nav>
      </div>

      <StorageWidget quota={quota} />
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0 border-r border-[#E2E8F0] bg-white min-h-[calc(100vh-4rem)]">
        {content}
      </aside>

      {drawerOpen ? (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-black/30"
            onClick={onCloseDrawer}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] h-full bg-white border-r border-[#E2E8F0] shadow-xl z-50">
            <div className="flex items-center justify-between px-4 h-14 border-b border-[#E2E8F0]">
              <span className="font-semibold text-sm text-[#0F172A]">Menu Storis</span>
              <button
                type="button"
                onClick={onCloseDrawer}
                aria-label="Tutup menu"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#475569] hover:text-[#0F172A] cursor-pointer"
              >
                Tutup
              </button>
            </div>
            <div className="h-[calc(100%-3.5rem)]">{content}</div>
          </aside>
        </div>
      ) : null}
    </>
  );
}
