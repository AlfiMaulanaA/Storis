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
    <section aria-label="Sampah">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
        <div>
          <h1 className="text-lg font-medium text-[#1F1F1F]">Sampah</h1>
          <p className="text-xs text-[#5F6368]">
            Item di Sampah tetap dihitung ke dalam batas kuota 80% sampai dihapus permanen.
          </p>
        </div>

        {items.length > 0 ? (
          <button
            type="button"
            onClick={() => {
              if (
                window.confirm(
                  "Kosongkan seluruh Sampah secara permanen? Tindakan ini tidak bisa dibatalkan."
                )
              ) {
                onEmptyTrash();
              }
            }}
            className="min-h-[44px] px-4 rounded-full bg-[#FCE8E6] text-sm font-medium text-[#B3261E] hover:bg-[#F9D2CE] transition-colors cursor-pointer"
          >
            Kosongkan Sampah
          </button>
        ) : null}
      </div>

      {loading ? (
        <p className="py-10 text-sm text-[#5F6368]">Memuat isi Sampah...</p>
      ) : items.length === 0 ? (
        <div className="mt-4 p-12 rounded-2xl bg-[#F7F9FC] text-center">
          <p className="text-base font-medium text-[#1F1F1F]">Sampah kosong</p>
          <p className="mt-1 text-sm text-[#5F6368]">
            File atau folder yang Anda hapus akan muncul di sini sebelum dihapus permanen.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E5E9F0] text-xs text-[#444746]">
              <tr>
                <th className="py-2.5 px-3 font-medium">Nama</th>
                <th className="py-2.5 px-3 font-medium">Lokasi Asal</th>
                <th className="py-2.5 px-3 font-medium">Ukuran</th>
                <th className="py-2.5 px-3 font-medium">Dihapus</th>
                <th className="py-2.5 px-3 font-medium text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E9F0]">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-[#F0F4F9] transition-colors">
                  <td className="py-3 px-3 font-medium text-[#1F1F1F]">
                    {item.name}
                  </td>
                  <td className="py-3 px-3 text-xs text-[#5F6368]">
                    /{item.originalPath}
                  </td>
                  <td className="py-3 px-3 text-xs text-[#5F6368] tabular-nums">
                    {formatBytes(item.size)}
                  </td>
                  <td className="py-3 px-3 text-xs text-[#5F6368] tabular-nums">
                    {formatDate(item.deletedAt)}
                  </td>
                  <td className="py-2 px-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onRestore(item.id)}
                        className="min-h-[40px] px-3.5 rounded-full bg-[#E8F0FE] text-xs font-medium text-[#0B57D0] hover:bg-[#D2E3FC] cursor-pointer"
                      >
                        Pulihkan
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePermanent(item.id)}
                        className="min-h-[40px] px-3.5 rounded-full text-xs font-medium text-[#B3261E] hover:bg-[#FCE8E6] cursor-pointer"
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
