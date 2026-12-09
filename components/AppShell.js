"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/app/providers";
import MenuIcon from "@/components/MenuIcon";
import { HOME_ITEM, getMenuGroups, isMenuActive } from "@/components/menu";

function initials(name) {
  return (name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("");
}

function NavLink({ item, active, onNavigate }) {
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={`group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
        active ? "bg-white/10 text-white font-semibold" : "text-white/75 hover:bg-white/5 hover:text-white"
      }`}
    >
      {active && <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-brass-light" />}
      <span
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-colors ${
          active ? "bg-brass text-white" : "bg-white/10 text-brass-light group-hover:bg-white/15"
        }`}
      >
        <MenuIcon name={item.icon} />
      </span>
      <span className="truncate">{item.label}</span>
    </Link>
  );
}

/** Isi sidebar — dipakai di desktop (tetap) maupun drawer mobile. */
function SidebarContent({ session, pathname, onNavigate, onLogout, onClose }) {
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState({});

  const groups = useMemo(() => getMenuGroups(session?.role), [session?.role]);
  const q = query.trim().toLowerCase();
  const visibleGroups = q
    ? groups
        .map((g) => ({ ...g, items: g.items.filter((item) => item.label.toLowerCase().includes(q)) }))
        .filter((g) => g.items.length > 0)
    : groups;

  return (
    <div className="flex h-full flex-col bg-gradient-to-b from-[#06301F] via-ink to-[#06301F] text-white">
      <div className="flex items-start justify-between gap-2 px-5 pt-5 pb-4">
        <Link href="/dashboard" onClick={onNavigate} className="flex items-center gap-3 min-w-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-mpa.png" alt="" className="h-10 w-10 shrink-0 object-contain" />
          <span className="min-w-0">
            <span className="block font-display text-base font-semibold leading-tight truncate">Pocket Book</span>
            <span className="block text-[10px] font-semibold tracking-[0.18em] text-brass-light">
              MULIA PUTRI AGENCY
            </span>
          </span>
        </Link>
        {onClose && (
          <button
            onClick={onClose}
            aria-label="Tutup menu"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-white/70 hover:bg-white/10 hover:text-white"
          >
            <MenuIcon name="close" className="w-5 h-5" />
          </button>
        )}
      </div>

      <div className="px-3 pb-3">
        <label className="relative block">
          <span className="sr-only">Cari menu</span>
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/45">
            <MenuIcon name="search" />
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari menu…"
            className="w-full rounded-lg border border-white/15 bg-white/5 py-2 pl-9 pr-3 text-sm text-white placeholder:text-white/40 focus:border-brass-light focus:outline-none"
          />
        </label>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-4">
        {!q && (
          <NavLink item={HOME_ITEM} active={isMenuActive(pathname, HOME_ITEM.href)} onNavigate={onNavigate} />
        )}

        {visibleGroups.map((group) => {
          const isCollapsed = !q && collapsed[group.key];
          return (
            <div key={group.key} className="mt-4">
              <button
                type="button"
                onClick={() => setCollapsed((c) => ({ ...c, [group.key]: !c[group.key] }))}
                aria-expanded={!isCollapsed}
                className="flex w-full items-center justify-between px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/50 hover:text-white/80"
              >
                <span>{group.label}</span>
                <MenuIcon
                  name="chevron"
                  className={`w-3 h-3 transition-transform ${isCollapsed ? "-rotate-90" : ""}`}
                />
              </button>
              {!isCollapsed && (
                <div className="mt-1 space-y-0.5">
                  {group.items.map((item) => (
                    <NavLink
                      key={item.href}
                      item={item}
                      active={isMenuActive(pathname, item.href)}
                      onNavigate={onNavigate}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {q && visibleGroups.length === 0 && (
          <p className="px-3 py-6 text-center text-xs text-white/50">Menu tidak ditemukan.</p>
        )}
      </nav>

      <div className="flex items-center gap-3 border-t border-white/10 px-4 py-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-xs font-semibold">
          {initials(session?.name)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{session?.name}</span>
          <span className="block truncate text-[11px] text-white/55">
            {session?.role === "admin" ? "Admin" : "Member"} · {session?.email}
          </span>
        </span>
        <button
          onClick={onLogout}
          aria-label="Keluar"
          title="Keluar"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white/70 hover:bg-white/10 hover:text-white"
        >
          <MenuIcon name="logout" className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}

export default function AppShell({ children }) {
  const { session, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  // Tutup drawer mobile setiap pindah halaman.
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  function handleLogout() {
    logout();
    router.push("/");
  }

  return (
    <div className="min-h-screen md:flex">
      <aside className="hidden md:block md:w-64 shrink-0">
        <div className="sticky top-0 h-screen">
          <SidebarContent session={session} pathname={pathname} onLogout={handleLogout} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="md:hidden sticky top-0 z-30 flex items-center justify-between bg-ink px-4 py-3 text-white shadow-md">
          <Link href="/dashboard" className="flex items-center gap-2 min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-mpa.png" alt="" className="h-8 w-8 shrink-0 object-contain" />
            <span className="font-display font-semibold truncate">Pocket Book</span>
          </Link>
          <button
            onClick={() => setMenuOpen(true)}
            aria-label="Buka menu"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg hover:bg-white/10"
          >
            <MenuIcon name="menu" className="w-6 h-6" />
          </button>
        </header>

        {menuOpen && (
          <div className="md:hidden fixed inset-0 z-40 flex">
            <div className="absolute inset-0 bg-ink/60" onClick={() => setMenuOpen(false)} />
            <div className="relative h-full w-72 max-w-[85vw] shadow-2xl">
              <SidebarContent
                session={session}
                pathname={pathname}
                onNavigate={() => setMenuOpen(false)}
                onLogout={handleLogout}
                onClose={() => setMenuOpen(false)}
              />
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 md:px-10 md:py-10">{children}</main>
      </div>
    </div>
  );
}
