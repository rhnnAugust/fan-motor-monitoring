"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!supabase) {
      setError("Login belum aktif. Konfigurasi Supabase belum tersedia.");
      return;
    }

    setPending(true);
    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError || !data.user) {
        setError("Email atau password tidak cocok. Periksa kembali lalu coba lagi.");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("user_id", data.user.id)
        .single();

      if (profileError || (profile?.role !== "admin" && profile?.role !== "viewer")) {
        await supabase.auth.signOut();
        setError("Akun ini belum memiliki akses dashboard. Hubungi admin perangkat.");
        return;
      }

      window.location.assign(profile.role === "admin" ? "/?role=admin" : "/?role=viewer");
    } catch {
      setError("Tidak dapat terhubung ke layanan login. Coba lagi sebentar.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-aside" aria-label="Tentang Rotor Console">
        <div className="login-brand">
          <span className="login-brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="2"/><path d="M12 10c-1-4 0-7 2.7-7 2.1 0 3 2.1 1.4 4.4L13.5 11M14 12c4-1 7 0 7 2.7 0 2.1-2.1 3-4.4 1.4L13 13.5M12 14c1 4 0 7-2.7 7-2.1 0-3-2.1-1.4-4.4L10.5 13M10 12c-4 1-7 0-7-2.7 0-2.1 2.1-3 4.4-1.4L11 10.5"/></svg>
          </span>
          <span>rotor<span className="login-brand-sub"> / console</span></span>
        </div>
        <div className="login-aside-copy">
          <p className="login-kicker">MONITORING / KONTROL</p>
          <h1>Perangkat Anda,<br />dalam kendali.</h1>
          <p>Pantau temperatur, getaran, dan kondisi motor dari satu tempat.</p>
        </div>
        <div className="login-aside-foot"><span className="login-status-dot" /> RUANG KONTROL PERANGKAT <span>·</span> 01</div>
      </section>

      <section className="login-main">
        <div className="login-card-wrap">
          <div className="login-mobile-brand">
            <span className="login-brand-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="2"/><path d="M12 10c-1-4 0-7 2.7-7 2.1 0 3 2.1 1.4 4.4L13.5 11M14 12c4-1 7 0 7 2.7 0 2.1-2.1 3-4.4 1.4L13 13.5M12 14c1 4 0 7-2.7 7-2.1 0-3-2.1-1.4-4.4L10.5 13M10 12c-4 1-7 0-7-2.7 0-2.1 2.1-3 4.4-1.4L11 10.5"/></svg></span>
            <span>rotor<span className="login-brand-sub"> / console</span></span>
          </div>
          <div className="login-heading">
            <p className="login-kicker">SELAMAT DATANG KEMBALI</p>
            <h2>Masuk ke akun Anda</h2>
            <p>Gunakan akun yang telah dibuat oleh admin.</p>
          </div>

          <form className="login-form" onSubmit={handleSubmit}>
            <label htmlFor="login-email">Email</label>
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="username"
              inputMode="email"
              placeholder="nama@email.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              disabled={pending}
            />

            <div className="login-password-label"><label htmlFor="login-password">Password</label></div>
            <div className="login-password-field">
              <input
                id="login-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Masukkan password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                disabled={pending}
              />
              <button type="button" className="password-toggle" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"} aria-pressed={showPassword} disabled={pending}>
                {showPassword ? "Sembunyikan" : "Tampilkan"}
              </button>
            </div>

            {error && <p className="login-error" role="alert">{error}</p>}

            <button className="login-submit" type="submit" disabled={pending}>
              {pending ? <><span className="login-spinner" aria-hidden="true" />Memeriksa akun…</> : <>Masuk <span aria-hidden="true">→</span></>}
            </button>
          </form>

          {!supabase && <div className="login-config-note"><span aria-hidden="true">i</span> Mode simulasi aktif. Login Supabase akan tersedia setelah koneksi dikonfigurasi.</div>}
          <div className="login-no-account"><span>Belum memiliki akun?</span> <strong>Minta admin mendaftarkan Anda.</strong></div>
          {process.env.NODE_ENV !== "production" && <Link href="/" className="login-demo-link">Lihat dashboard simulasi <span aria-hidden="true">↗</span></Link>}
        </div>
        <footer className="login-footer"><span>ROTOR CONSOLE</span><span>AKSES TERBATAS <i>·</i> ADMIN & VIEWER</span></footer>
      </section>
    </main>
  );
}
