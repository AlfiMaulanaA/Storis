"use client";

import type { TrashEntry } from "@/lib/file-service";
import type { Messages } from "@/lib/i18n";
import { formatBytes, formatDate } from "@/lib/format";

export function TrashView({
  items,
  loading,
  onRestore,
  onDeletePermanent,
  onEmptyTrash,
  onOpenDuplicates,
  t,
}: {
  items: TrashEntry[];
  loading: boolean;
  onRestore: (id: string) => void;
  onDeletePermanent: (id: string) => void;
  onEmptyTrash: () => void;
  onOpenDuplicates: () => void;
  t: Messages;
}) {
  return (
    <section aria-label={t.trash}>
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
        <div>
          <h1 className="text-lg font-medium text-[#1F1F1F] dark:text-[#F1F5F9]">
            {t.trash}
          </h1>
          <p className="text-xs text-[#5F6368] dark:text-[#94A3B8]">
            {t.trashHint}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenDuplicates}
            className="min-h-[40px] px-4 rounded-full border border-[#C4C7C5] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-xs font-medium text-[#1F1F1F] dark:text-[#F1F5F9] hover:bg-[#F0F4F9] dark:hover:bg-[#334155] transition-colors cursor-pointer"
          >
            {t.duplicatesTitle}
          </button>
          {items.length > 0 ? (
            <button
              type="button"
              onClick={onEmptyTrash}
              className="min-h-[40px] px-4 rounded-full bg-[#FCE8E6] dark:bg-[#7F1D1D] text-xs font-medium text-[#B3261E] dark:text-[#FCA5A5] hover:bg-[#F9D2CE] transition-colors cursor-pointer"
            >
              {t.emptyTrash}
            </button>
          ) : null}
        </div>
      </div>

      {loading ? (
        <p className="py-10 text-sm text-[#5F6368] dark:text-[#94A3B8]">
          {t.loadingTrash}
        </p>
      ) : items.length === 0 ? (
        <div className="mt-4 p-12 rounded-2xl bg-[#F7F9FC] dark:bg-[#1E293B] text-center">
          <p className="text-base font-medium text-[#1F1F1F] dark:text-[#F1F5F9]">
            {t.trashEmpty}
          </p>
          <p className="mt-1 text-sm text-[#5F6368] dark:text-[#94A3B8]">
            {t.trashEmptyHint}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E5E9F0] dark:border-[#334155] text-xs text-[#444746] dark:text-[#94A3B8]">
              <tr>
                <th className="py-2.5 px-3 font-medium">{t.nameCol}</th>
                <th className="py-2.5 px-3 font-medium">{t.originalLocation}</th>
                <th className="py-2.5 px-3 font-medium">{t.sizeCol}</th>
                <th className="py-2.5 px-3 font-medium">{t.deletedAt}</th>
                <th className="py-2.5 px-3 font-medium text-right">{t.actionsCol}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E9F0] dark:divide-[#1E293B]">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-[#F0F4F9] dark:hover:bg-[#1E293B] transition-colors">
                  <td className="py-3 px-3 font-medium text-[#1F1F1F] dark:text-[#F1F5F9]">
                    {item.name}
                  </td>
                  <td className="py-3 px-3 text-xs text-[#5F6368] dark:text-[#94A3B8]">
                    /{item.originalPath}
                  </td>
                  <td className="py-3 px-3 text-xs text-[#5F6368] dark:text-[#94A3B8] tabular-nums">
                    {formatBytes(item.size)}
                  </td>
                  <td className="py-3 px-3 text-xs text-[#5F6368] dark:text-[#94A3B8] tabular-nums">
                    {formatDate(item.deletedAt)}
                  </td>
                  <td className="py-2 px-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onRestore(item.id)}
                        className="min-h-[40px] px-3.5 rounded-full bg-[#E8F0FE] dark:bg-[#1E3A8A] text-xs font-medium text-[#0B57D0] dark:text-[#93C5FD] hover:bg-[#D2E3FC] cursor-pointer"
                      >
                        {t.restore}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePermanent(item.id)}
                        className="min-h-[40px] px-3.5 rounded-full text-xs font-medium text-[#B3261E] dark:text-[#F87171] hover:bg-[#FCE8E6] dark:hover:bg-[#7F1D1D]/40 cursor-pointer"
                      >
                        {t.deleteForever}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
