"use client";

import {
  CLAIM_WARN_DAYS,
  claimAgeDays,
  claimPill,
  claimReportSummary,
  claimSegments,
  claimStatusDetail,
  formatClaimAmount,
  formatDateID,
  isClaimOpen,
} from "@/lib/claimTracking";

/**
 * Laporan Tracing Klaim versi cetak / PDF (A4 landscape). Hanya tampil
 * saat dicetak — lihat aturan `.print-only` di halaman admin Tracing Klaim.
 *  - Bagian A: tabel klaim Reimbursement
 *  - Bagian B: kartu per klaim jenis lain (premi, banding, GL, ...)
 */

const PILL_TONES = {
  blue: "bg-[#e3ecf8] text-[#1d4f91]",
  amber: "bg-[#fdefc8] text-[#8a5300]",
  red: "bg-[#fbe0e0] text-[#b42318]",
  green: "bg-[#dff5e8] text-[#0b6b3a]",
  gray: "bg-[#eceef1] text-[#4b5563]",
};

function Tile({ value, label, color }) {
  return (
    <div className="flex-1 border border-[#e2e5ea] rounded-lg px-3 py-2">
      <p className="text-2xl font-bold leading-none mb-1" style={{ color }}>
        {value}
      </p>
      <p className="text-[9px] text-[#5b6472] leading-snug">{label}</p>
    </div>
  );
}

function SectionTitle({ letter, children }) {
  return (
    <h2 className="text-[13px] font-bold text-[#111827] mb-2">
      <span className="text-[#00a758]">{letter}.</span> {children}
    </h2>
  );
}

