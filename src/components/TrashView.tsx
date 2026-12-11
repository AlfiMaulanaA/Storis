"use client";

import type { TrashEntry } from "@/lib/file-service";
import { formatBytes, formatDate } from "@/lib/format";

export function TrashView({
  items,
  loading,
  onRestore,
  onDeletePermanent,
  onEmptyTrash,
}: {
  items: TrashEntry[];
  loading: boolean;
  onRestore: (id: string) => void;
  onDeletePermanent: (id: string) => void;
  onEmptyTrash: () => void;
}) {
  return (
    <section aria-label="Trash">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E2E8F0]">
        <div>
          <h1 className="text-base font-semibold text-[#0F172A]">Trash</h1>
          <p className="text-xs text-[#475569]">
            Item di Trash tetap dihitung ke dalam batas kuota 80% sampai dihapus permanen.
          </p>
        </div>

        {items.length > 0 ? (
          <button
            type="button"
            onClick={onEmptyTrash}
            className="min-h-[44px] px-3.5 rounded-lg border border-[#F43F5E] text-sm font-medium text-[#F43F5E] hover:bg-[#FFF1F2] cursor-pointer"
          >
            Kosongkan Trash
          </button>
        ) : null}
      </div>

      {loading ? (
        <p className="mt-6 text-sm text-[#475569]">Memuat isi Trash...</p>
      ) : items.length === 0 ? (
        <div className="mt-8 p-8 rounded-lg border border-[#E2E8F0] bg-white text-center">
          <p className="text-sm font-medium text-[#0F172A]">Trash kosong</p>
          <p className="mt-1 text-xs text-[#475569]">
            File atau folder yang Anda hapus akan muncul di sini sebelum dihapus permanen.
          </p>
        </div>
      ) : (
        <div className="mt-4 bg-white border border-[#E2E8F0] rounded-lg overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#475569]">
              <tr>
                <th className="py-2.5 px-3 font-medium">Nama</th>
                <th className="py-2.5 px-3 font-medium">Lokasi Asal</th>
                <th className="py-2.5 px-3 font-medium">Ukuran</th>
                <th className="py-2.5 px-3 font-medium">Dihapus</th>
                <th className="py-2.5 px-3 font-medium text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-[#F8FAFC]">
                  <td className="py-2.5 px-3 font-medium text-[#0F172A]">
                    {item.name}
                  </td>
                  <td className="py-2.5 px-3 text-xs text-[#475569]">
                    /{item.originalPath}
                  </td>
                  <td className="py-2.5 px-3 text-xs text-[#475569] tabular-nums">
                    {formatBytes(item.size)}
                  </td>
                  <td className="py-2.5 px-3 text-xs text-[#475569] tabular-nums">
                    {formatDate(item.deletedAt)}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onRestore(item.id)}
                        className="min-h-[36px] px-2.5 rounded-lg border border-[#E2E8F0] text-xs font-medium text-[#1A73E8] hover:bg-[#EFF6FF] cursor-pointer"
                      >
                        Restore
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePermanent(item.id)}
                        className="min-h-[36px] px-2.5 rounded-lg border border-[#E2E8F0] text-xs font-medium text-[#F43F5E] hover:bg-[#FFF1F2] cursor-pointer"
                      >
                        Hapus Permanen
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
