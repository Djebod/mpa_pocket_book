"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/app/providers";
import * as store from "@/lib/store";
import Stamp from "@/components/Stamp";
import ValidationBadge from "@/components/ValidationBadge";
import Link from "next/link";
import MenuIcon from "@/components/MenuIcon";
import { getMenuGroups } from "@/components/menu";

export default function MemberDashboardPage() {
  const { session } = useAuth();
  const [summary, setSummary] = useState({ validPoints: 0, unconfirmedPoints: 0 });
  const [activities, setActivities] = useState([]);
  const [preview, setPreview] = useState(null);
  const [query, setQuery] = useState("");
  const [activeGroup, setActiveGroup] = useState("all");

  const groups = useMemo(() => getMenuGroups(session?.role), [session?.role]);
  const menuCount = groups.reduce((n, g) => n + g.items.length, 0);
  const q = query.trim().toLowerCase();
  const shownGroups = groups
    .filter((g) => activeGroup === "all" || g.key === activeGroup)
    .map((g) => ({
      ...g,
      items: g.items.filter((item) => !q || `${item.label} ${item.desc}`.toLowerCase().includes(q)),
    }))
    .filter((g) => g.items.length > 0);

  const categories = store.getActivityCategories();

  useEffect(() => {
    if (!session) return;
    setSummary(store.getMemberPointsSummary(session.memberId));
    setActivities(store.getActivitiesByMember(session.memberId));
  }, [session]);

  const sorted = useMemo(
    () => [...activities].sort((a, b) => (b.date || "").localeCompare(a.date || "")),
    [activities]
  );

  function typeLabel(a) {
    const config = store.getActivityTypeConfig(a.category, a.type);
    return config?.label || a.type;
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-8">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-ink">
            Halo, {session?.name?.split(" ")[0]}
          </h1>
          <p className="text-sm text-ink/60 mt-1">Pilih menu yang ingin dibuka.</p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-ink/10 bg-card px-4 py-2 text-xs text-ink/70 shadow-stamp">
          <span className="h-1.5 w-1.5 rounded-full bg-brass" />
          {menuCount} menu · {groups.length} kelompok
        </span>
      </div>

      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brass mb-3">Poin Aktivitas Anda</p>
      <div className="grid grid-cols-3 gap-3 sm:gap-4 mb-10">
        <div className="rounded-xl bg-ink px-4 py-4 text-white shadow-stamp sm:px-5 sm:py-5">
          <p className="font-mono text-2xl sm:text-3xl">{summary.validPoints}</p>
          <p className="mt-1 text-xs text-white/70">Valid Point</p>
        </div>
        <div className="rounded-xl border border-ink/10 bg-card px-4 py-4 shadow-stamp sm:px-5 sm:py-5">
          <p className="font-mono text-2xl sm:text-3xl text-brass">{summary.unconfirmedPoints}</p>
          <p className="mt-1 text-xs text-ink/60">Unconfirmed Point</p>
        </div>
        <div className="rounded-xl border border-ink/10 bg-card px-4 py-4 shadow-stamp sm:px-5 sm:py-5">
          <p className="font-mono text-2xl sm:text-3xl text-rust">{summary.invalidPoints ?? 0}</p>
          <p className="mt-1 text-xs text-ink/60">Tidak Valid</p>
        </div>
      </div>

      <label className="relative block mb-4">
        <span className="sr-only">Cari menu</span>
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink/40">
          <MenuIcon name="search" className="w-5 h-5" />
        </span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari menu… misal: produk, klaim, komisi"
          className="w-full rounded-xl border border-ink/15 bg-card py-3.5 pl-12 pr-4 text-sm text-charcoal shadow-stamp placeholder:text-ink/40 focus:border-brass focus:outline-none"
        />
      </label>

      <div className="flex flex-wrap gap-2 mb-8">
        {[{ key: "all", label: "Semua", count: null }, ...groups.map((g) => ({ key: g.key, label: g.label, count: g.items.length }))].map(
          (chip) => {
            const active = activeGroup === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                onClick={() => setActiveGroup(chip.key)}
                aria-pressed={active}
                className={`rounded-full border px-4 py-2 text-xs font-medium transition-colors ${
                  active
                    ? "border-ink bg-ink text-white"
                    : "border-ink/15 bg-card text-ink/75 hover:border-brass hover:text-ink"
                }`}
              >
                {chip.label}
                {chip.count !== null && (
                  <span className={`ml-1.5 ${active ? "text-white/60" : "text-ink/40"}`}>{chip.count}</span>
                )}
              </button>
            );
          }
        )}
      </div>

      {shownGroups.length === 0 ? (
        <div className="mb-10 rounded-xl border border-dashed border-ink/20 bg-card px-5 py-8 text-center text-sm text-ink/50">
          Tidak ada menu yang cocok dengan &quot;{query}&quot;.
        </div>
      ) : (
        shownGroups.map((group) => (
          <section key={group.key} className="mb-8">
            <div className="mb-3 flex items-center gap-3">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brass">{group.label}</h2>
              <span className="h-px flex-1 bg-ink/10" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {group.items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group flex items-center gap-3 rounded-xl border border-ink/10 bg-card px-4 py-3.5 shadow-stamp transition hover:-translate-y-0.5 hover:border-brass/50 hover:shadow-md"
                >
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${item.tintClass}`}>
                    <MenuIcon name={item.icon} className="w-5 h-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-charcoal group-hover:text-ink">
                      {item.label}
                    </span>
                    <span className="block truncate text-xs text-ink/55">{item.desc}</span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        ))
      )}

      <div className="mb-3 mt-10 flex items-center gap-3">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brass">Detail Aktivitas</h2>
        <span className="text-xs text-ink/45">{activities.length} tercatat</span>
        <span className="h-px flex-1 bg-ink/10" />
      </div>

      {sorted.length === 0 ? (
        <div className="bg-card border border-dashed border-ink/20 rounded-lg px-5 py-8 text-center text-sm text-ink/50">
          Belum ada aktivitas tercatat. Mulai catat aktivitas pertama Anda.
        </div>
      ) : (
        <div className="overflow-x-auto bg-card border border-ink/10 rounded-lg shadow-stamp">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left border-b border-ink/10 text-ink/50 text-xs uppercase tracking-wide select-none">
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">Jalur</th>
                <th className="px-4 py-3">Aktivitas</th>
                <th className="px-4 py-3">Kontak</th>
                <th className="px-4 py-3">Poin</th>
                <th className="px-4 py-3">Bukti</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((a) => (
                <tr key={a.id} className="border-b border-ink/5 last:border-0 align-top">
                  <td className="px-4 py-3 font-mono text-xs text-charcoal/70 whitespace-nowrap">{a.date}</td>
                  <td className="px-4 py-3">
                    <span className="text-xs text-ink/60">
                      {categories.find((c) => c.key === a.category)?.label || a.category}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <Stamp type={typeLabel(a)} category={a.category} small />
                  </td>
                  <td className="px-4 py-3 text-charcoal/70">
                    {a.contactName && <p className="text-xs">{a.contactName}</p>}
                    {a.contactProfession && <p className="text-xs text-ink/45">{a.contactProfession}</p>}
                    {!a.contactName && !a.contactProfession && "—"}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-brass">{a.points}</td>
                  <td className="px-4 py-3 text-charcoal/70">
                    {a.productSold && (
                      <p className="text-xs mb-1">
                        {a.productSold}
                        {a.premiumNominal ? ` · Rp${Number(a.premiumNominal).toLocaleString("id-ID")}/th` : ""}
                      </p>
                    )}
                    {a.photo ? (
                      <button onClick={() => setPreview(a.photo)}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={a.photo} alt="" className="w-10 h-10 rounded object-cover hover:opacity-80" />
                      </button>
                    ) : (
                      !a.productSold && "—"
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <ValidationBadge validated={a.validated} invalid={a.invalid} small />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {preview && (
        <div
          className="fixed inset-0 bg-ink/80 flex items-center justify-center p-6 z-50"
          onClick={() => setPreview(null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="Foto aktivitas" className="max-w-full max-h-full rounded-lg shadow-2xl" />
        </div>
      )}
    </div>
  );
}
