"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

const DEFAULT_PAGE_SIZE = 15;

/** Warna selang-seling: baris genap diberi latar hijau muda. */
export function stripeClass(index) {
  return index % 2 === 1 ? "bg-paper-dark/70" : "bg-card";
}

/** Nomor halaman yang ditampilkan, mis. [1, "…", 4, 5, 6, "…", 12]. */
function pageNumbers(page, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const shown = [...new Set([1, page - 1, page, page + 1, total])].filter((n) => n >= 1 && n <= total);
  const result = [];
  shown.forEach((n, i) => {
    const gap = i > 0 ? n - shown[i - 1] : 1;
    if (gap === 2) result.push(n - 1);
    else if (gap > 2) result.push(`…${n}`);
    result.push(n);
  });
  return result;
}

const BUTTON_CLASS =
  "min-w-[2.25rem] h-9 px-2.5 rounded-md border text-xs font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed";
const IDLE_CLASS = "bg-card text-ink/70 border-ink/20 hover:border-brass";

/**
 * Membagi `items` per halaman. `children` = fungsi yang menampilkan data
 * halaman aktif: (pageItems) => JSX.
 *  - `resetKey`: kalau berubah (pencarian, filter, urutan), kembali ke halaman 1.
 *  - `focusId` : kalau berubah, pindah ke halaman yang memuat item ber-id itu.
 *  - `pageSize`: jumlah data per halaman (bawaan 15).
 *  - `printAll`: saat dicetak / disimpan ke PDF, tampilkan semua data,
 *    bukan hanya halaman yang sedang dibuka.
 */
export default function Paginated({
  items,
  resetKey = "",
  focusId = null,
  label = "data",
  pageSize = DEFAULT_PAGE_SIZE,
  printAll = false,
  children,
}) {
  const [page, setPage] = useState(1);
  const [printing, setPrinting] = useState(false);
  const topRef = useRef(null);

  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  // Data bisa berkurang (mis. dihapus) selagi berada di halaman terakhir.
  const current = Math.min(page, totalPages);
  const start = (current - 1) * pageSize;
  const pageItems = items.slice(start, start + pageSize);

  useEffect(() => setPage(1), [resetKey]);

  useEffect(() => {
    const index = focusId ? items.findIndex((item) => item.id === focusId) : -1;
    if (index >= 0) setPage(Math.floor(index / pageSize) + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusId]);

  useEffect(() => {
    if (!printAll) return undefined;
    // flushSync: semua baris harus sudah tampil sebelum browser mulai mencetak.
    const before = () => flushSync(() => setPrinting(true));
    const after = () => setPrinting(false);
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, [printAll]);

  function goTo(next) {
    setPage(next);
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div ref={topRef} className="scroll-mt-24">
      {children(printing ? items : pageItems)}
      {totalPages > 1 && (
        <nav aria-label={`Halaman ${label}`} className="no-print flex flex-wrap items-center justify-between gap-3 mt-4">
          <p className="text-xs text-ink/55">
            Menampilkan {start + 1}–{start + pageItems.length} dari {items.length} {label}
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => goTo(current - 1)}
              disabled={current === 1}
              aria-label="Halaman sebelumnya"
              className={`${BUTTON_CLASS} ${IDLE_CLASS}`}
            >
              ‹
            </button>
            {pageNumbers(current, totalPages).map((n) =>
              typeof n === "number" ? (
                <button
                  key={n}
                  type="button"
                  onClick={() => goTo(n)}
                  aria-label={`Halaman ${n}`}
                  aria-current={n === current ? "page" : undefined}
                  className={`${BUTTON_CLASS} ${n === current ? "bg-ink text-paper border-ink" : IDLE_CLASS}`}
                >
                  {n}
                </button>
              ) : (
                <span key={n} className="px-1 text-xs text-ink/45" aria-hidden="true">
                  …
                </span>
              )
            )}
            <button
              type="button"
              onClick={() => goTo(current + 1)}
              disabled={current === totalPages}
              aria-label="Halaman berikutnya"
              className={`${BUTTON_CLASS} ${IDLE_CLASS}`}
            >
              ›
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}
