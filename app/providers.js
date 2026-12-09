"use client";

import { createContext, useContext, useEffect, useState } from "react";
import * as store from "@/lib/store";

const AuthContext = createContext(null);

export function AppProviders({ children }) {
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // Pulihkan login Google yang masih aktif (kalau ada), pastikan
      // member-nya masih terdaftar, lalu tarik data terbaru dari Google
      // Sheets ke localStorage sebelum halaman mana pun membaca data.
      const restored = await store.restoreSession();
      if (cancelled) return;
      setSession(restored);
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function loginWithGoogle() {
    const result = await store.loginWithGoogle();
    if (result.ok) setSession(result.session);
    return result;
  }

  function logout() {
    store.logout();
    setSession(null);
  }

  return (
    <AuthContext.Provider value={{ session, ready, loginWithGoogle, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth harus dipakai di dalam AppProviders");
  return ctx;
}
