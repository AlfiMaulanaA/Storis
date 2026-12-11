"use client";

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
}: {
  tasks: UploadTaskItem[];
  onClearFinished: () => void;
}) {
  if (tasks.length === 0) return null;

  const hasFinished = tasks.some((t) => t.status !== "uploading");

  return (
    <div className="fixed bottom-4 right-4 z-40 w-80 max-w-[calc(100vw-2rem)] bg-white border border-[#E2E8F0] rounded-xl shadow-lg p-3">
      <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0]">
        <span className="text-xs font-semibold text-[#0F172A]">
          Upload ({tasks.length})
        </span>
        {hasFinished ? (
          <button
            type="button"
            onClick={onClearFinished}
            className="text-xs text-[#1A73E8] hover:underline cursor-pointer"
          >
            Bersihkan
          </button>
        ) : null}
      </div>

      <ul className="mt-2 space-y-2 max-h-56 overflow-y-auto">
        {tasks.map((task) => (
          <li key={task.id} className="text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-[#0F172A] font-medium">
                {task.fileName}
              </span>
              <span className="shrink-0 tabular-nums text-[#475569]">
                {task.status === "done"
                  ? "Selesai"
                  : task.status === "error"
                    ? "Gagal"
                    : `${task.progress}%`}
              </span>
            </div>
            {task.status === "uploading" ? (
              <div className="mt-1 h-1.5 w-full rounded bg-[#E2E8F0] overflow-hidden">
                <div
                  className="h-full bg-[#1A73E8] transition-all"
                  style={{ width: `${task.progress}%` }}
                />
              </div>
            ) : null}
            {task.error ? (
              <p className="mt-0.5 text-[11px] text-[#F43F5E]">{task.error}</p>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
