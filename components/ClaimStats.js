"use client";

import { CLAIM_LIMIT_DAYS, CLAIM_PARTIES, CLAIM_WARN_DAYS, formatDays } from "@/lib/claimTracking";

function Tile({ value, label, tone }) {
  const color = tone === "red" ? "text-rust" : tone === "blue" ? "text-blue-800" : tone === "amber" ? "text-amber-700" : "text-ink";
  return (
    <div className="bg-card border border-ink/10 rounded-lg px-4 py-4 shadow-stamp">
      <p className={`font-mono text-3xl font-semibold leading-none ${color}`}>{value}</p>
      <p className="text-xs text-ink/60 mt-2 leading-snug">{label}</p>
    </div>
  );
}

/**
 * Statistik Tracing Klaim: ringkasan, "macet di tahap mana", "lama di
 * tahap mana", pembagian waktu Manulife vs Nasabah/Agen, dan (opsional)
 * rekap per agen. `stats` = hasil computeClaimStats().
 */
export default function ClaimStats({ stats, nameOf, showAgents }) {
  if (stats.total === 0) return null;

  const stuckStage = [...stats.stages].filter((s) => s.openNow > 0).sort((a, b) => b.openNow - a.openNow)[0];
  const slowStage = [...stats.stages].sort((a, b) => b.avgDays - a.avgDays)[0];
  const maxOpen = Math.max(1, ...stats.stages.map((s) => s.openNow));
  const maxAvg = Math.max(1, ...stats.stages.map((s) => s.avgDays));

  const partyTotal = stats.parties.manulife + stats.parties.nasabah;
  const manulifePct = partyTotal ? Math.round((stats.parties.manulife / partyTotal) * 100) : 0;

  return (
    <div className="mb-10">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <Tile value={stats.open} label="Klaim aktif, belum ada keputusan" />
        <Tile value={stats.waitingManulife} label="Sedang menunggu Manulife" tone="blue" />
        <Tile value={stats.overWarn} label={`Sudah berjalan ${CLAIM_WARN_DAYS} hari kerja atau lebih`} tone="red" />
        <Tile
          value={formatDays(stats.avgResolveDays)}
          label={
            stats.closedCount
              ? `Rata-rata hari kerja sampai selesai (${stats.closedCount} klaim)`
              : "Rata-rata hari kerja sampai selesai (belum ada klaim selesai)"
          }
        />
      </div>

      {(stats.waitingNasabah > 0 || stats.overLimit > 0) && (
        <p className="text-sm text-charcoal/80 mb-6">
          {stats.waitingNasabah > 0 && (
            <>
              <span className="font-semibold text-amber-700">{stats.waitingNasabah} klaim</span> menunggu dokumen dari
              nasabah / agen.{" "}
            </>
          )}
          {stats.overLimit > 0 && (
            <>
              <span className="font-semibold text-rust">{stats.overLimit} klaim</span> sudah lewat batas{" "}
              {CLAIM_LIMIT_DAYS} hari kerja.
            </>
          )}
        </p>
      )}

      {stats.stages.length > 0 && (
        <div className="bg-card border border-ink/10 rounded-lg shadow-stamp px-4 sm:px-6 py-5 mb-6">
          <h2 className="font-display text-lg text-ink mb-1">Macet dan lama di tahap mana</h2>
          <p className="text-sm text-charcoal/80 mb-5">
            {stuckStage ? (
              <>
                Paling banyak tertahan di <span className="font-semibold text-ink">{stuckStage.label}</span> (
                {stuckStage.openNow} klaim aktif).{" "}
              </>
            ) : (
              <>Tidak ada klaim aktif saat ini. </>
            )}
            {slowStage && slowStage.avgDays > 0 && (
              <>
                Tahap paling lama: <span className="font-semibold text-ink">{slowStage.label}</span>, rata-rata{" "}
                {formatDays(slowStage.avgDays)} hari kerja per klaim.
              </>
            )}
          </p>

          <div className="space-y-5">
            {stats.stages.map((stage) => (
              <div key={stage.key}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 mb-1.5">
                  <p className="text-sm font-semibold text-ink">{stage.label}</p>
                  <p className="text-[11px] text-ink/50">menunggu {CLAIM_PARTIES[stage.party] || CLAIM_PARTIES.manulife}</p>
                </div>
                <div className="grid sm:grid-cols-2 gap-x-6 gap-y-2">
                  <div>
                    <div className="h-2 rounded-full bg-paper-dark overflow-hidden">
                      <div
                        className="h-full rounded-full bg-ink-light"
                        style={{ width: `${(stage.openNow / maxOpen) * 100}%` }}
                      />
                    </div>
                    <p className="text-xs text-ink/60 mt-1">
                      <span className="font-semibold text-ink">{stage.openNow}</span> klaim sedang di tahap ini
                    </p>
                  </div>
                  <div>
                    <div className="h-2 rounded-full bg-paper-dark overflow-hidden">
                      <div
                        className={`h-full rounded-full ${stage.avgDays >= CLAIM_WARN_DAYS ? "bg-rust" : "bg-brass"}`}
                        style={{ width: `${(stage.avgDays / maxAvg) * 100}%` }}
                      />
                    </div>
                    <p className="text-xs text-ink/60 mt-1">
                      rata-rata <span className="font-semibold text-ink">{formatDays(stage.avgDays)}</span> hari kerja ·
                      terlama {stage.maxDays} · {stage.visits} kali
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {partyTotal > 0 && (
            <div className="mt-6 pt-5 border-t border-ink/10">
              <p className="text-sm font-semibold text-ink mb-2">Waktu tunggu ada di pihak siapa</p>
              <div className="flex h-3 rounded-full overflow-hidden bg-paper-dark">
                <div className="bg-blue-600" style={{ width: `${manulifePct}%` }} />
                <div className="bg-amber-500" style={{ width: `${100 - manulifePct}%` }} />
              </div>
              <div className="flex flex-wrap gap-x-5 gap-y-1 mt-2 text-xs text-ink/70">
                <span>
                  <span className="inline-block w-2.5 h-2.5 rounded-sm bg-blue-600 mr-1.5 align-middle" />
                  {CLAIM_PARTIES.manulife}: <span className="font-semibold text-ink">{stats.parties.manulife}</span> hari
                  kerja ({manulifePct}%)
                </span>
                <span>
                  <span className="inline-block w-2.5 h-2.5 rounded-sm bg-amber-500 mr-1.5 align-middle" />
                  {CLAIM_PARTIES.nasabah}: <span className="font-semibold text-ink">{stats.parties.nasabah}</span> hari
                  kerja ({100 - manulifePct}%)
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {showAgents && stats.agents.length > 1 && (
        <div className="bg-card border border-ink/10 rounded-lg shadow-stamp px-4 sm:px-6 py-5">
          <h2 className="font-display text-lg text-ink mb-3">Per Agen</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left font-mono text-[10px] uppercase tracking-wide text-ink/45 border-b border-ink/10">
                  <th className="py-2 pr-3 font-normal">Agen</th>
                  <th className="py-2 px-3 font-normal text-right">Total</th>
                  <th className="py-2 px-3 font-normal text-right">Aktif</th>
                  <th className="py-2 px-3 font-normal text-right">≥ {CLAIM_WARN_DAYS} hari</th>
                  <th className="py-2 pl-3 font-normal text-right">Rata-rata umur aktif</th>
                </tr>
              </thead>
              <tbody>
                {stats.agents.map((a) => (
                  <tr key={a.memberId || a.fallbackName} className="border-b border-ink/5 last:border-0">
                    <td className="py-2 pr-3 text-ink">{nameOf(a.memberId, a.fallbackName)}</td>
                    <td className="py-2 px-3 text-right font-mono">{a.total}</td>
                    <td className="py-2 px-3 text-right font-mono">{a.open}</td>
                    <td className={`py-2 px-3 text-right font-mono ${a.overWarn > 0 ? "text-rust font-semibold" : ""}`}>
                      {a.overWarn}
                    </td>
                    <td className="py-2 pl-3 text-right font-mono">{a.open ? formatDays(a.avgOpenAge) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
