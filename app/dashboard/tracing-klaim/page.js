"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import * as store from "@/lib/store";
import Paginated, { stripeClass } from "@/components/Paginated";
import { useAuth } from "@/app/providers";
import ClaimCard from "@/components/ClaimCard";
import ClaimStats from "@/components/ClaimStats";
import {
  CLAIM_WARN_DAYS,
  claimAgeDays,
  computeClaimStats,
  formatDateID,
  isClaimOpen,
  todayISO,
} from "@/lib/claimTracking";

const FILTERS = [
  { key: "aktif", label: "Aktif" },
  { key: "lama", label: `≥ ${CLAIM_WARN_DAYS} hari kerja` },
  { key: "selesai", label: "Sudah ada keputusan" },
  { key: "semua", label: "Semua" },
];

export default function TracingKlaimPage() {
  const { session } = useAuth();
  const [claims, setClaims] = useState([]);
  const [members, setMembers] = useState([]);
  const [syncing, setSyncing] = useState(true);
  const [filter, setFilter] = useState("aktif");
  const [agentFilter, setAgentFilter] = useState("");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState(null);

  const today = todayISO();
  const isAdmin = session?.role === "admin";

  async function loadFreshData() {
    setSyncing(true);
    // Selalu tarik data klaim terbaru dari Google Sheets saat halaman
    // dibuka, supaya status yang baru diinput Admin langsung terlihat.
    await store.refreshClaimsFromSheets();
    setClaims(store.getClaimsForSession(session));
    setMembers(store.getMembers());
    setSyncing(false);
  }

  useEffect(() => {
    if (session) loadFreshData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.memberId]);

  function nameOf(memberId, fallback) {
    return members.find((m) => m.id === memberId)?.name || fallback || "—";
  }

  // Daftar agen yang punya klaim (untuk filter) — hanya muncul kalau lebih dari satu.
  const agentOptions = useMemo(() => {
    const ids = [...new Set(claims.map((c) => c.memberId).filter(Boolean))];
    return ids
      .map((id) => ({ id, name: nameOf(id, claims.find((c) => c.memberId === id)?.memberName) }))
      .sort((a, b) => a.name.localeCompare(b.name, "id", { sensitivity: "base" }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claims, members]);

  const scoped = useMemo(
    () => (agentFilter ? claims.filter((c) => c.memberId === agentFilter) : claims),
    [claims, agentFilter]
  );

  const stats = useMemo(() => computeClaimStats(scoped, today), [scoped, today]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scoped
      .filter((c) => {
        const open = isClaimOpen(c);
        if (filter === "aktif") return open;
        if (filter === "selesai") return !open;
        if (filter === "lama") return open && claimAgeDays(c, today) >= CLAIM_WARN_DAYS;
        return true;
      })
      .filter((c) => {
        if (!q) return true;
        return [c.namaPasien, c.noPolis, c.noReferensi, c.produk, nameOf(c.memberId, c.memberName)]
          .join(" ")
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => {
        // Klaim aktif di atas, yang paling lama berjalan paling atas.
        const openDiff = Number(isClaimOpen(b)) - Number(isClaimOpen(a));
        if (openDiff !== 0) return openDiff;
        return claimAgeDays(b, today) - claimAgeDays(a, today);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scoped, filter, search, today, members]);

  return (
    <div>
      <div className="flex items-start justify-between gap-4 flex-wrap mb-1">
        <h1 className="font-display font-semibold text-2xl sm:text-3xl text-ink">Tracing Klaim</h1>
        <div className="flex gap-2 shrink-0">
          {isAdmin && (
            <Link
              href="/dashboard/admin/tracing-klaim"
              className="bg-brass text-ink text-xs font-semibold px-4 py-2.5 rounded-md hover:bg-brass-light transition-colors"
            >
              Kelola Klaim
            </Link>
          )}
          <button
            onClick={loadFreshData}
            disabled={syncing}
            className="bg-ink text-paper text-xs font-semibold px-4 py-2.5 rounded-md hover:bg-ink-light transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {syncing ? "Memuat…" : "Muat Ulang"}
          </button>
        </div>
      </div>
      <p className="text-sm text-ink/60 mb-6">
        {isAdmin
          ? "Status seluruh klaim agency per "
          : "Status klaim yang di-tag atas nama Anda per "}
        {formatDateID(today)}. Hari kerja dihitung Senin–Jumat sejak tanggal submit.
      </p>

      {agentOptions.length > 1 && (
        <select
          value={agentFilter}
          onChange={(e) => setAgentFilter(e.target.value)}
          className="w-full sm:w-72 rounded-md border border-ink/20 bg-paper px-3.5 py-2.5 text-sm focus:border-brass focus:outline-none mb-6"
        >
          <option value="">Semua agen</option>
          {agentOptions.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      )}

      {syncing && claims.length === 0 ? (
        <div className="bg-card border border-dashed border-ink/20 rounded-lg px-5 py-8 text-center text-sm text-ink/50">
          Memuat data klaim…
        </div>
      ) : claims.length === 0 ? (
        <div className="bg-card border border-dashed border-ink/20 rounded-lg px-5 py-8 text-center text-sm text-ink/50">
          {isAdmin
            ? "Belum ada klaim yang dicatat. Tambahkan lewat tombol Kelola Klaim."
            : "Belum ada klaim yang dicatat untuk Anda. Klaim diinput oleh Admin MPA."}
        </div>
      ) : (
        <>
          <ClaimStats stats={stats} nameOf={nameOf} showAgents={!agentFilter} />

          <h2 className="font-display text-lg text-ink mb-3">Daftar Klaim</h2>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama pasien, no. polis, no. referensi, agen..."
            className="w-full rounded-md border border-ink/20 bg-paper px-3.5 py-2.5 text-sm focus:border-brass focus:outline-none mb-3"
          />
          <div className="flex flex-wrap gap-2 mb-5">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={`text-xs font-semibold px-3.5 py-2 rounded-md border transition-colors ${
                  filter === f.key ? "bg-ink text-paper border-ink" : "text-ink/60 border-ink/20 hover:border-brass"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {visible.length === 0 ? (
            <div className="bg-card border border-dashed border-ink/20 rounded-lg px-5 py-8 text-center text-sm text-ink/50">
              Tidak ada klaim yang cocok dengan filter ini.
            </div>
          ) : (
            <Paginated items={visible} resetKey={`${search}|${filter}|${agentFilter}`} label="klaim">
              {(pageItems) => (
                <div className="space-y-3">
                  {pageItems.map((claim, i) => (
                    <ClaimCard
                      key={claim.id}
                      className={stripeClass(i)}
                      claim={claim}
                      today={today}
                      agentName={nameOf(claim.memberId, claim.memberName)}
                      open={openId === claim.id}
                      onToggle={() => setOpenId(openId === claim.id ? null : claim.id)}
                    />
                  ))}
                </div>
              )}
            </Paginated>
          )}
        </>
      )}
    </div>
  );
}
