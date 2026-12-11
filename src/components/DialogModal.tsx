"use client";

import { useEffect, useRef, useState } from "react";

export function FormDialog({
  open,
  title,
  description,
  label,
  placeholder,
  initialValue = "",
  submitLabel = "Save",
  cancelLabel = "Cancel",
  allowEmpty = false,
  onSubmit,
  onClose,
}: {
  open: boolean;
  title: string;
  description?: string;
  label: string;
  placeholder?: string;
  initialValue?: string;
  submitLabel?: string;
  cancelLabel?: string;
  allowEmpty?: boolean;
  onSubmit: (value: string) => void | Promise<void>;
  onClose: () => void;
}) {
  const [value, setValue] = useState(initialValue);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setValue(initialValue);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open, initialValue]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = value.trim();
    if (!allowEmpty && !trimmed) return;
    void onSubmit(trimmed);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-[#111827] border border-transparent dark:border-[#1E293B] rounded-2xl shadow-2xl p-6 relative z-[101]"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-medium text-[#1F1F1F] dark:text-[#F1F5F9]">{title}</h2>
        {description ? (
          <p className="mt-1 text-sm text-[#5F6368] dark:text-[#94A3B8]">{description}</p>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-4 space-y-5">
          <div>
            <label
              htmlFor="dialog-form-input"
              className="block text-xs font-medium text-[#444746] dark:text-[#CBD5E1] mb-1.5"
            >
              {label}
            </label>
            <input
              ref={inputRef}
              id="dialog-form-input"
              type="text"
              autoFocus
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={placeholder}
              className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#747775] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-sm text-[#1F1F1F] dark:text-[#F1F5F9] focus:outline-none focus:border-[#0B57D0] dark:focus:border-[#60A5FA] focus:ring-2 focus:ring-[#0B57D0]/20"
            />
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 rounded-full text-sm font-medium text-[#0B57D0] dark:text-[#60A5FA] hover:bg-[#E8F0FE] dark:hover:bg-[#1E293B] cursor-pointer"
            >
              {cancelLabel}
            </button>
            <button
              type="submit"
              disabled={!allowEmpty && !value.trim()}
              className="min-h-[42px] px-5 rounded-full bg-[#0B57D0] dark:bg-[#2563EB] text-white text-sm font-medium hover:bg-[#0842A0] dark:hover:bg-[#1D4ED8] disabled:opacity-50 cursor-pointer"
            >
              {submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void | Promise<void>;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-[#111827] border border-transparent dark:border-[#1E293B] rounded-2xl shadow-2xl p-6 relative z-[101]"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-medium text-[#1F1F1F] dark:text-[#F1F5F9]">{title}</h2>
        <p className="mt-2 text-sm text-[#5F6368] dark:text-[#94A3B8]">{message}</p>

        <div className="mt-6 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 rounded-full text-sm font-medium text-[#444746] dark:text-[#CBD5E1] hover:bg-[#F0F4F9] dark:hover:bg-[#1E293B] cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={() => {
              void onConfirm();
              onClose();
            }}
            className={`min-h-[42px] px-5 rounded-full text-white text-sm font-medium cursor-pointer ${
              destructive
                ? "bg-[#B3261E] hover:bg-[#8C1D18]"
                : "bg-[#0B57D0] hover:bg-[#0842A0]"
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function DetailsDialog({
  open,
  title,
  rows,
  closeLabel = "Close",
  onClose,
}: {
  open: boolean;
  title: string;
  rows: Array<{ label: string; value: string }>;
  closeLabel?: string;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-[#111827] border border-transparent dark:border-[#1E293B] rounded-2xl shadow-2xl p-6 relative z-[101]"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-medium text-[#1F1F1F] dark:text-[#F1F5F9]">{title}</h2>
        <dl className="mt-4 space-y-3 text-sm">
          {rows.map((r) => (
            <div key={r.label} className="border-b border-[#E5E9F0] dark:border-[#1E293B] pb-2">
              <dt className="text-xs font-medium text-[#5F6368] dark:text-[#94A3B8]">{r.label}</dt>
              <dd className="mt-0.5 text-[#1F1F1F] dark:text-[#F1F5F9] break-all tabular-nums">
                {r.value}
              </dd>
            </div>
          ))}
        </dl>
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-5 rounded-full bg-[#0B57D0] dark:bg-[#2563EB] text-white text-sm font-medium hover:bg-[#0842A0] dark:hover:bg-[#1D4ED8] cursor-pointer"
          >
            {closeLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
