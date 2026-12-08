"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import * as store from "@/lib/store";
import { useAuth } from "@/app/providers";
import ClaimCard from "@/components/ClaimCard";
import {
  CLAIM_CURRENCIES,
  CLAIM_STATUSES,
  CLAIM_TYPES,
  CLAIM_WARN_DAYS,
  claimAgeDays,
  currentEntry,
  formatClaimAmount,
  formatDateID,
  getStatusConfig,
  isClaimOpen,
  parseClaimAmount,
  sortHistory,
  todayISO,
} from "@/lib/claimTracking";
import { exportClaimsToExcel } from "@/lib/exportExcel";

const INPUT_CLASS =
  "w-full rounded-md border border-ink/20 bg-paper px-3.5 py-2.5 text-sm focus:border-brass focus:outline-none";

function emptyForm() {
  return {
    memberId: "",
    jenis: CLAIM_TYPES[0],
    namaPasien: "",
    noPolis: "",
    produk: "",
    terbitPolis: "",
    noReferensi: "",
    tglSubmit: todayISO(),
    mataUang: "IDR",
    jumlahKlaim: "",
    initialStatus: "diajukan",
    catatan: "",
  };
}

function Field({ label, required, children, className = "" }) {
  return (
    <div className={className}>
      <label className="block text-sm font-semibold text-ink mb-1.5">
        {label} {required && <span className="text-rust">*</span>}
      </label>
      {children}
    </div>
  );
}

