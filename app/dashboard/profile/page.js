"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/app/providers";
import * as store from "@/lib/store";

export default function ProfilePage() {
  const { session } = useAuth();
  const [member, setMember] = useState(undefined);

  useEffect(() => {
    if (!session) return;
    const members = store.getMembers();
    setMember(members.find((m) => m.id === session.memberId) || null);
  }, [session]);

  if (member === undefined) {
    return <p className="font-mono text-sm text-ink/50">Memuat…</p>;
  }

  return (
    <div>
      <h1 className="font-display font-semibold text-2xl sm:text-3xl text-ink mb-1">Kelola Profil</h1>
      <p className="text-sm text-ink/60 mb-8">Informasi akun Anda.</p>

      <div className="bg-card border border-ink/10 rounded-lg shadow-stamp px-4 sm:px-6 py-5 sm:py-6 mb-8">
        <h2 className="font-display text-lg text-ink mb-4">Informasi Akun</h2>
        <div className="grid sm:grid-cols-2 gap-5">
          <div>
            <p className="text-xs font-semibold text-ink/50 uppercase tracking-wide mb-1">Nama</p>
            <p className="text-sm text-charcoal">{member?.name}</p>
          </div>
          <div>
            <p className="text-xs font-semibold text-ink/50 uppercase tracking-wide mb-1">Email</p>
            <p className="text-sm text-charcoal">{member?.email}</p>
          </div>
          {member?.phone && (
            <div>
              <p className="text-xs font-semibold text-ink/50 uppercase tracking-wide mb-1">No. Telepon</p>
              <p className="text-sm text-charcoal">{member.phone}</p>
            </div>
          )}
          <div>
            <p className="text-xs font-semibold text-ink/50 uppercase tracking-wide mb-1">Peran</p>
            <p className="text-sm text-charcoal">{session?.role === "admin" ? "Admin" : "Member"}</p>
          </div>
        </div>
        <p className="text-xs text-ink/40 mt-4">
          Untuk mengubah Nama, Email, atau No. Telepon, hubungi Admin lewat Kelola Member.
        </p>
      </div>

      <div className="bg-card border border-ink/10 rounded-lg shadow-stamp px-4 sm:px-6 py-5 sm:py-6">
        <h2 className="font-display text-lg text-ink mb-2">Keamanan Akun</h2>
        <p className="text-sm text-charcoal/80">
          Anda masuk memakai akun Google <span className="font-semibold">{member?.email || session?.email}</span>.
          Aplikasi ini tidak menyimpan kata sandi — keamanan login (kata sandi, verifikasi 2 langkah) diatur di akun
          Google Anda.
        </p>
        <a
          href="https://myaccount.google.com/security"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block mt-4 text-sm font-semibold text-brass underline underline-offset-2 hover:text-ink"
        >
          Buka pengaturan keamanan Google
        </a>
      </div>
    </div>
  );
}
