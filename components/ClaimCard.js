"use client";

import {
  CLAIM_LIMIT_DAYS,
  CLAIM_PARTIES,
  CLAIM_WARN_DAYS,
  claimActivityLog,
  claimAgeDays,
  claimSegments,
  describeLogEntry,
  formatClaimAmount,
  formatDateID,
  formatDateTimeID,
} from "@/lib/claimTracking";

// Warna pil status. Ditulis lengkap di sini (bukan di lib/) supaya ikut
// terbaca oleh Tailwind.
const TONE_CLASSES = {
  blue: "bg-blue-50 text-blue-800",
  amber: "bg-amber-50 text-amber-800",
  green: "bg-emerald-50 text-emerald-800",
  red: "bg-red-50 text-red-700",
  gray: "bg-gray-100 text-gray-600",
};

const DOT_CLASSES = {
  blue: "bg-blue-500",
  amber: "bg-amber-500",
  green: "bg-emerald-500",
  red: "bg-red-500",
  gray: "bg-gray-400",
};

export function StatusPill({ config }) {
  return (
    <span
      className={`inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
        TONE_CLASSES[config.tone] || TONE_CLASSES.gray
      }`}
    >
      {config.label}
    </span>
  );
}

function Detail({ label, value }) {
  return (
    <div className="min-w-0">
      <p className="font-mono text-[10px] uppercase tracking-wide text-ink/45">{label}</p>
      <p className="text-sm text-charcoal break-words">{value || "—"}</p>
    </div>
  );
}

/**
 * Satu klaim: ringkasan (selalu tampil) + detail & riwayat tahapan (saat
 * dibuka). `children` = area aksi tambahan di bagian bawah (dipakai
 * halaman Admin untuk tombol Update Status / Ubah / Hapus).
 * `onRemoveEntry(index)` opsional — kalau diisi, tiap entri riwayat
 * selain yang pertama punya tombol hapus.
 */
