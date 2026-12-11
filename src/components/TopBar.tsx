"use client";

export function TopBar({
  searchQuery,
  onSearchChange,
  viewMode,
  onToggleViewMode,
  onOpenDrawer,
  onLogout,
}: {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  viewMode: "grid" | "list";
  onToggleViewMode: () => void;
  onOpenDrawer: () => void;
  onLogout: () => void;
}) {
  return (
    <header className="h-16 bg-white border-b border-[#E2E8F0] px-3 sm:px-5 flex items-center gap-3 sticky top-0 z-20">
      <button
        type="button"
        onClick={onOpenDrawer}
        aria-label="Buka menu navigasi"
        className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg border border-[#E2E8F0] text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
      >
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 6h16M4 12h16M4 18h16" strokeLinecap="round" />
        </svg>
      </button>

      <div className="flex items-center gap-2 shrink-0">
        <div className="w-8 h-8 rounded-lg bg-[#1A73E8] text-white flex items-center justify-center font-semibold text-sm">
          S
        </div>
        <span className="font-semibold text-base text-[#0F172A] hidden sm:inline">
          Storis
        </span>
      </div>

      <div className="flex-1 max-w-xl mx-auto">
        <label htmlFor="storis-search" className="sr-only">
          Cari file atau folder
        </label>
        <input
          id="storis-search"
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Cari di Storis..."
          className="w-full min-h-[44px] px-3.5 rounded-lg bg-[#F1F5F9] border border-transparent text-sm text-[#0F172A] placeholder-[#64748B] focus:bg-white focus:border-[#1A73E8] focus:outline-none"
        />
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onToggleViewMode}
          aria-label={viewMode === "grid" ? "Ubah ke tampilan daftar" : "Ubah ke tampilan grid"}
          className="min-w-[44px] min-h-[44px] px-3 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0F172A] hover:bg-[#F8FAFC] flex items-center gap-1.5 cursor-pointer"
        >
          {viewMode === "grid" ? "List" : "Grid"}
        </button>

        <button
          type="button"
          onClick={onLogout}
          className="min-h-[44px] px-3 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
        >
          Keluar
        </button>
      </div>
    </header>
  );
}
