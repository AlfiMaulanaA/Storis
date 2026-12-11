"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { DICT, type Locale } from "@/lib/i18n";

export default function LoginPage() {
  const router = useRouter();
  const [locale, setLocale] = useState<Locale>("en");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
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
    <main className="min-h-screen bg-[#F0F4F9] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl p-8 sm:p-10 shadow-sm border border-[#E5E9F0]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <svg className="w-9 h-9 shrink-0" viewBox="0 0 36 36" fill="none">
              <rect width="36" height="36" rx="10" fill="#0B57D0" />
              <path
                d="M11 13.5C11 12.12 12.12 11 13.5 11H16.5L18.5 13H22.5C23.88 13 25 14.12 25 15.5V22.5C25 23.88 23.88 25 22.5 25H13.5C12.12 25 11 23.88 11 22.5V13.5Z"
                fill="white"
              />
            </svg>
            <div>
              <h1 className="text-xl font-semibold text-[#1F1F1F] tracking-tight">
                Storis
              </h1>
              <p className="text-xs text-[#5F6368]">{t.personalNas}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleLocale}
            className="min-h-[34px] px-3 rounded-full border border-[#C4C7C5] text-xs font-semibold text-[#444746] hover:bg-[#F0F4F9] cursor-pointer"
          >
            {locale === "en" ? "EN" : "ID"}
          </button>
        </div>

        <h2 className="mt-6 text-lg font-medium text-[#1F1F1F]">
          {t.signInTitle}
        </h2>
        <p className="mt-1 text-sm text-[#5F6368]">{t.signInSubtitle}</p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div>
            <label
              htmlFor="password"
              className="block text-xs font-medium text-[#444746] mb-1.5"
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
                className="w-full min-h-[48px] pl-4 pr-20 rounded-xl border border-[#747775] bg-white text-[#1F1F1F] text-sm focus:outline-none focus:border-[#0B57D0] focus:ring-2 focus:ring-[#0B57D0]/20"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] px-2.5 text-xs font-medium text-[#5F6368] hover:text-[#1F1F1F] cursor-pointer"
              >
                {showPassword ? t.hidePassword : t.showPassword}
              </button>
            </div>
          </div>

          {error ? (
            <p role="alert" className="text-sm text-[#B3261E] font-medium">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] rounded-full bg-[#0B57D0] text-white text-sm font-medium hover:bg-[#0842A0] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {submitting ? t.checkingBtn : t.signInBtn}
          </button>
        </form>
      </div>
    </main>
  );
}