export default function ClaimPrintReport({ claims, today, agentNameOf, showClosed, search }) {
  const { reimbursement, others, open, waitingManulife, overWarn } = claimReportSummary(claims, today);
  const th = "px-1.5 py-1.5 text-[8px] font-bold uppercase tracking-wide text-[#111827] text-left";
  const td = "px-1.5 py-2 align-top";

  return (
    <div className="print-only font-body text-[#1f2937]">
      <div className="flex items-end justify-between gap-4 pb-1.5 mb-3 border-b-[3px] border-[#00a758]">
        <div>
          <h1 className="text-xl font-bold text-[#111827] leading-tight">Laporan Tracing Klaim</h1>
          <p className="text-[10px] text-[#5b6472]">
            Status per {formatDateID(today)} · {claims.length} klaim ·{" "}
            {showClosed ? "termasuk yang sudah ada keputusan" : "yang belum ada keputusan"}
            {search ? ` · pencarian: "${search}"` : ""}
          </p>
        </div>
        <div className="text-right shrink-0">
          <p className="text-[11px] font-bold text-[#00a758]">Manulife Mulia Putri Agency</p>
          <p className="text-[9px] text-[#5b6472]">Kartika Mulya Putri · Agency Owner</p>
        </div>
      </div>

      <div className="flex gap-2 mb-4">
        <Tile value={open} label="Klaim reimbursement belum ada keputusan" color="#111827" />
        <Tile value={waitingManulife} label="Bola di Manulife (menunggu proses / keputusan)" color="#1d4f91" />
        <Tile value={overWarn} label={`Sudah berjalan ${CLAIM_WARN_DAYS} hari kerja atau lebih`} color="#b42318" />
        <Tile value={others.length} label="Isu lain (premi, banding, GL)" color="#8a5300" />
      </div>

      {reimbursement.length > 0 && (
        <section className="mb-5">
          <SectionTitle letter="A">
            {showClosed ? "Klaim Reimbursement" : "Klaim Reimbursement yang Belum Ada Keputusan"}
          </SectionTitle>
          <table className="w-full border-collapse text-[9px] leading-snug">
            <thead>
              <tr className="bg-[#f1f3f5] border-b-2 border-[#d5d9df]">
                <th className={th}>No</th>
                <th className={th}>No. Polis</th>
                <th className={th}>Nama Pasien</th>
                <th className={th}>Produk</th>
                <th className={th}>Terbit Polis</th>
                <th className={th}>No. Referensi</th>
                <th className={th}>Tgl Submit</th>
                <th className={`${th} !text-right`}>Jumlah Klaim</th>
                <th className={`${th} !text-center`}>Hari Kerja</th>
                <th className={th}>Agen</th>
                <th className={th}>Status</th>
              </tr>
            </thead>
            <tbody>
              {reimbursement.map((claim, i) => {
                const age = claimAgeDays(claim, today);
                const pill = claimPill(claim, today);
                const late = isClaimOpen(claim) && age >= CLAIM_WARN_DAYS;
                return (
                  <tr
                    key={claim.id}
                    className={`border-b border-[#e2e5ea] break-inside-avoid ${i % 2 === 1 ? "bg-[#f8f9fb]" : ""}`}
                  >
                    <td className={td}>{i + 1}</td>
                    <td className={`${td} whitespace-nowrap`}>{claim.noPolis || "—"}</td>
                    <td className={`${td} font-bold text-[#111827]`}>{claim.namaPasien}</td>
                    <td className={td}>{claim.produk || "—"}</td>
                    <td className={`${td} whitespace-nowrap`}>{formatDateID(claim.terbitPolis)}</td>
                    <td className={`${td} text-[8px] text-[#5b6472]`}>{claim.noReferensi || "—"}</td>
                    <td className={`${td} whitespace-nowrap`}>{formatDateID(claim.tglSubmit)}</td>
                    <td className={`${td} whitespace-nowrap text-right font-bold text-[#111827]`}>
                      {formatClaimAmount(claim.mataUang || "IDR", claim.jumlahKlaim)}
                    </td>
                    <td className={`${td} text-center ${late ? "font-bold text-[#b42318]" : ""}`}>{age}</td>
                    <td className={td}>{agentNameOf(claim)}</td>
                    <td className={`${td} w-[24%]`}>
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[8px] font-bold mb-0.5 ${PILL_TONES[pill.tone] || PILL_TONES.gray}`}
                      >
                        {pill.label}
                      </span>
                      <p className="text-[8px] text-[#5b6472]">{claimStatusDetail(claim)}</p>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="text-[8px] text-[#6b7280] mt-1.5">
            Hari kerja dihitung (Senin–Jumat) sejak tanggal submit sampai {formatDateID(today)}, atau sampai tanggal
            keputusan. Angka merah: sudah {CLAIM_WARN_DAYS} hari kerja atau lebih.
          </p>
        </section>
      )}

      {others.length > 0 && (
        <section className={reimbursement.length > 0 ? "break-before-page" : ""}>
          <SectionTitle letter={reimbursement.length > 0 ? "B" : "A"}>Isu Lain di Luar Reimbursement</SectionTitle>
          <div className="grid grid-cols-3 gap-3 items-start">
            {others.map((claim, i) => {
              const age = claimAgeDays(claim, today);
              const pill = claimPill(claim, today);
              const notes = String(claim.catatan || "")
                .split(/\r?\n/)
                .map((line) => line.replace(/^[-•*]\s*/, "").trim())
                .filter(Boolean);
              return (
                <div
                  key={claim.id}
                  className="break-inside-avoid border border-[#e2e5ea] border-t-[3px] border-t-[#00a758] rounded-lg px-3 py-2.5 text-[9px] leading-snug"
                >
                  <div className="flex items-start gap-2 mb-2">
                    <span className="shrink-0 w-5 h-5 rounded-full bg-[#00a758] text-white text-[10px] font-bold flex items-center justify-center">
                      {i + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-[#111827] leading-tight">
                        {claim.namaPasien}
                        {claim.noPolis ? ` (polis ${claim.noPolis})` : ""}
                      </p>
                      <p className="text-[#5b6472]">
                        {[claim.jenis, claim.produk, claim.noReferensi].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                  </div>

                  <p className="text-[8px] font-bold uppercase tracking-wide text-[#5b6472] mb-0.5">Data</p>
                  <ul className="list-disc pl-4 mb-2 space-y-0.5">
                    <li>Agen: {agentNameOf(claim)}</li>
                    <li>
                      Submit {formatDateID(claim.tglSubmit)} · {age} hari kerja
                    </li>
                    {claim.jumlahKlaim !== "" && claim.jumlahKlaim !== undefined && claim.jumlahKlaim !== null && (
                      <li>Jumlah: {formatClaimAmount(claim.mataUang || "IDR", claim.jumlahKlaim)}</li>
                    )}
                  </ul>

                  {notes.length > 0 && (
                    <>
                      <p className="text-[8px] font-bold uppercase tracking-wide text-[#5b6472] mb-0.5">Catatan</p>
                      <ul className="list-disc pl-4 mb-2 space-y-0.5">
                        {notes.map((line, n) => (
                          <li key={n}>{line}</li>
                        ))}
                      </ul>
                    </>
                  )}

                  <p className="text-[8px] font-bold uppercase tracking-wide text-[#5b6472] mb-0.5">Kronologi</p>
                  <ul className="list-disc pl-4 mb-2 space-y-0.5">
                    {claimSegments(claim, today).map((seg) => (
                      <li key={seg.index}>
                        {formatDateID(seg.date)}: {seg.config.label}
                        {seg.note ? ` — ${seg.note}` : ""}
                      </li>
                    ))}
                  </ul>

                  <span
                    className={`inline-block rounded-full px-2 py-0.5 text-[8px] font-bold ${PILL_TONES[pill.tone] || PILL_TONES.gray}`}
                  >
                    {pill.label}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
