"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { DICT, type Locale } from "@/lib/i18n";

export default function LoginPage() {
  const router = useRouter();
  const [locale, setLocale] = useState<Locale>("en");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem("storis_locale");
    if (saved === "en" || saved === "id") setLocale(saved);
    const savedTheme = window.localStorage.getItem("storis_theme");
    if (savedTheme === "dark" || savedTheme === "light") {
      setTheme(savedTheme);
      document.documentElement.classList.toggle("dark", savedTheme === "dark");
    }
  }, []);

  function toggleTheme() {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    window.localStorage.setItem("storis_theme", next);
    document.documentElement.classList.toggle("dark", next === "dark");
  }

  function toggleLocale() {
    const next: Locale = locale === "en" ? "id" : "en";
    setLocale(next);
    window.localStorage.setItem("storis_locale", next);
  }

  const t = DICT[locale];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!password.trim()) {
      setError(
        locale === "id"
          ? "Password tidak boleh kosong."
          : "Password is required."
      );
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error || t.signInFailed);
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError(t.serverUnreachable);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#0B1120]/10 dark:bg-[#0B1120] flex items-center justify-center p-4 transition-colors">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.signInTitle}
        className="w-full max-w-md bg-white dark:bg-[#111827] rounded-3xl p-8 sm:p-9 shadow-2xl border border-[#E5E9F0] dark:border-[#1E293B]"
      >
        <div className="flex items-center justify-between gap-3 pb-5 border-b border-[#E5E9F0] dark:border-[#1E293B]">
          <div className="flex items-center gap-3">
            <svg className="w-9 h-9 shrink-0" viewBox="0 0 36 36" fill="none">
              <rect width="36" height="36" rx="10" fill="#0B57D0" />
              <path
                d="M11 13.5C11 12.12 12.12 11 13.5 11H16.5L18.5 13H22.5C23.88 13 25 14.12 25 15.5V22.5C25 23.88 23.88 25 22.5 25H13.5C12.12 25 11 23.88 11 22.5V13.5Z"
                fill="white"
              />
            </svg>
            <div>
              <h1 className="text-xl font-semibold text-[#1F1F1F] dark:text-[#F1F5F9] tracking-tight">
                Storis
              </h1>
              <p className="text-xs text-[#5F6368] dark:text-[#94A3B8]">{t.personalNas}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              title={theme === "dark" ? "Light mode" : "Dark mode"}
              className="w-9 h-9 rounded-full border border-[#C4C7C5] dark:border-[#334155] flex items-center justify-center text-[#444746] dark:text-[#CBD5E1] hover:bg-[#F0F4F9] dark:hover:bg-[#1E293B] cursor-pointer"
            >
              {theme === "dark" ? (
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" strokeLinecap="round" />
                </svg>
              ) : (
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </button>
            <button
              type="button"
              onClick={toggleLocale}
              className="min-h-[34px] px-3 rounded-full border border-[#C4C7C5] dark:border-[#334155] text-xs font-semibold text-[#444746] dark:text-[#CBD5E1] hover:bg-[#F0F4F9] dark:hover:bg-[#1E293B] cursor-pointer"
            >
              {locale === "en" ? "EN" : "ID"}
            </button>
          </div>
        </div>

        <h2 className="mt-6 text-lg font-medium text-[#1F1F1F] dark:text-[#F1F5F9]">
          {t.signInTitle}
        </h2>
        <p className="mt-1 text-sm text-[#5F6368] dark:text-[#94A3B8]">{t.signInSubtitle}</p>

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
          <div>
            <label
              htmlFor="password"
              className="block text-xs font-medium text-[#444746] dark:text-[#CBD5E1] mb-1.5"
            >
              {t.passwordLabel}
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                required
                autoFocus
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t.passwordPlaceholder}
                className="w-full min-h-[48px] pl-4 pr-20 rounded-xl border border-[#747775] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-[#1F1F1F] dark:text-[#F1F5F9] text-sm focus:outline-none focus:border-[#0B57D0] dark:focus:border-[#60A5FA] focus:ring-2 focus:ring-[#0B57D0]/20"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] px-2.5 text-xs font-medium text-[#5F6368] dark:text-[#94A3B8] hover:text-[#1F1F1F] dark:hover:text-[#F1F5F9] cursor-pointer"
              >
                {showPassword ? t.hidePassword : t.showPassword}
              </button>
            </div>
          </div>

          {error ? (
            <p role="alert" className="text-sm text-[#B3261E] dark:text-[#F87171] font-medium">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] rounded-full bg-[#0B57D0] dark:bg-[#2563EB] text-white text-sm font-medium hover:bg-[#0842A0] dark:hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {submitting ? t.checkingBtn : t.signInBtn}
          </button>
        </form>
      </div>
    </main>
  );
}
