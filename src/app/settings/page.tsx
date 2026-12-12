"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DICT, type Locale } from "@/lib/i18n";
import { formatBytes, formatDate } from "@/lib/format";
import { copyToClipboard } from "@/lib/clipboard";
import type { UploadRequestRecord } from "@/lib/dropzone-service";
import { DonutChart } from "@/components/DonutChart";
import type { QuotaInfo } from "@/components/StorageWidget";

interface StatusResponse {
  health: {
    hostname: string;
    platform: string;
    uptimeSeconds: number;
    loadAvg: number[];
    totalMemBytes: number;
    freeMemBytes: number;
  };
  breakdown: {
    categories: Record<string, number>;
    trashBytes: number;
  };
  logs: Array<{
    id: number;
    action: string;
    target: string;
    detail: string | null;
    createdAt: number;
  }>;
}

function formatUptime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return `${h}h ${m}m`;
}

export default function SettingsPage() {
  const router = useRouter();
  const [locale, setLocale] = useState<Locale>("en");
  const [theme, setTheme] = useState<"light" | "dark">("light");

  // Quota & Retention
  const [quotaPercent, setQuotaPercent] = useState(100);
  const [trashRetentionDays, setTrashRetentionDays] = useState(0);
  const [quotaMsg, setQuotaMsg] = useState("");
  const [quotaErr, setQuotaErr] = useState("");

  // Password
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passMsg, setPassMsg] = useState("");
  const [passErr, setPassErr] = useState("");
  const [showCurPass, setShowCurPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [webdavCopied, setWebdavCopied] = useState(false);

  // Upload Requests (Dropzone)
  const [requests, setRequests] = useState<UploadRequestRecord[]>([]);
  const [dropTitle, setDropTitle] = useState("Upload Files");
  const [dropDir, setDropDir] = useState("");
  const [dropTtl, setDropTtl] = useState(86400 * 7);
  const [dropPin, setDropPin] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Server Status
  const [statusData, setStatusData] = useState<StatusResponse | null>(null);
  const [quotaInfo, setQuotaInfo] = useState<QuotaInfo | null>(null);

  useEffect(() => {
    const savedLocale = window.localStorage.getItem("storis_locale");
    if (savedLocale === "en" || savedLocale === "id") setLocale(savedLocale);
    const savedTheme = window.localStorage.getItem("storis_theme");
    if (savedTheme === "dark" || savedTheme === "light") {
      setTheme(savedTheme);
      document.documentElement.classList.toggle("dark", savedTheme === "dark");
    }
  }, []);

  const t = DICT[locale];

  const loadAll = useCallback(async () => {
    const [settingsRes, quotaRes, dropRes, statusRes] = await Promise.all([
      fetch("/api/settings"),
      fetch("/api/quota"),
      fetch("/api/drop"),
      fetch("/api/server/status"),
    ]);

    if (settingsRes.status === 401) {
      router.push("/login");
      return;
    }

    if (settingsRes.ok) {
      const s = (await settingsRes.json()) as { trashRetentionDays?: number };
      if (typeof s.trashRetentionDays === "number") {
        setTrashRetentionDays(s.trashRetentionDays);
      }
    }
    if (quotaRes.ok) {
      const q = (await quotaRes.json()) as QuotaInfo;
      setQuotaInfo(q);
      if (typeof q.maxPercent === "number") setQuotaPercent(q.maxPercent);
    }
    if (dropRes.ok) {
      const d = (await dropRes.json()) as { requests?: UploadRequestRecord[] };
      setRequests(d.requests || []);
    }
    if (statusRes.ok) {
      setStatusData((await statusRes.json()) as StatusResponse);
    }
  }, [router]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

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

  async function handleSaveQuota(e: React.FormEvent) {
    e.preventDefault();
    setQuotaMsg("");
    setQuotaErr("");
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quotaPercent, trashRetentionDays }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setQuotaErr(data.error || "Failed to update storage limit");
      return;
    }
    setQuotaMsg(t.quotaSaved);
  }

  async function handleUpdatePassword(e: React.FormEvent) {
    e.preventDefault();
    setPassMsg("");
    setPassErr("");
    if (newPassword !== confirmPassword) {
      setPassErr(t.passwordMismatch);
      return;
    }
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setPassErr(data.error || "Failed to update password");
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPassMsg(t.passwordSaved);
  }

  async function handleCreateDropzone(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/drop", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetDir: dropDir,
        title: dropTitle,
        ttlSeconds: dropTtl,
        pin: dropPin,
      }),
    });
    if (res.ok) {
      setDropPin("");
      const dRes = await fetch("/api/drop");
      if (dRes.ok) {
        const d = (await dRes.json()) as { requests?: UploadRequestRecord[] };
        setRequests(d.requests || []);
      }
    }
  }

  async function handleRevokeDropzone(id: string) {
    await fetch(`/api/drop?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    setRequests((prev) => prev.filter((r) => r.id !== id));
  }

  async function handleCopyDropzone(id: string) {
    const url = `${window.location.origin}/drop/${id}`;
    const ok = await copyToClipboard(url);
    if (ok) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  }

  const usedMem = statusData
    ? statusData.health.totalMemBytes - statusData.health.freeMemBytes
    : 0;

  return (
    <div className="min-h-screen bg-[#F7F9FC] dark:bg-[#0B1120] text-[#1F1F1F] dark:text-[#F1F5F9]">
      <header className="h-16 bg-[#F7F9FC] dark:bg-[#0B1120] border-b border-[#E5E9F0] dark:border-[#1E293B] px-4 sm:px-6 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="min-h-[38px] px-3.5 rounded-full border border-[#C4C7C5] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs font-medium text-[#1F1F1F] dark:text-[#F1F5F9] inline-flex items-center gap-2 hover:bg-[#F0F4F9] dark:hover:bg-[#334155]"
          >
            <span>←</span>
            <span>{t.myDrive}</span>
          </Link>
          <h1 className="text-lg font-semibold tracking-tight">{t.settings}</h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            title={theme === "dark" ? "Light mode" : "Dark mode"}
            className="w-9 h-9 rounded-full border border-[#C4C7C5] dark:border-[#334155] bg-white dark:bg-[#1E293B] flex items-center justify-center text-[#444746] dark:text-[#CBD5E1] hover:bg-[#F0F4F9] dark:hover:bg-[#334155] cursor-pointer"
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
            onClick={toggleLocale}
            className="min-h-[36px] px-3 rounded-full border border-[#C4C7C5] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs font-semibold text-[#444746] dark:text-[#CBD5E1] hover:bg-[#F0F4F9] dark:hover:bg-[#334155] cursor-pointer"
          >
            {locale === "en" ? "EN" : "ID"}
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Storage Quota & Trash Retention */}
          <section className="bg-white dark:bg-[#111827] border border-[#E5E9F0] dark:border-[#1E293B] rounded-2xl p-6">
            <h2 className="text-base font-semibold">{t.quotaCapTitle}</h2>
            <p className="text-xs text-[#5F6368] dark:text-[#94A3B8] mt-1">
              {t.quotaCapDesc}
            </p>

            <form onSubmit={handleSaveQuota} className="mt-4 space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <label htmlFor="quota-percent" className="text-xs font-medium text-[#444746] dark:text-[#CBD5E1]">
                  {t.quotaCapLabel}
                </label>
                <input
                  id="quota-percent"
                  type="number"
                  min={1}
                  max={100}
                  value={quotaPercent}
                  onChange={(e) => setQuotaPercent(Number(e.target.value))}
                  className="w-24 min-h-[40px] px-3 rounded-xl border border-[#747775] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-sm tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setQuotaPercent(80)}
                  className="min-h-[36px] px-3 rounded-full bg-[#F0F4F9] dark:bg-[#1E293B] text-xs font-medium hover:bg-[#E1E5EA] dark:hover:bg-[#334155] cursor-pointer"
                >
                  80%
                </button>
                <button
                  type="button"
                  onClick={() => setQuotaPercent(100)}
                  className="min-h-[36px] px-3 rounded-full bg-[#F0F4F9] dark:bg-[#1E293B] text-xs font-medium hover:bg-[#E1E5EA] dark:hover:bg-[#334155] cursor-pointer"
                >
                  100%
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E5E9F0] dark:border-[#1E293B]">
                <div>
                  <h3 className="text-xs font-medium">{t.trashRetentionTitle}</h3>
                  <p className="text-[11px] text-[#5F6368] dark:text-[#94A3B8]">
                    {t.trashRetentionDesc}
                  </p>
                </div>
                <select
                  value={trashRetentionDays}
                  onChange={(e) => setTrashRetentionDays(Number(e.target.value))}
                  className="h-9 px-3 rounded-xl border border-[#747775] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs"
                >
                  <option value={0}>{t.retentionNever}</option>
                  <option value={7}>{t.retentionDays(7)}</option>
                  <option value={14}>{t.retentionDays(14)}</option>
                  <option value={30}>{t.retentionDays(30)}</option>
                  <option value={90}>{t.retentionDays(90)}</option>
                </select>
              </div>

              {quotaErr ? <p className="text-xs text-[#B3261E] dark:text-[#F87171]">{quotaErr}</p> : null}
              {quotaMsg ? <p className="text-xs text-[#137333] dark:text-[#4ADE80]">{quotaMsg}</p> : null}

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="min-h-[40px] px-5 rounded-full bg-[#0B57D0] dark:bg-[#2563EB] text-white text-xs font-medium hover:bg-[#0842A0] cursor-pointer"
                >
                  {t.saveQuotaBtn}
                </button>
              </div>
            </form>
          </section>

          {/* Owner Password */}
          <section className="bg-white dark:bg-[#111827] border border-[#E5E9F0] dark:border-[#1E293B] rounded-2xl p-6">
            <h2 className="text-base font-semibold">{t.changePasswordTitle}</h2>
            <form onSubmit={handleUpdatePassword} className="mt-4 space-y-3">
              <div>
                <label htmlFor="cur-pass" className="block text-xs font-medium text-[#444746] dark:text-[#CBD5E1] mb-1">
                  {t.currentPasswordLabel}
                </label>
                <div className="relative">
                  <input
                    id="cur-pass"
                    type={showCurPass ? "text" : "password"}
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full min-h-[40px] pl-3 pr-16 rounded-xl border border-[#747775] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurPass((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 px-2 py-1 text-xs font-medium text-[#5F6368] dark:text-[#94A3B8] hover:text-[#1F1F1F] dark:hover:text-[#F1F5F9] cursor-pointer"
                  >
                    {showCurPass ? t.hidePassword : t.showPassword}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="new-pass" className="block text-xs font-medium text-[#444746] dark:text-[#CBD5E1] mb-1">
                    {t.newPasswordLabel}
                  </label>
                  <div className="relative">
                    <input
                      id="new-pass"
                      type={showNewPass ? "text" : "password"}
                      required
                      minLength={4}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full min-h-[40px] pl-3 pr-16 rounded-xl border border-[#747775] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPass((v) => !v)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 px-2 py-1 text-xs font-medium text-[#5F6368] dark:text-[#94A3B8] hover:text-[#1F1F1F] dark:hover:text-[#F1F5F9] cursor-pointer"
                    >
                      {showNewPass ? t.hidePassword : t.showPassword}
                    </button>
                  </div>
                </div>
                <div>
                  <label htmlFor="confirm-pass" className="block text-xs font-medium text-[#444746] dark:text-[#CBD5E1] mb-1">
                    {t.confirmPasswordLabel}
                  </label>
                  <div className="relative">
                    <input
                      id="confirm-pass"
                      type={showConfirmPass ? "text" : "password"}
                      required
                      minLength={4}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full min-h-[40px] pl-3 pr-16 rounded-xl border border-[#747775] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPass((v) => !v)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 px-2 py-1 text-xs font-medium text-[#5F6368] dark:text-[#94A3B8] hover:text-[#1F1F1F] dark:hover:text-[#F1F5F9] cursor-pointer"
                    >
                      {showConfirmPass ? t.hidePassword : t.showPassword}
                    </button>
                  </div>
                </div>
              </div>

              {passErr ? <p className="text-xs text-[#B3261E] dark:text-[#F87171]">{passErr}</p> : null}
              {passMsg ? <p className="text-xs text-[#137333] dark:text-[#4ADE80]">{passMsg}</p> : null}

              <div className="pt-1 flex justify-end">
                <button
                  type="submit"
                  className="min-h-[40px] px-5 rounded-full bg-[#0B57D0] dark:bg-[#2563EB] text-white text-xs font-medium hover:bg-[#0842A0] cursor-pointer"
                >
                  {t.updatePasswordBtn}
                </button>
              </div>
            </form>
          </section>
        </div>

        {/* Upload Requests (Dropzone) with detailed explanation */}
        <section className="bg-white dark:bg-[#111827] border border-[#E5E9F0] dark:border-[#1E293B] rounded-2xl p-6">
          <h2 className="text-base font-semibold">
            {locale === "id"
              ? "Upload Requests (Tautan Dropzone)"
              : "Upload Requests (Dropzone Links)"}
          </h2>
          <div className="mt-2 p-3.5 rounded-xl bg-[#E8F0FE]/60 dark:bg-[#1E3A8A]/25 border border-[#C2E7FF] dark:border-[#1E3A8A] text-xs text-[#1F1F1F] dark:text-[#E2E8F0] leading-relaxed">
            {locale === "id"
              ? "Apa itu Upload Request (Dropzone)? Fitur ini membuat tautan khusus untuk menerima file dari orang lain di jaringan lokal (LAN) langsung ke satu folder tujuan—tanpa memberi akses untuk melihat atau membuka isi Drive Anda yang lain. Anda bisa memasang PIN dan batas waktu, dan file bernama sama akan otomatis diberi nomor urut agar tidak menimpa file yang sudah ada."
              : "What is an Upload Request (Dropzone)? It generates a private upload link for a single target folder so friends, family, or teammates on your local network can send files directly to your NAS without seeing or browsing any other files in your Drive. You can set an optional PIN and expiry, and filename collisions are automatically renamed."}
          </div>

          <form onSubmit={handleCreateDropzone} className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#444746] dark:text-[#CBD5E1] mb-1">
                {locale === "id" ? "Judul Dropzone" : "Dropzone Title"}
              </label>
              <input
                type="text"
                required
                value={dropTitle}
                onChange={(e) => setDropTitle(e.target.value)}
                className="w-full min-h-[38px] px-3 rounded-xl border border-[#747775] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#444746] dark:text-[#CBD5E1] mb-1">
                {locale === "id" ? "Folder Tujuan (relatif)" : "Target Folder (relative)"}
              </label>
              <input
                type="text"
                value={dropDir}
                onChange={(e) => setDropDir(e.target.value)}
                placeholder="e.g. Inbox or Photos/Event"
                className="w-full min-h-[38px] px-3 rounded-xl border border-[#747775] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#444746] dark:text-[#CBD5E1] mb-1">
                {locale === "id" ? "Masa Berlaku" : "Expires In"}
              </label>
              <select
                value={dropTtl}
                onChange={(e) => setDropTtl(Number(e.target.value))}
                className="w-full min-h-[38px] px-3 rounded-xl border border-[#747775] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs"
              >
                <option value={3600}>1 hour</option>
                <option value={86400}>24 hours</option>
                <option value={604800}>7 days</option>
                <option value={2592000}>30 days</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#444746] dark:text-[#CBD5E1] mb-1">
                {locale === "id" ? "PIN Opsional" : "Optional PIN"}
              </label>
              <input
                type="password"
                value={dropPin}
                onChange={(e) => setDropPin(e.target.value)}
                placeholder={locale === "id" ? "Kosongkan jika tanpa PIN" : "Optional"}
                className="w-full min-h-[38px] px-3 rounded-xl border border-[#747775] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
              <button
                type="submit"
                className="min-h-[38px] px-5 rounded-full bg-[#0B57D0] dark:bg-[#2563EB] text-white text-xs font-medium hover:bg-[#0842A0] cursor-pointer"
              >
                {locale === "id" ? "Buat Tautan Dropzone" : "Create Dropzone Link"}
              </button>
            </div>
          </form>

          <div className="mt-4 space-y-2">
            {requests.length === 0 ? (
              <p className="text-xs text-[#5F6368] dark:text-[#94A3B8]">
                {locale === "id"
                  ? "Belum ada tautan Upload Request yang aktif."
                  : "No active upload request links."}
              </p>
            ) : (
              requests.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[#F7F9FC] dark:bg-[#1E293B] border border-[#E5E9F0] dark:border-[#334155]"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate flex items-center gap-1.5">
                      <span>{r.title}</span>
                      {r.hasPin ? (
                        <svg className="w-3.5 h-3.5 text-[#5F6368] dark:text-[#94A3B8] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <rect x="3" y="11" width="18" height="11" rx="2" />
                          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                        </svg>
                      ) : null}
                    </p>
                    <p className="text-[11px] text-[#5F6368] dark:text-[#94A3B8] truncate">
                      /{r.targetDir || "My Drive"} · {r.uploadCount} file(s) · Expires {formatDate(r.expiresAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleCopyDropzone(r.id)}
                      className="min-h-[32px] px-3 rounded-full bg-white dark:bg-[#0F172A] border border-[#E5E9F0] dark:border-[#334155] text-xs font-medium text-[#0B57D0] dark:text-[#60A5FA] cursor-pointer"
                    >
                      {copiedId === r.id
                        ? locale === "id"
                          ? "Tersalin"
                          : "Copied"
                        : locale === "id"
                          ? "Salin Tautan"
                          : "Copy Link"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRevokeDropzone(r.id)}
                      className="min-h-[32px] px-2.5 rounded-full text-xs font-medium text-[#B3261E] dark:text-[#F87171] hover:bg-[#FCE8E6] dark:hover:bg-[#7F1D1D]/40 cursor-pointer"
                    >
                      {locale === "id" ? "Cabut" : "Revoke"}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Server Status & Activity Logs */}
        <section className="bg-white dark:bg-[#111827] border border-[#E5E9F0] dark:border-[#1E293B] rounded-2xl p-6">
          <h2 className="text-base font-semibold">{t.serverStatusTitle}</h2>
          <p className="text-xs text-[#5F6368] dark:text-[#94A3B8] mt-1">
            {locale === "id"
              ? "Memantau kesehatan host/container NAS, distribusi penggunaan disk per kategori file, dan riwayat aktivitas terbaru."
              : "Live NAS host/container health metrics, storage breakdown by file category, and recent audit activity."}
          </p>

          {!statusData ? (
            <p className="py-6 text-sm text-[#5F6368] dark:text-[#94A3B8]">
              {t.loadingStorage}
            </p>
          ) : (
            <div className="mt-4 space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl bg-[#F7F9FC] dark:bg-[#1E293B] p-3">
                  <p className="text-[11px] text-[#5F6368] dark:text-[#94A3B8]">{t.hostLabel}</p>
                  <p className="mt-1 text-xs font-semibold truncate">{statusData.health.hostname}</p>
                  <p className="text-[11px] text-[#747775] dark:text-[#94A3B8]">{statusData.health.platform}</p>
                </div>
                <div className="rounded-xl bg-[#F7F9FC] dark:bg-[#1E293B] p-3">
                  <p className="text-[11px] text-[#5F6368] dark:text-[#94A3B8]">{t.memoryLabel}</p>
                  <p className="mt-1 text-xs font-semibold tabular-nums">
                    {formatBytes(usedMem)} / {formatBytes(statusData.health.totalMemBytes)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F7F9FC] dark:bg-[#1E293B] p-3">
                  <p className="text-[11px] text-[#5F6368] dark:text-[#94A3B8]">{t.loadLabel}</p>
                  <p className="mt-1 text-xs font-semibold tabular-nums">
                    {statusData.health.loadAvg.join(" · ")}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F7F9FC] dark:bg-[#1E293B] p-3">
                  <p className="text-[11px] text-[#5F6368] dark:text-[#94A3B8]">{t.uptimeLabel}</p>
                  <p className="mt-1 text-xs font-semibold tabular-nums">
                    {formatUptime(statusData.health.uptimeSeconds)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <DonutChart
                  title={locale === "id" ? "Kapasitas Disk (Kuota)" : "Disk Quota Usage"}
                  centerValue={
                    quotaInfo
                      ? `${Math.round(
                          (quotaInfo.usedBytes /
                            Math.max(1, quotaInfo.maxAllowedBytes)) *
                            100
                        )}%`
                      : "—"
                  }
                  centerLabel={locale === "id" ? "Terpakai" : "Used"}
                  segments={
                    quotaInfo
                      ? [
                          {
                            label: locale === "id" ? "Terpakai" : "Used",
                            value: quotaInfo.usedBytes,
                            displayValue: formatBytes(quotaInfo.usedBytes),
                            color: "#0B57D0",
                          },
                          {
                            label: locale === "id" ? "Tersedia" : "Available",
                            value: quotaInfo.remainingQuotaBytes,
                            displayValue: formatBytes(quotaInfo.remainingQuotaBytes),
                            color: "#22C55E",
                          },
                        ]
                      : []
                  }
                />

                <DonutChart
                  title={t.storageBreakdownTitle}
                  centerValue={formatBytes(
                    (statusData.breakdown.categories.image || 0) +
                      (statusData.breakdown.categories.video || 0) +
                      (statusData.breakdown.categories.document || 0) +
                      (statusData.breakdown.categories.archive || 0) +
                      (statusData.breakdown.categories.audio || 0) +
                      (statusData.breakdown.categories.other || 0) +
                      (statusData.breakdown.trashBytes || 0)
                  )}
                  centerLabel={locale === "id" ? "Total Data" : "Total Data"}
                  segments={[
                    {
                      label: t.images,
                      value: statusData.breakdown.categories.image || 0,
                      displayValue: formatBytes(
                        statusData.breakdown.categories.image || 0
                      ),
                      color: "#EF4444",
                    },
                    {
                      label: t.videos,
                      value: statusData.breakdown.categories.video || 0,
                      displayValue: formatBytes(
                        statusData.breakdown.categories.video || 0
                      ),
                      color: "#F59E0B",
                    },
                    {
                      label: t.documents,
                      value: statusData.breakdown.categories.document || 0,
                      displayValue: formatBytes(
                        statusData.breakdown.categories.document || 0
                      ),
                      color: "#3B82F6",
                    },
                    {
                      label: t.archives,
                      value: statusData.breakdown.categories.archive || 0,
                      displayValue: formatBytes(
                        statusData.breakdown.categories.archive || 0
                      ),
                      color: "#8B5CF6",
                    },
                    {
                      label: t.audio,
                      value: statusData.breakdown.categories.audio || 0,
                      displayValue: formatBytes(
                        statusData.breakdown.categories.audio || 0
                      ),
                      color: "#06B6D4",
                    },
                    {
                      label: "Other",
                      value: statusData.breakdown.categories.other || 0,
                      displayValue: formatBytes(
                        statusData.breakdown.categories.other || 0
                      ),
                      color: "#64748B",
                    },
                    {
                      label: t.trash,
                      value: statusData.breakdown.trashBytes || 0,
                      displayValue: formatBytes(
                        statusData.breakdown.trashBytes || 0
                      ),
                      color: "#EC4899",
                    },
                  ]}
                />

                <DonutChart
                  title={t.memoryLabel}
                  centerValue={`${Math.round(
                    (usedMem / Math.max(1, statusData.health.totalMemBytes)) *
                      100
                  )}%`}
                  centerLabel={locale === "id" ? "RAM Terpakai" : "RAM Used"}
                  segments={[
                    {
                      label: locale === "id" ? "Terpakai" : "Used",
                      value: usedMem,
                      displayValue: formatBytes(usedMem),
                      color: "#6366F1",
                    },
                    {
                      label: locale === "id" ? "Bebas" : "Free",
                      value: statusData.health.freeMemBytes,
                      displayValue: formatBytes(statusData.health.freeMemBytes),
                      color: "#14B8A6",
                    },
                  ]}
                />
              </div>

              <div>
                <h3 className="text-xs font-semibold text-[#444746] dark:text-[#CBD5E1] mb-2">
                  {t.recentActivityTitle}
                </h3>
                {statusData.logs.length === 0 ? (
                  <p className="text-xs text-[#5F6368] dark:text-[#94A3B8]">{t.noActivityYet}</p>
                ) : (
                  <div className="border border-[#E5E9F0] dark:border-[#1E293B] rounded-xl overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#F7F9FC] dark:bg-[#1E293B] border-b border-[#E5E9F0] dark:border-[#334155] text-[#444746] dark:text-[#94A3B8]">
                        <tr>
                          <th className="py-2 px-3 font-medium">Action</th>
                          <th className="py-2 px-3 font-medium">Target</th>
                          <th className="py-2 px-3 font-medium">Time</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E9F0] dark:divide-[#1E293B]">
                        {statusData.logs.map((log) => (
                          <tr key={log.id}>
                            <td className="py-2 px-3 font-medium">{log.action}</td>
                            <td className="py-2 px-3 text-[#5F6368] dark:text-[#94A3B8] truncate max-w-xs">
                              {log.target}
                              {log.detail ? ` (${log.detail})` : ""}
                            </td>
                            <td className="py-2 px-3 text-[#5F6368] dark:text-[#94A3B8] tabular-nums">
                              {formatDate(log.createdAt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* WebDAV */}
        <section className="bg-white dark:bg-[#111827] border border-[#E5E9F0] dark:border-[#1E293B] rounded-2xl p-6">
          <h2 className="text-base font-semibold">{t.webdavTitle}</h2>
          <p className="text-xs text-[#5F6368] dark:text-[#94A3B8] mt-1">
            {t.webdavDesc}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <code className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-[#F7F9FC] dark:bg-[#1E293B] border border-[#E5E9F0] dark:border-[#334155] text-xs font-mono break-all">
              {typeof window !== "undefined"
                ? `${window.location.origin}/api/webdav`
                : "/api/webdav"}
            </code>
            <button
              type="button"
              onClick={async () => {
                const url =
                  typeof window !== "undefined"
                    ? `${window.location.origin}/api/webdav`
                    : "/api/webdav";
                const ok = await copyToClipboard(url);
                if (ok) {
                  setWebdavCopied(true);
                  setTimeout(() => setWebdavCopied(false), 2000);
                }
              }}
              className="min-h-[38px] px-4 rounded-full bg-[#0B57D0] dark:bg-[#2563EB] text-white text-xs font-medium hover:bg-[#0842A0] shrink-0 cursor-pointer"
            >
              {webdavCopied
                ? locale === "id"
                  ? "Tersalin"
                  : "Copied"
                : locale === "id"
                  ? "Salin URL"
                  : "Copy URL"}
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
