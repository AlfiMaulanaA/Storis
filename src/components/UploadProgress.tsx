"use client";

import type { Messages } from "@/lib/i18n";

export interface UploadTaskItem {
  id: string;
  fileName: string;
  progress: number;
  status: "uploading" | "done" | "error";
  error?: string;
}

export function UploadProgress({
  tasks,
  onClearFinished,
  t,
}: {
  tasks: UploadTaskItem[];
  onClearFinished: () => void;
  t: Messages;
}) {
  if (tasks.length === 0) return null;

  const hasFinished = tasks.some((tItem) => tItem.status !== "uploading");

  return (
    <div className="fixed bottom-5 right-5 z-40 w-80 max-w-[calc(100vw-2rem)] bg-white dark:bg-[#1E293B] border border-[#E5E9F0] dark:border-[#334155] rounded-2xl shadow-xl overflow-hidden">
      <div className="px-4 py-2.5 bg-[#F0F4F9] dark:bg-[#0F172A] flex items-center justify-between">
        <span className="text-xs font-semibold text-[#1F1F1F] dark:text-[#F1F5F9]">
          {t.uploadingCount(tasks.length)}
        </span>
        {hasFinished ? (
          <button
            type="button"
            onClick={onClearFinished}
            className="text-xs font-medium text-[#0B57D0] dark:text-[#60A5FA] hover:underline cursor-pointer"
          >
            {t.clear}
          </button>
        ) : null}
      </div>

      <ul className="p-3 space-y-2.5 max-h-56 overflow-y-auto">
        {tasks.map((task) => (
          <li key={task.id} className="text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-[#1F1F1F] dark:text-[#F1F5F9] font-medium">
                {task.fileName}
              </span>
              <span className="shrink-0 tabular-nums text-[#5F6368] dark:text-[#94A3B8]">
                {task.status === "done"
                  ? t.done
                  : task.status === "error"
                    ? t.failed
                    : `${task.progress}%`}
              </span>
            </div>
            {task.status === "uploading" ? (
              <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#E1E5EA] overflow-hidden">
                <div
                  className="h-full bg-[#0B57D0] transition-all"
                  style={{ width: `${task.progress}%` }}
                />
              </div>
            ) : null}
            {task.error ? (
              <p className="mt-0.5 text-[11px] text-[#B3261E]">{task.error}</p>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
