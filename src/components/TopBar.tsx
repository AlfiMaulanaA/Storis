"use client";

import type { Locale, Messages } from "@/lib/i18n";

export function TopBar({
  searchQuery,
  onSearchChange,
  viewMode,
  onToggleViewMode,
  locale,
  onToggleLocale,
  theme,
  onToggleTheme,
  onOpenSettings,
  onOpenDrawer,
  onLogout,
  t,
}: {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  viewMode: "grid" | "list";
  onToggleViewMode: () => void;
  locale: Locale;
  onToggleLocale: () => void;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  onOpenDrawer: () => void;
  onLogout: () => void;
  t: Messages;
}) {
  return (
    <header className="h-16 bg-[#F7F9FC] dark:bg-[#0B1120] px-3 sm:px-5 flex items-center gap-2 sm:gap-3 sticky top-0 z-20">
      <button
        type="button"
        onClick={onOpenDrawer}
        aria-label={t.openMenu}
        className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-[#444746] dark:text-[#CBD5E1] hover:bg-[#E1E5EA] dark:hover:bg-[#1E293B] cursor-pointer"
      >
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 6h16M4 12h16M4 18h16" strokeLinecap="round" />
        </svg>
      </button>

      <div className="flex items-center gap-2.5 shrink-0 lg:w-56">
        <svg className="w-8 h-8 shrink-0" viewBox="0 0 36 36" fill="none">
          <rect width="36" height="36" rx="10" fill="#0B57D0" />
          <path
            d="M11 13.5C11 12.12 12.12 11 13.5 11H16.5L18.5 13H22.5C23.88 13 25 14.12 25 15.5V22.5C25 23.88 23.88 25 22.5 25H13.5C12.12 25 11 23.88 11 22.5V13.5Z"
            fill="white"
          />
        </svg>
        <span className="font-semibold text-lg text-[#1F1F1F] dark:text-[#F1F5F9] tracking-tight hidden sm:inline">
          Storis
        </span>
      </div>

      <div className="flex-1 max-w-2xl">
        <div className="relative flex items-center">
          <svg
            className="w-4 h-4 text-[#5F6368] dark:text-[#94A3B8] absolute left-4 pointer-events-none"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" strokeLinecap="round" />
          </svg>
          <label htmlFor="storis-search" className="sr-only">
            {t.searchPlaceholder}
          </label>
          <input
            id="storis-search"
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full h-11 pl-11 pr-4 rounded-full bg-[#E9EEF6] dark:bg-[#1E293B] text-sm text-[#1F1F1F] dark:text-[#F1F5F9] placeholder-[#5F6368] dark:placeholder-[#94A3B8] transition-all focus:bg-white dark:focus:bg-[#0F172A] focus:shadow-md focus:outline-none"
          />
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 ml-auto">
        <div
          className="inline-flex rounded-full border border-[#C4C7C5] dark:border-[#334155] bg-white dark:bg-[#1E293B] overflow-hidden"
          role="group"
          aria-label="View mode"
        >
          <button
            type="button"
            onClick={() => viewMode !== "list" && onToggleViewMode()}
            aria-label={t.listView}
            aria-pressed={viewMode === "list"}
            className={`min-w-[40px] h-9 px-2.5 flex items-center justify-center transition-colors cursor-pointer ${
              viewMode === "list"
                ? "bg-[#C2E7FF] dark:bg-[#1D4ED8] text-[#001D35] dark:text-white"
                : "text-[#444746] dark:text-[#CBD5E1] hover:bg-[#F0F4F9] dark:hover:bg-[#334155]"
            }`}
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" strokeLinecap="round" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => viewMode !== "grid" && onToggleViewMode()}
            aria-label={t.gridView}
            aria-pressed={viewMode === "grid"}
            className={`min-w-[40px] h-9 px-2.5 flex items-center justify-center border-l border-[#C4C7C5] dark:border-[#334155] transition-colors cursor-pointer ${
              viewMode === "grid"
                ? "bg-[#C2E7FF] dark:bg-[#1D4ED8] text-[#001D35] dark:text-white"
                : "text-[#444746] dark:text-[#CBD5E1] hover:bg-[#F0F4F9] dark:hover:bg-[#334155]"
            }`}
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="3" width="7" height="7" rx="1" />
              <rect x="14" y="3" width="7" height="7" rx="1" />
              <rect x="3" y="14" width="7" height="7" rx="1" />
              <rect x="14" y="14" width="7" height="7" rx="1" />
            </svg>
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          title={theme === "dark" ? "Light mode" : "Dark mode"}
          className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-full border border-[#C4C7C5] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-[#444746] dark:text-[#CBD5E1] hover:bg-[#F0F4F9] dark:hover:bg-[#334155] cursor-pointer"
        >
          {theme === "dark" ? (
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" strokeLinecap="round" />
            </svg>
          ) : (
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          )}
        </button>

        <button
          type="button"
          onClick={onToggleLocale}
          aria-label="Switch language"
          className="min-h-[36px] px-3 rounded-full border border-[#C4C7C5] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs font-semibold text-[#444746] dark:text-[#CBD5E1] hover:bg-[#F0F4F9] dark:hover:bg-[#334155] cursor-pointer"
        >
          {locale === "en" ? "EN" : "ID"}
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label={t.settings}
          title={t.settings}
          className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-[#444746] dark:text-[#CBD5E1] hover:bg-[#E1E5EA] dark:hover:bg-[#1E293B] transition-colors cursor-pointer"
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.02 1.4 1.11H21a2 2 0 1 1 0 4h-.09c-.63.09-1.14.51-1.51 1.11z" />
          </svg>
        </button>

        <button
          type="button"
          onClick={onLogout}
          className="min-h-[40px] px-3.5 rounded-full text-sm font-medium text-[#444746] dark:text-[#CBD5E1] hover:bg-[#E1E5EA] dark:hover:bg-[#1E293B] transition-colors cursor-pointer"
        >
          {t.signOut}
        </button>
      </div>
    </header>
  );
}
