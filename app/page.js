"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/app/providers";
import { isFirebaseConfigured } from "@/lib/firebase";

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="w-5 h-5 shrink-0" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

export default function LoginPage() {
  const { session, ready, login, loginWithGoogle } = useAuth();
  const router = useRouter();
  const googleEnabled = isFirebaseConfigured();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [googleBusy, setGoogleBusy] = useState(false);
  // Selama masa transisi, login password masih tersedia sebagai cadangan.
  const [showPassword, setShowPassword] = useState(!googleEnabled);

  useEffect(() => {
    if (ready && session) router.replace("/dashboard");
  }, [ready, session, router]);

  async function handleGoogle() {
    setError("");
    setGoogleBusy(true);
    try {
      const result = await loginWithGoogle();
      if (result.ok) {
        router.replace("/dashboard");
        return;
      }
      if (!result.cancelled) setError(result.error);
    } finally {
      setGoogleBusy(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!ready) {
      setError("Sedang menyiapkan data terbaru, coba lagi sesaat lagi.");
      return;
    }
    const result = login(email, password);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.replace("/dashboard");
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-5 py-10">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo-mpa.png"
            alt="Logo Mulia Putri Agency"
            className="w-20 h-20 object-contain mx-auto mb-3"
          />
          <p className="font-mono text-xs tracking-[0.25em] text-brass uppercase mb-2">
            Mulia Putri Agency
          </p>
          <h1 className="font-display italic text-3xl sm:text-4xl text-ink">Pocket Book</h1>
          <p className="text-sm text-ink/60 mt-2">
            Buku saku digital agen — produk, panduan jual, dan catatan aktivitas.
          </p>
        </div>

        <div className="bg-card border border-ink/10 rounded-lg shadow-stamp px-7 py-8 perforated">
          {googleEnabled && (
            <>
              <button
                type="button"
                onClick={handleGoogle}
                disabled={!ready || googleBusy}
                className="w-full flex items-center justify-center gap-3 bg-white border border-ink/20 text-charcoal font-semibold text-sm py-3 rounded-md hover:bg-paper transition-colors disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-brass"
              >
                <GoogleLogo />
                {!ready ? "Memuat data terbaru…" : googleBusy ? "Menghubungkan ke Google…" : "Masuk dengan Google"}
              </button>
              <p className="text-xs text-ink/55 text-center mt-3">
                Gunakan akun Google yang emailnya sudah didaftarkan Admin.
              </p>
            </>
          )}

          {error && (
            <p className="text-sm text-rust mt-4" role="alert">
              {error}
            </p>
          )}

          {googleEnabled && !showPassword && (
            <button
              type="button"
              onClick={() => {
                setError("");
                setShowPassword(true);
              }}
              className="block mx-auto mt-5 text-xs text-ink/55 underline underline-offset-2 hover:text-ink"
            >
              Masuk dengan email &amp; kata sandi
            </button>
          )}

          {showPassword && (
            <form onSubmit={handleSubmit} className={googleEnabled ? "mt-6 pt-6 border-t border-ink/10" : ""}>
              <div className="mb-5">
                <label className="block text-sm font-semibold text-ink mb-1.5" htmlFor="email">
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@muliaputri.com"
                  className="w-full rounded-md border border-ink/20 bg-paper px-3.5 py-2.5 text-sm text-charcoal focus:border-brass focus:outline-none focus-visible:outline-brass"
                />
              </div>

              <div className="mb-6">
                <label className="block text-sm font-semibold text-ink mb-1.5" htmlFor="password">
                  Kata Sandi
                </label>
                <input
                  id="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-md border border-ink/20 bg-paper px-3.5 py-2.5 text-sm text-charcoal focus:border-brass focus:outline-none focus-visible:outline-brass"
                />
              </div>

              <button
                type="submit"
                disabled={!ready}
                className="w-full bg-ink text-paper font-semibold text-sm py-2.5 rounded-md hover:bg-ink-light transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {ready ? "Masuk" : "Memuat data terbaru…"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