export default function AdminTracingKlaimPage() {
  const { session } = useAuth();
  const [claims, setClaims] = useState([]);
  const [members, setMembers] = useState([]);
  const [syncing, setSyncing] = useState(true);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [showClosed, setShowClosed] = useState(false);
  const [openId, setOpenId] = useState(null);
  // Form "Update Status" milik klaim yang sedang dibuka.
  const [statusForm, setStatusForm] = useState({ status: "", date: todayISO(), note: "" });
  const [statusError, setStatusError] = useState("");

  const today = todayISO();

  function refresh() {
    setClaims(store.getClaims());
    setMembers(store.getVisibleMembers(session?.email));
  }

  async function loadFreshData() {
    setSyncing(true);
    // Tarik data terbaru dulu supaya tidak bekerja di atas data basi
    // (mis. Admin lain baru saja mengubah status klaim yang sama).
    await store.refreshClaimsFromSheets();
    refresh();
    setSyncing(false);
  }

  useEffect(() => {
    loadFreshData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cegah halaman ditutup / di-refresh selagi masih mengirim ke Google Sheets.
  useEffect(() => {
    function handleBeforeUnload(e) {
      if (saving) {
        e.preventDefault();
        e.returnValue = "";
      }
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [saving]);

  const memberOptions = useMemo(
    () => [...members].sort((a, b) => (a.name || "").localeCompare(b.name || "", "id", { sensitivity: "base" })),
    [members]
  );

  // Saran isian Produk dari klaim-klaim sebelumnya (MUHC, MPA, ...).
  const produkOptions = useMemo(
    () => [...new Set(claims.map((c) => (c.produk || "").trim()).filter(Boolean))].sort(),
    [claims]
  );

  function nameOf(memberId, fallback) {
    return members.find((m) => m.id === memberId)?.name || fallback || "—";
  }

  function set(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  function resetForm() {
    setForm(emptyForm());
    setEditingId(null);
    setError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    const member = members.find((m) => m.id === form.memberId);
    if (!member) return setError("Pilih agen (member) asal klaim ini.");
    if (!form.namaPasien.trim()) return setError("Nama pasien / nasabah wajib diisi.");
    if (!form.tglSubmit) return setError("Tanggal submit wajib diisi.");
    if (form.tglSubmit > today) return setError("Tanggal submit tidak boleh di masa depan.");

    let jumlahKlaim = "";
    if (form.jumlahKlaim.trim()) {
      const parsed = parseClaimAmount(form.jumlahKlaim, form.mataUang);
      if (parsed === null) return setError("Jumlah klaim tidak valid. Isi dengan angka saja.");
      jumlahKlaim = String(parsed);
    }

    const payload = {
      memberId: member.id,
      memberName: member.name,
      jenis: form.jenis,
      namaPasien: form.namaPasien.trim(),
      noPolis: form.noPolis.trim(),
      produk: form.produk.trim(),
      terbitPolis: form.terbitPolis,
      noReferensi: form.noReferensi.trim(),
      tglSubmit: form.tglSubmit,
      mataUang: form.mataUang,
      jumlahKlaim,
      catatan: form.catatan.trim(),
    };

    setSaving(true);
    try {
      if (editingId) {
        const existing = claims.find((c) => c.id === editingId);
        const history = sortHistory(existing?.history);
        // Tanggal submit = tanggal entri riwayat pertama; tidak boleh
        // melewati tahap berikutnya yang sudah tercatat.
        if (history[1] && form.tglSubmit > history[1].date) {
          throw new Error(
            `Tanggal submit tidak boleh setelah tahap berikutnya (${formatDateID(history[1].date)}). Hapus dulu tahap itu kalau memang salah.`
          );
        }
        const nextHistory = history.length
          ? [{ ...history[0], date: form.tglSubmit }, ...history.slice(1)]
          : [{ status: "diajukan", date: form.tglSubmit, note: "", by: session?.name || "", at: new Date().toISOString() }];
        await store.updateClaim(editingId, { ...payload, history: nextHistory }, { by: session?.name || "" });
      } else {
        const created = await store.addClaim(payload, { initialStatus: form.initialStatus, by: session?.name || "" });
        setOpenId(created.id);
      }
      refresh();
      resetForm();
    } catch (err) {
      setError(err.message || "Gagal menyimpan. Coba lagi.");
    }
    setSaving(false);
  }

  function handleEdit(claim) {
    setForm({
      memberId: claim.memberId || "",
      jenis: claim.jenis || CLAIM_TYPES[0],
      namaPasien: claim.namaPasien || "",
      noPolis: claim.noPolis || "",
      produk: claim.produk || "",
      terbitPolis: claim.terbitPolis || "",
      noReferensi: claim.noReferensi || "",
      tglSubmit: claim.tglSubmit || todayISO(),
      mataUang: claim.mataUang || "IDR",
      jumlahKlaim:
        claim.jumlahKlaim === "" || claim.jumlahKlaim === undefined
          ? ""
          : (claim.mataUang || "IDR") === "IDR"
          ? Number(claim.jumlahKlaim).toLocaleString("id-ID", { maximumFractionDigits: 2 })
          : // Tanpa pemisah ribuan, supaya "1.254" tidak terbaca ulang sebagai 1,254.
            String(claim.jumlahKlaim).replace(".", ","),
      initialStatus: "diajukan",
      catatan: claim.catatan || "",
    });
    setEditingId(claim.id);
    setError("");
    setTimeout(() => {
      document.getElementById("claim-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  }

  async function handleDelete(claim) {
    if (!confirm(`Hapus klaim "${claim.namaPasien}" beserta seluruh riwayatnya?`)) return;
    setSaving(true);
    try {
      await store.deleteClaim(claim.id);
      refresh();
      if (editingId === claim.id) resetForm();
    } catch (err) {
      setStatusError(err.message || "Gagal menghapus. Coba lagi.");
    }
    setSaving(false);
  }

  function toggleOpen(claim) {
    if (openId === claim.id) {
      setOpenId(null);
      return;
    }
    setOpenId(claim.id);
    setStatusForm({ status: "", date: todayISO(), note: "" });
    setStatusError("");
  }

  async function handleAddStatus(e, claim) {
    e.preventDefault();
    setStatusError("");
    const last = currentEntry(claim);
    if (!statusForm.status) return setStatusError("Pilih status barunya.");
    if (!statusForm.date) return setStatusError("Tanggal perubahan status wajib diisi.");
    if (statusForm.date > today) return setStatusError("Tanggal tidak boleh di masa depan.");
    if (last && statusForm.date < last.date) {
      return setStatusError(`Tanggal tidak boleh sebelum status terakhir (${formatDateID(last.date)}).`);
    }
    setSaving(true);
    try {
      await store.addClaimStatus(claim.id, {
        status: statusForm.status,
        date: statusForm.date,
        note: statusForm.note.trim(),
        by: session?.name || "",
      });
      refresh();
      setStatusForm({ status: "", date: todayISO(), note: "" });
    } catch (err) {
      setStatusError(err.message || "Gagal menyimpan. Coba lagi.");
    }
    setSaving(false);
  }

  async function handleRemoveEntry(claim, index) {
    if (!confirm("Hapus tahap ini dari riwayat klaim?")) return;
    setSaving(true);
    setStatusError("");
    try {
      await store.removeClaimStatus(claim.id, index, { by: session?.name || "" });
      refresh();
    } catch (err) {
      setStatusError(err.message || "Gagal menghapus. Coba lagi.");
    }
    setSaving(false);
  }

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return claims
      .filter((c) => showClosed || isClaimOpen(c))
      .filter((c) => {
        if (!q) return true;
        return [c.namaPasien, c.noPolis, c.noReferensi, c.produk, nameOf(c.memberId, c.memberName)]
          .join(" ")
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => {
        const openDiff = Number(isClaimOpen(b)) - Number(isClaimOpen(a));
        if (openDiff !== 0) return openDiff;
        return claimAgeDays(b, today) - claimAgeDays(a, today);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claims, members, search, showClosed, today]);

  const closedCount = claims.filter((c) => !isClaimOpen(c)).length;

  // Ekspor selalu mengikuti daftar yang sedang tampil (pencarian + centang).
  function handleExportExcel() {
    exportClaimsToExcel(visible, { agentNameOf: (c) => nameOf(c.memberId, c.memberName), today });
  }

  function handleExportPdf() {
    // Judul dokumen = nama file bawaan saat "Simpan sebagai PDF".
    const previousTitle = document.title;
    document.title = `tracing-klaim-${today}`;
    window.addEventListener("afterprint", () => (document.title = previousTitle), { once: true });
    window.print();
  }

  return (
    <div>
      <style>{`
        .print-only { display: none; }
        @media print {
          @page { size: A4 landscape; margin: 10mm; }
          aside, header { display: none !important; }
          main { padding: 0 !important; max-width: 100% !important; }
          .no-print { display: none !important; }
          .print-only { display: block; }
          .print-only tr { break-inside: avoid; }
        }
      `}</style>

      <div className="print-only text-black">
        <h1 className="text-lg font-bold mb-0.5">Laporan Tracing Klaim</h1>
        <p className="text-[10px] mb-3">
          Dicetak {formatDateID(today)} · {visible.length} klaim ·{" "}
          {showClosed ? "termasuk yang sudah ada keputusan" : "hanya klaim yang masih berjalan"}
          {search.trim() ? ` · pencarian: "${search.trim()}"` : ""} · umur dihitung dalam hari kerja sejak tanggal submit
        </p>
        <table className="w-full border-collapse text-[9px] leading-snug">
          <thead>
            <tr className="text-left">
              {["No", "Pasien / Nasabah", "Agen", "No. Polis", "Produk", "No. Referensi", "Tgl Submit", "Jumlah Klaim", "Status Saat Ini", "Umur"].map(
                (h) => (
                  <th key={h} className="border border-black/40 bg-black/5 px-1.5 py-1 font-semibold">
                    {h}
                  </th>
                )
              )}
            </tr>
          </thead>
          <tbody>
            {visible.map((claim, i) => {
              const last = currentEntry(claim);
              const age = claimAgeDays(claim, today);
              const cell = "border border-black/40 px-1.5 py-1 align-top";
              return (
                <tr key={claim.id}>
                  <td className={cell}>{i + 1}</td>
                  <td className={cell}>
                    <span className="font-semibold">{claim.namaPasien}</span>
                    <br />
                    {claim.jenis}
                  </td>
                  <td className={cell}>{nameOf(claim.memberId, claim.memberName)}</td>
                  <td className={cell}>{claim.noPolis || "—"}</td>
                  <td className={cell}>{claim.produk || "—"}</td>
                  <td className={cell}>{claim.noReferensi || "—"}</td>
                  <td className={`${cell} whitespace-nowrap`}>{formatDateID(claim.tglSubmit)}</td>
                  <td className={`${cell} whitespace-nowrap text-right`}>
                    {formatClaimAmount(claim.mataUang || "IDR", claim.jumlahKlaim)}
                  </td>
                  <td className={cell}>
                    {last ? getStatusConfig(last.status).label : "—"}
                    {last && (
                      <>
                        <br />
                        sejak {formatDateID(last.date)}
                        {last.note ? ` — ${last.note}` : ""}
                      </>
                    )}
                  </td>
                  <td className={`${cell} whitespace-nowrap text-right ${isClaimOpen(claim) && age >= CLAIM_WARN_DAYS ? "font-bold" : ""}`}>
                    {age} hari
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex items-start justify-between gap-4 flex-wrap mb-1 no-print">
        <h1 className="font-display italic text-2xl sm:text-3xl text-ink">Kelola Tracing Klaim</h1>
        <div className="flex gap-2 shrink-0">
          <Link
            href="/dashboard/tracing-klaim"
            className="bg-brass text-ink text-xs font-semibold px-4 py-2.5 rounded-md hover:bg-brass-light transition-colors"
          >
            Lihat Statistik
          </Link>
          <button
            onClick={loadFreshData}
            disabled={syncing || saving}
            className="bg-ink text-paper text-xs font-semibold px-4 py-2.5 rounded-md hover:bg-ink-light transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {syncing ? "Memuat…" : "Muat Ulang"}
          </button>
        </div>
      </div>
      <p className="text-sm text-ink/60 mb-8 no-print">
        Catat klaim yang disubmit ke Manulife dan tag ke agen asalnya. Setiap kali ada perkembangan, buka klaimnya
        lalu isi Update Status beserta tanggalnya, supaya lamanya tiap tahap ikut terhitung.
      </p>

      <form
        id="claim-form"
        onSubmit={handleSubmit}
        className="bg-card border border-ink/10 rounded-lg shadow-stamp px-4 sm:px-6 py-5 sm:py-6 mb-10 perforated no-print"
      >
        <h2 className="font-display text-lg text-ink mb-4">{editingId ? "Ubah Data Klaim" : "Tambah Klaim Baru"}</h2>

        <div className="grid sm:grid-cols-2 gap-4 mb-4">
          <Field label="Agen (asal klaim)" required>
            <select value={form.memberId} onChange={(e) => set("memberId", e.target.value)} className={INPUT_CLASS}>
              <option value="">Pilih member…</option>
              {memberOptions.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Jenis" required>
            <select value={form.jenis} onChange={(e) => set("jenis", e.target.value)} className={INPUT_CLASS}>
              {CLAIM_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Nama Pasien / Nasabah" required>
            <input value={form.namaPasien} onChange={(e) => set("namaPasien", e.target.value)} className={INPUT_CLASS} />
          </Field>
          <Field label="No. Polis">
            <input
              value={form.noPolis}
              onChange={(e) => set("noPolis", e.target.value)}
              inputMode="numeric"
              className={INPUT_CLASS}
            />
          </Field>
          <Field label="Produk">
            <input
              value={form.produk}
              onChange={(e) => set("produk", e.target.value)}
              list="claim-produk-options"
              placeholder="mis. MUHC, MPA"
              className={INPUT_CLASS}
            />
            <datalist id="claim-produk-options">
              {produkOptions.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </Field>
          <Field label="Terbit Polis">
            <input
              type="date"
              value={form.terbitPolis}
              max={today}
              onChange={(e) => set("terbitPolis", e.target.value)}
              className={INPUT_CLASS}
            />
          </Field>
          <Field label="No. Referensi Klaim">
            <input
              value={form.noReferensi}
              onChange={(e) => set("noReferensi", e.target.value)}
              placeholder="mis. MLI-261106-3AC4B1"
              className={INPUT_CLASS}
            />
          </Field>
          <Field label="Tanggal Submit" required>
            <input
              type="date"
              value={form.tglSubmit}
              max={today}
              onChange={(e) => set("tglSubmit", e.target.value)}
              className={INPUT_CLASS}
            />
          </Field>
          <Field label="Jumlah Klaim">
            <div className="flex gap-2">
              <select
                value={form.mataUang}
                onChange={(e) => set("mataUang", e.target.value)}
                className={`${INPUT_CLASS} !w-24 shrink-0`}
                aria-label="Mata uang"
              >
                {CLAIM_CURRENCIES.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.key}
                  </option>
                ))}
              </select>
              <input
                value={form.jumlahKlaim}
                onChange={(e) => set("jumlahKlaim", e.target.value)}
                inputMode="decimal"
                placeholder="mis. 1.254.800"
                className={INPUT_CLASS}
              />
            </div>
          </Field>
          {!editingId && (
            <Field label="Status Saat Ini" required>
              <select
                value={form.initialStatus}
                onChange={(e) => set("initialStatus", e.target.value)}
                className={INPUT_CLASS}
              >
                {CLAIM_STATUSES.filter((s) => !s.final).map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </Field>
          )}
        </div>

        <Field label="Catatan" className="mb-5">
          <textarea
            value={form.catatan}
            onChange={(e) => set("catatan", e.target.value)}
            rows={2}
            placeholder="Kronologi singkat atau hal yang perlu diperhatikan (opsional)"
            className={INPUT_CLASS}
          />
        </Field>

        {error && <p className="text-sm text-rust mb-4">{error}</p>}

        <div className="flex gap-3 items-center">
          <button
            type="submit"
            disabled={saving}
            className="bg-brass text-ink font-semibold text-sm px-5 py-2.5 rounded-md hover:bg-brass-light transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {saving ? "Menyimpan…" : editingId ? "Simpan Perubahan" : "Tambah Klaim"}
          </button>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-sm font-semibold text-ink/60 hover:text-ink px-3">
              Batal
            </button>
          )}
        </div>
        {saving && (
          <p className="text-xs text-ink/45 mt-2">
            Jangan tutup atau refresh halaman ini dulu — sedang mengirim ke Google Sheets…
          </p>
        )}
      </form>

      <div className="flex flex-wrap items-center gap-3 mb-5 no-print">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama pasien, no. polis, no. referensi, agen..."
          className="flex-1 min-w-[14rem] rounded-md border border-ink/20 bg-paper px-3.5 py-2.5 text-sm focus:border-brass focus:outline-none"
        />
        <label className="flex items-center gap-2 text-sm text-charcoal cursor-pointer">
          <input
            type="checkbox"
            checked={showClosed}
            onChange={(e) => setShowClosed(e.target.checked)}
            className="accent-brass w-4 h-4"
          />
          Tampilkan yang sudah ada keputusan ({closedCount})
        </label>
        <div className="flex gap-2 ml-auto">
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={visible.length === 0}
            title="Unduh daftar yang sedang tampil sebagai file Excel"
            className="bg-ink text-paper text-xs font-semibold px-4 py-2.5 rounded-md hover:bg-ink-light transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          >
            Unduh Excel ({visible.length})
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={visible.length === 0}
            title="Cetak / simpan daftar yang sedang tampil sebagai PDF"
            className="bg-brass text-ink text-xs font-semibold px-4 py-2.5 rounded-md hover:bg-brass-light transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          >
            Unduh PDF ({visible.length})
          </button>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="bg-card border border-dashed border-ink/20 rounded-lg px-5 py-8 text-center text-sm text-ink/50 no-print">
          {syncing
            ? "Memuat data klaim…"
            : claims.length === 0
            ? "Belum ada klaim. Tambahkan lewat form di atas."
            : "Tidak ada klaim yang cocok."}
        </div>
      ) : (
        <div className="space-y-3 no-print">
          {visible.map((claim) => {
            const last = currentEntry(claim);
            return (
              <ClaimCard
                key={claim.id}
                claim={claim}
                today={today}
                agentName={nameOf(claim.memberId, claim.memberName)}
                open={openId === claim.id}
                onToggle={() => toggleOpen(claim)}
                onRemoveEntry={saving ? undefined : (index) => handleRemoveEntry(claim, index)}
              >
                <form onSubmit={(e) => handleAddStatus(e, claim)}>
                  <p className="text-sm font-semibold text-ink mb-3">Update Status</p>
                  <div className="grid sm:grid-cols-2 gap-3 mb-3">
                    <select
                      value={statusForm.status}
                      onChange={(e) => setStatusForm({ ...statusForm, status: e.target.value })}
                      className={INPUT_CLASS}
                      aria-label="Status baru"
                    >
                      <option value="">Pilih status baru…</option>
                      {CLAIM_STATUSES.filter((s) => s.key !== last?.status).map((s) => (
                        <option key={s.key} value={s.key}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="date"
                      value={statusForm.date}
                      min={last?.date}
                      max={today}
                      onChange={(e) => setStatusForm({ ...statusForm, date: e.target.value })}
                      className={INPUT_CLASS}
                      aria-label="Tanggal perubahan status"
                    />
                  </div>
                  <textarea
                    value={statusForm.note}
                    onChange={(e) => setStatusForm({ ...statusForm, note: e.target.value })}
                    rows={2}
                    placeholder="Keterangan, mis. kekurangan: surat rujukan dokter untuk pemeriksaan lab"
                    className={`${INPUT_CLASS} mb-3`}
                  />
                  {statusError && <p className="text-sm text-rust mb-3">{statusError}</p>}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <button
                      type="submit"
                      disabled={saving}
                      className="bg-ink text-paper font-semibold text-sm px-5 py-2.5 rounded-md hover:bg-ink-light transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {saving ? "Menyimpan…" : "Simpan Status"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEdit(claim)}
                      className="text-xs font-semibold text-ink/60 hover:text-brass"
                    >
                      Ubah data klaim
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(claim)}
                      disabled={saving}
                      className="text-xs font-semibold text-rust/70 hover:text-rust"
                    >
                      Hapus klaim
                    </button>
                  </div>
                </form>
              </ClaimCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
