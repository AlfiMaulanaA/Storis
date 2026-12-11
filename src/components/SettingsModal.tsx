"use client";

import { useEffect, useState } from "react";
import type { Messages } from "@/lib/i18n";

export function SettingsModal({
  open,
  initialQuotaPercent,
  onSavedQuota,
  onClose,
  t,
}: {
  open: boolean;
  initialQuotaPercent: number;
  onSavedQuota: () => Promise<void>;
  onClose: () => void;
  t: Messages;
}) {
  const [quotaPercent, setQuotaPercent] = useState(initialQuotaPercent);
  const [trashRetentionDays, setTrashRetentionDays] = useState(0);
  const [quotaMsg, setQuotaMsg] = useState("");
  const [quotaErr, setQuotaErr] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passMsg, setPassMsg] = useState("");
  const [passErr, setPassErr] = useState("");

  useEffect(() => {
    if (!open) return;
    setQuotaPercent(initialQuotaPercent);
    setQuotaMsg("");
    setQuotaErr("");
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPassMsg("");
    setPassErr("");
    fetch("/api/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { trashRetentionDays?: number } | null) => {
        if (data && typeof data.trashRetentionDays === "number") {
          setTrashRetentionDays(data.trashRetentionDays);
        }
      })
      .catch(() => {});
  }, [open, initialQuotaPercent]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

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
    await onSavedQuota();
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

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.settings}
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white dark:bg-[#111827] border border-transparent dark:border-[#1E293B] rounded-2xl shadow-2xl p-6 relative z-[101]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 border-b border-[#E5E9F0] dark:border-[#1E293B]">
          <h2 className="text-lg font-semibold text-[#1F1F1F] dark:text-[#F1F5F9]">{t.settings}</h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] px-3 rounded-full text-sm font-medium text-[#444746] dark:text-[#CBD5E1] hover:bg-[#F0F4F9] dark:hover:bg-[#1E293B] cursor-pointer"
          >
            {t.close}
          </button>
        </div>

        <form onSubmit={handleSaveQuota} className="mt-5 space-y-3 pb-6 border-b border-[#E5E9F0] dark:border-[#1E293B]">
          <div>
            <h3 className="text-sm font-medium text-[#1F1F1F] dark:text-[#F1F5F9]">{t.quotaCapTitle}</h3>
            <p className="text-xs text-[#5F6368] dark:text-[#94A3B8] mt-0.5">{t.quotaCapDesc}</p>
          </div>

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
              className="w-24 min-h-[42px] px-3 rounded-xl border border-[#747775] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-sm text-[#1F1F1F] dark:text-[#F1F5F9] tabular-nums focus:outline-none focus:border-[#0B57D0] dark:focus:border-[#60A5FA]"
            />
            <button
              type="button"
              onClick={() => setQuotaPercent(80)}
              className="min-h-[36px] px-3 rounded-full bg-[#F0F4F9] dark:bg-[#1E293B] text-xs font-medium text-[#1F1F1F] dark:text-[#F1F5F9] hover:bg-[#E1E5EA] dark:hover:bg-[#334155] cursor-pointer"
            >
              80%
            </button>
            <button
              type="button"
              onClick={() => setQuotaPercent(100)}
              className="min-h-[36px] px-3 rounded-full bg-[#F0F4F9] dark:bg-[#1E293B] text-xs font-medium text-[#1F1F1F] dark:text-[#F1F5F9] hover:bg-[#E1E5EA] dark:hover:bg-[#334155] cursor-pointer"
            >
              100%
            </button>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-xs font-medium text-[#1F1F1F] dark:text-[#F1F5F9]">
                {t.trashRetentionTitle}
              </h4>
              <p className="text-[11px] text-[#5F6368] dark:text-[#94A3B8]">
                {t.trashRetentionDesc}
              </p>
            </div>
            <select
              value={trashRetentionDays}
              onChange={(e) => setTrashRetentionDays(Number(e.target.value))}
              className="h-9 px-3 rounded-xl border border-[#747775] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs text-[#1F1F1F] dark:text-[#F1F5F9]"
            >
              <option value={0}>{t.retentionNever}</option>
              <option value={7}>{t.retentionDays(7)}</option>
              <option value={14}>{t.retentionDays(14)}</option>
              <option value={30}>{t.retentionDays(30)}</option>
              <option value={90}>{t.retentionDays(90)}</option>
            </select>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="min-h-[40px] px-4 rounded-full bg-[#0B57D0] dark:bg-[#2563EB] text-white text-xs font-medium hover:bg-[#0842A0] dark:hover:bg-[#1D4ED8] cursor-pointer"
            >
              {t.saveQuotaBtn}
            </button>
          </div>

          {quotaErr ? <p className="text-xs text-[#B3261E] dark:text-[#F87171]">{quotaErr}</p> : null}
          {quotaMsg ? <p className="text-xs text-[#137333] dark:text-[#4ADE80]">{quotaMsg}</p> : null}
        </form>

        <form onSubmit={handleUpdatePassword} className="mt-5 space-y-3">
          <h3 className="text-sm font-medium text-[#1F1F1F] dark:text-[#F1F5F9]">{t.changePasswordTitle}</h3>

          <div>
            <label htmlFor="cur-pass" className="block text-xs font-medium text-[#444746] dark:text-[#CBD5E1] mb-1">
              {t.currentPasswordLabel}
            </label>
            <input
              id="cur-pass"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#747775] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-sm text-[#1F1F1F] dark:text-[#F1F5F9] focus:outline-none focus:border-[#0B57D0] dark:focus:border-[#60A5FA]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="new-pass" className="block text-xs font-medium text-[#444746] dark:text-[#CBD5E1] mb-1">
                {t.newPasswordLabel}
              </label>
              <input
                id="new-pass"
                type="password"
                required
                minLength={4}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#747775] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-sm text-[#1F1F1F] dark:text-[#F1F5F9] focus:outline-none focus:border-[#0B57D0] dark:focus:border-[#60A5FA]"
              />
            </div>

            <div>
              <label htmlFor="confirm-pass" className="block text-xs font-medium text-[#444746] dark:text-[#CBD5E1] mb-1">
                {t.confirmPasswordLabel}
              </label>
              <input
                id="confirm-pass"
                type="password"
                required
                minLength={4}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#747775] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-sm text-[#1F1F1F] dark:text-[#F1F5F9] focus:outline-none focus:border-[#0B57D0] dark:focus:border-[#60A5FA]"
              />
            </div>
          </div>

          {passErr ? <p className="text-xs text-[#B3261E] dark:text-[#F87171]">{passErr}</p> : null}
          {passMsg ? <p className="text-xs text-[#137333] dark:text-[#4ADE80]">{passMsg}</p> : null}

          <div className="pt-1 flex justify-end">
            <button
              type="submit"
              className="min-h-[40px] px-5 rounded-full bg-[#0B57D0] dark:bg-[#2563EB] text-white text-xs font-medium hover:bg-[#0842A0] dark:hover:bg-[#1D4ED8] cursor-pointer"
            >
              {t.updatePasswordBtn}
            </button>
          </div>
        </form>

        <div className="mt-6 pt-5 border-t border-[#E5E9F0] dark:border-[#1E293B]">
          <h3 className="text-sm font-medium text-[#1F1F1F] dark:text-[#F1F5F9]">{t.webdavTitle}</h3>
          <p className="text-xs text-[#5F6368] dark:text-[#94A3B8] mt-0.5">{t.webdavDesc}</p>
          <code className="mt-2 block px-3 py-2 rounded-xl bg-[#F7F9FC] dark:bg-[#1E293B] border border-[#E5E9F0] dark:border-[#334155] text-xs text-[#1F1F1F] dark:text-[#F1F5F9] font-mono break-all">
            {typeof window !== "undefined"
              ? `${window.location.origin}/api/webdav`
              : "/api/webdav"}
          </code>
        </div>
      </div>
    </div>
  );
}