export default function ClaimCard({ claim, today, agentName, open, onToggle, onRemoveEntry, className = "bg-card", children }) {
  const segments = claimSegments(claim, today);
  const activity = claimActivityLog(claim);
  const last = segments[segments.length - 1];
  const age = claimAgeDays(claim, today);
  const isOpen = !last || !last.config.final;
  const warn = isOpen && age >= CLAIM_WARN_DAYS;
  const overLimit = isOpen && age > CLAIM_LIMIT_DAYS;
  const latestNote = [...segments].reverse().find((s) => s.note)?.note || claim.catatan || "";

  const subtitle = [claim.jenis, claim.produk, claim.noPolis && `Polis ${claim.noPolis}`].filter(Boolean).join(" · ");

  return (
    <div className={`border border-ink/10 rounded-lg shadow-stamp overflow-hidden ${className}`}>
      <button onClick={onToggle} className="w-full text-left px-4 sm:px-5 py-4 flex gap-4 items-start">
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink leading-snug">{claim.namaPasien || "(tanpa nama)"}</p>
          {subtitle && <p className="text-xs text-ink/55 mt-0.5">{subtitle}</p>}
          <div className="flex flex-wrap gap-1.5 mt-2">
            {last && <StatusPill config={last.config} />}
            {overLimit && (
              <span className="inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-red-50 text-red-700">
                Lewat {CLAIM_LIMIT_DAYS} hari kerja
              </span>
            )}
          </div>
          {latestNote && <p className="text-xs text-charcoal/70 mt-2 line-clamp-2">{latestNote}</p>}
          <p className="text-xs text-ink/50 mt-2">
            Agen: <span className="font-semibold text-ink/70">{agentName || "—"}</span> · Submit{" "}
            {formatDateID(claim.tglSubmit)}
            {claim.jumlahKlaim !== "" && claim.jumlahKlaim !== undefined && (
              <> · {formatClaimAmount(claim.mataUang, claim.jumlahKlaim)}</>
            )}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className={`font-mono text-2xl font-semibold leading-none ${warn ? "text-rust" : "text-ink"}`}>{age}</p>
          <p className="font-mono text-[10px] uppercase tracking-wide text-ink/45 mt-1">hari kerja</p>
          <p className="text-[11px] text-ink/50 mt-2">{open ? "Tutup ▲" : "Riwayat ▼"}</p>
        </div>
      </button>

      {open && (
        <div className="border-t border-ink/10 px-4 sm:px-5 py-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3 mb-5">
            <Detail label="No. Referensi" value={claim.noReferensi} />
            <Detail label="No. Polis" value={claim.noPolis} />
            <Detail label="Produk" value={claim.produk} />
            <Detail label="Terbit Polis" value={claim.terbitPolis ? formatDateID(claim.terbitPolis) : ""} />
            <Detail label="Tgl Submit" value={formatDateID(claim.tglSubmit)} />
            <Detail
              label="Jumlah Klaim"
              value={claim.jumlahKlaim !== "" ? formatClaimAmount(claim.mataUang, claim.jumlahKlaim) : ""}
            />
          </div>
          {claim.catatan && (
            <div className="mb-5">
              <Detail label="Catatan" value={claim.catatan} />
            </div>
          )}

          <p className="font-mono text-[10px] uppercase tracking-wide text-ink/45 mb-2">Riwayat Tahapan</p>
          <ol className="relative">
            {segments.map((seg, i) => (
              <li key={`${seg.date}-${seg.status}-${i}`} className="relative flex gap-3 pb-4 last:pb-0">
                {i < segments.length - 1 && (
                  <span className="absolute left-[5px] top-4 bottom-0 w-px bg-ink/15" aria-hidden="true" />
                )}
                <span
                  className={`relative mt-1.5 w-[11px] h-[11px] rounded-full shrink-0 ${
                    DOT_CLASSES[seg.config.tone] || DOT_CLASSES.gray
                  }`}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <p className="text-sm font-semibold text-ink">{seg.config.label}</p>
                    <p className="font-mono text-[11px] text-ink/50">{formatDateID(seg.date)}</p>
                  </div>
                  {!seg.config.final && (
                    <p className="text-xs text-ink/60 mt-0.5">
                      {seg.ongoing ? "Sudah " : ""}
                      <span className={`font-semibold ${seg.ongoing && seg.days >= CLAIM_WARN_DAYS ? "text-rust" : ""}`}>
                        {seg.days} hari kerja
                      </span>
                      {seg.ongoing ? " di tahap ini, masih berjalan" : " di tahap ini"} · menunggu{" "}
                      {CLAIM_PARTIES[seg.config.party] || CLAIM_PARTIES.manulife}
                    </p>
                  )}
                  {seg.note && <p className="text-xs text-charcoal/80 mt-1 whitespace-pre-line">{seg.note}</p>}
                  {(seg.by || (onRemoveEntry && i > 0)) && (
                    <p className="text-[11px] text-ink/40 mt-1">
                      {seg.by && <>Dicatat oleh {seg.by}</>}
                      {onRemoveEntry && i > 0 && (
                        <button
                          type="button"
                          onClick={() => onRemoveEntry(seg.index)}
                          className="font-semibold text-rust/70 hover:text-rust ml-2"
                        >
                          Hapus tahap ini
                        </button>
                      )}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>

          <p className="font-mono text-[10px] uppercase tracking-wide text-ink/45 mt-5 mb-2">
            Jejak Aktivitas ({activity.length})
          </p>
          <ol className="rounded-md border border-ink/10 bg-paper divide-y divide-ink/10">
            {activity.map((entry, i) => {
              const { title, lines } = describeLogEntry(entry);
              const when = formatDateTimeID(entry.at);
              return (
                <li key={`${entry.at}-${entry.action}-${i}`} className="px-3 py-2.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <p className="text-xs font-semibold text-ink">
                      <span className="font-mono text-ink/40 mr-1.5">{i + 1}.</span>
                      {title}
                    </p>
                    <p className="font-mono text-[11px] text-ink/50">{when || "waktu tidak tercatat"}</p>
                  </div>
                  {lines.map((line, j) => (
                    <p key={j} className="text-xs text-charcoal/80 mt-0.5 break-words whitespace-pre-line">
                      {line}
                    </p>
                  ))}
                  <p className="text-[11px] text-ink/40 mt-0.5">oleh {entry.by || "—"}</p>
                </li>
              );
            })}
          </ol>

          {children && <div className="mt-5 pt-4 border-t border-ink/10">{children}</div>}
        </div>
      )}
    </div>
  );
}
