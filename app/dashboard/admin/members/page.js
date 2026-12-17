"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/app/providers";
import * as store from "@/lib/store";
import Paginated, { stripeClass } from "@/components/Paginated";
import { isSuperAdminEmail } from "@/lib/admins";
import { exportMembersToExcel } from "@/lib/exportExcel";
import { isMemberActive, memberOptionLabel } from "@/lib/memberStatus";

const STATUS_FILTERS = [
  { key: "aktif", label: "Aktif" },
  { key: "nonaktif", label: "Nonaktif" },
  { key: "semua", label: "Semua" },
];

const emptyForm = { name: "", email: "", phone: "", role: "member", directLeaderId: "" };

export default function AdminMembersPage() {
  const { session } = useAuth();
  const [members, setMembers] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState("name");
  const [sortDir, setSortDir] = useState("asc");
  const [statusFilter, setStatusFilter] = useState("aktif");
  const [busyId, setBusyId] = useState(null);
  const [rowError, setRowError] = useState("");

  function refresh() {
    if (!session) return;
    setMembers(store.getVisibleMembers(session.email));
  }

  useEffect(refresh, [session]);

  function handleSort(key) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function sortIndicator(key) {
    if (sortKey !== key) return "";
    return sortDir === "asc" ? " ▲" : " ▼";
  }

  const visibleMembers = useMemo(() => {
    const leaderName = (id) => members.find((x) => x.id === id)?.name || "";
    const q = search.trim().toLowerCase();

    let list = members;
    if (statusFilter !== "semua") {
      list = list.filter((m) => isMemberActive(m) === (statusFilter === "aktif"));
    }
    if (q) {
      list = list.filter((m) =>
        `${m.name} ${m.email} ${m.phone || ""}`.toLowerCase().includes(q)
      );
    }

    const getValue = (m) => {
      switch (sortKey) {
        case "email":
          return m.email || "";
        case "phone":
          return m.phone || "";
        case "role":
          return store.getEffectiveRole(m);
        case "directLeader":
          return leaderName(m.directLeaderId);
        case "name":
        default:
          return m.name || "";
      }
    };

    return [...list].sort((a, b) => {
      const cmp = getValue(a).toLowerCase().localeCompare(getValue(b).toLowerCase());
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [members, search, sortKey, sortDir, statusFilter]);

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
    setError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!form.name.trim() || !form.email.trim()) {
      setError("Nama dan email wajib diisi.");
      return;
    }
    const duplicate = store
      .getMembers()
      .find((m) => m.email.toLowerCase() === form.email.trim().toLowerCase() && m.id !== editingId);
    if (duplicate) {
      setError(
        isMemberActive(duplicate)
          ? "Email sudah terdaftar untuk member lain."
          : `Email sudah terdaftar atas nama ${duplicate.name} (nonaktif). Buka filter Nonaktif lalu klik "Aktifkan lagi".`
      );
      return;
    }

    const payload = { ...form, email: form.email.trim().toLowerCase() };

    setSaving(true);
    try {
      if (editingId) {
        await store.updateMember(editingId, payload);
      } else {
        await store.addMember(payload);
      }
      refresh();
      resetForm();
    } catch (err) {
      setError(err.message || "Gagal menyimpan.");
    }
    setSaving(false);
  }

  function handleEdit(member) {
    setForm({
      name: member.name,
      email: member.email,
      phone: member.phone || "",
      role: store.getEffectiveRole(member),
      directLeaderId: member.directLeaderId || "",
    });
    setEditingId(member.id);
    setError("");
  }

  async function runRowAction(member, action) {
    setRowError("");
    setBusyId(member.id);
    try {
      await action();
      if (editingId === member.id) resetForm();
    } catch (err) {
      setRowError(`${member.name}: ${err.message || "Gagal menyimpan."}`);
    }
    refresh();
    setBusyId(null);
  }

  function handleToggleActive(member) {
    const activate = !isMemberActive(member);
    if (
      !activate &&
      !confirm(`Nonaktifkan "${member.name}"? Member ini tidak bisa masuk lagi, tetapi semua datanya tetap tersimpan.`)
    )
      return;
    runRowAction(member, () => store.setMemberActive(member.id, activate, session));
  }

  function handleDelete(member) {
    if (!confirm(`Hapus permanen "${member.name}"? Tindakan ini tidak bisa dibatalkan.`)) return;
    runRowAction(member, () => store.deleteMember(member.id, session.email));
  }

  return (
    <div>
      <div className="flex items-start justify-between gap-4 flex-wrap mb-1">
        <h1 className="font-display font-semibold text-2xl sm:text-3xl text-ink">Kelola Member</h1>
        <button
          onClick={() => exportMembersToExcel(members)}
          className="bg-ink text-paper text-xs font-semibold px-4 py-2.5 rounded-md hover:bg-ink-light transition-colors shrink-0"
        >
          ⬇ Download Excel
        </button>
      </div>
      <p className="text-sm text-ink/60 mb-8">
        Tambah, ubah, atau nonaktifkan akun member — termasuk mengubah level member menjadi Admin.
      </p>

      <form onSubmit={handleSubmit} className="bg-card border border-ink/10 rounded-lg shadow-stamp px-6 py-6 mb-10 perforated">
        <h2 className="font-display text-lg text-ink mb-4">{editingId ? "Ubah Member" : "Tambah Member Baru"}</h2>
        <div className="grid sm:grid-cols-2 gap-5 mb-5">
          <div>
            <label className="block text-sm font-semibold text-ink mb-1.5">Nama</label>
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-md border border-ink/20 bg-paper px-3.5 py-2.5 text-sm focus:border-brass focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-ink mb-1.5">Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full rounded-md border border-ink/20 bg-paper px-3.5 py-2.5 text-sm focus:border-brass focus:outline-none"
            />
            <p className="text-xs text-ink/45 mt-1">
              Harus email akun Google milik member — dipakai untuk tombol &quot;Masuk dengan Google&quot;.
            </p>
          </div>
          <div>
            <label className="block text-sm font-semibold text-ink mb-1.5">No. HP</label>
            <input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full rounded-md border border-ink/20 bg-paper px-3.5 py-2.5 text-sm focus:border-brass focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-ink mb-1.5">Level / Role</label>
            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              className="w-full rounded-md border border-ink/20 bg-paper px-3.5 py-2.5 text-sm focus:border-brass focus:outline-none"
            >
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-semibold text-ink mb-1.5">
              Direct Leader <span className="font-normal text-ink/45">(opsional)</span>
            </label>
            <select
              value={form.directLeaderId}
              onChange={(e) => setForm({ ...form, directLeaderId: e.target.value })}
              className="w-full rounded-md border border-ink/20 bg-paper px-3.5 py-2.5 text-sm focus:border-brass focus:outline-none"
            >
              <option value="">— Tidak ada —</option>
              {members
                .filter((m) => m.id !== editingId && (isMemberActive(m) || m.id === form.directLeaderId))
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {memberOptionLabel(m)}
                  </option>
                ))}
            </select>
            <p className="text-xs text-ink/45 mt-1">
              Direct Leader bisa melihat aktivitas member ini. Member lain (selain Admin) tidak bisa.
            </p>
          </div>
        </div>

        {error && <p className="text-sm text-rust mb-4">{error}</p>}

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={saving}
            className="bg-brass text-ink font-semibold text-sm px-5 py-2.5 rounded-md hover:bg-brass-light transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {saving ? "Menyimpan…" : editingId ? "Simpan Perubahan" : "Tambah Member"}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-sm font-semibold text-ink/60 hover:text-ink px-3"
            >
              Batal
            </button>
          )}
        </div>
      </form>

      <div className="flex items-center justify-between gap-4 flex-wrap mb-3">
        <h2 className="font-display text-lg text-ink">Daftar Member ({visibleMembers.length})</h2>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama, email, atau no. HP..."
          className="w-full sm:w-72 rounded-md border border-ink/20 bg-paper px-3.5 py-2 text-sm focus:border-brass focus:outline-none"
        />
      </div>
      <div className="flex flex-wrap gap-2 mb-3">
        {STATUS_FILTERS.map((f) => {
          const count =
            f.key === "semua"
              ? members.length
              : members.filter((m) => isMemberActive(m) === (f.key === "aktif")).length;
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => setStatusFilter(f.key)}
              aria-pressed={statusFilter === f.key}
              className={`text-xs font-semibold px-3.5 py-2 rounded-full border transition-colors ${
                statusFilter === f.key
                  ? "bg-ink text-paper border-ink"
                  : "bg-card text-ink/60 border-ink/20 hover:border-brass"
              }`}
            >
              {f.label} ({count})
            </button>
          );
        })}
      </div>
      {rowError && (
        <p role="alert" className="text-sm text-rust mb-3">
          {rowError}
        </p>
      )}
      <Paginated
        items={visibleMembers}
        resetKey={`${search}|${statusFilter}|${sortKey}|${sortDir}`}
        label="member"
      >
        {(pageItems) => (
          <div className="overflow-x-auto bg-card border border-ink/10 rounded-lg shadow-stamp">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left border-b border-ink/10 text-ink/50 text-xs uppercase tracking-wide select-none">
                  <th className="px-4 py-3 cursor-pointer hover:text-ink" onClick={() => handleSort("name")}>
                    Nama{sortIndicator("name")}
                  </th>
                  <th className="px-4 py-3 cursor-pointer hover:text-ink" onClick={() => handleSort("email")}>
                    Email{sortIndicator("email")}
                  </th>
                  <th className="px-4 py-3 cursor-pointer hover:text-ink" onClick={() => handleSort("phone")}>
                    No. HP{sortIndicator("phone")}
                  </th>
                  <th className="px-4 py-3 cursor-pointer hover:text-ink" onClick={() => handleSort("role")}>
                    Role{sortIndicator("role")}
                  </th>
                  <th className="px-4 py-3 cursor-pointer hover:text-ink" onClick={() => handleSort("directLeader")}>
                    Direct Leader{sortIndicator("directLeader")}
                  </th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {pageItems.map((m, i) => {
                  const role = store.getEffectiveRole(m);
                  const active = isMemberActive(m);
                  const canToggle = session && store.canChangeMemberStatus(session.email, m);
                  const canDelete = session && store.canDeleteMember(session.email, m);
                  const isSuper = isSuperAdminEmail(m.email);
                  return (
                    <tr key={m.id} className={`border-b border-ink/5 last:border-0 ${stripeClass(i)}`}>
                      <td className="px-4 py-3 font-medium text-charcoal">
                        {m.name}
                        {isSuper && (
                          <span className="ml-2 text-[10px] font-semibold uppercase text-brass align-middle">
                            Super Admin
                          </span>
                        )}
                        {!active && (
                          <span className="ml-2 text-[10px] font-semibold uppercase text-rust bg-rust/10 px-2 py-0.5 rounded-full align-middle">
                            Nonaktif
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-charcoal/70 font-mono text-xs">{m.email}</td>
                      <td className="px-4 py-3 text-charcoal/70">{m.phone || "—"}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`text-[11px] font-semibold uppercase px-2 py-0.5 rounded-full ${
                            role === "admin" ? "bg-brass/20 text-brass" : "bg-sage/15 text-sage"
                          }`}
                        >
                          {role === "admin" ? "Admin" : "Member"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-charcoal/70">
                        {members.find((x) => x.id === m.directLeaderId)?.name || "—"}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button onClick={() => handleEdit(m)} className="text-xs font-semibold text-ink/60 hover:text-brass mr-3">
                          Ubah
                        </button>
                        {!isSuper && (
                          <button
                            onClick={() => handleToggleActive(m)}
                            disabled={!canToggle || busyId !== null}
                            title={!canToggle ? "Hanya Super Admin yang bisa mengubah status akun Admin." : undefined}
                            className={`text-xs font-semibold disabled:text-ink/25 disabled:cursor-not-allowed ${
                              active ? "text-rust/70 hover:text-rust" : "text-sage hover:text-ink"
                            }`}
                          >
                            {busyId === m.id ? "Menyimpan…" : active ? "Nonaktifkan" : "Aktifkan lagi"}
                          </button>
                        )}
                        {canDelete && (
                          <button
                            onClick={() => handleDelete(m)}
                            disabled={busyId !== null}
                            className="ml-3 text-xs font-semibold text-rust/70 hover:text-rust disabled:text-ink/25"
                          >
                            Hapus permanen
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {visibleMembers.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-ink/50">
                      Tidak ada member yang cocok.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Paginated>
    </div>
  );
}
