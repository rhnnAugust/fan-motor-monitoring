"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/app/components/ui-icon";
import { signInWithEmailAndPassword, signOut, getIdTokenResult } from "firebase/auth";
import { firebaseAuth, firebaseConfigured } from "@/lib/firebase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    if (!firebaseAuth) { setError("Koneksi Firebase belum tersedia. Hubungi admin sistem."); return; }
    setPending(true);
    try {
      const credential = await signInWithEmailAndPassword(firebaseAuth, email.trim(), password);
      let token = await getIdTokenResult(credential.user, true);
      let bootstrapError = "Role akun belum diatur di Firebase.";
      if (token.claims.role !== "admin" && token.claims.role !== "viewer") {
        const bootstrap = await fetch("/api/auth/bootstrap", { method: "POST", headers: { Authorization: `Bearer ${token.token}` } });
        const bootstrapResult = await bootstrap.json().catch(() => ({})) as { error?: string };
        if (bootstrap.ok) token = await getIdTokenResult(credential.user, true);
        else if (bootstrapResult.error) bootstrapError = bootstrapResult.error;
      }
      if (token.claims.role !== "admin" && token.claims.role !== "viewer") {
        await signOut(firebaseAuth); setError(`Akun Firebase berhasil masuk, tetapi bootstrap admin gagal: ${bootstrapError}`); return;
      }
      router.replace("/");
    } catch (cause) {
      const code = cause && typeof cause === "object" && "code" in cause ? String(cause.code) : "";
      setError(code.includes("invalid-credential") || code.includes("user-not-found") || code.includes("wrong-password") ? "Email atau password tidak cocok. Periksa kembali lalu coba lagi." : "Layanan login tidak merespons. Periksa koneksi lalu coba lagi.");
    } finally { setPending(false); }
  }

  return <main className="login-simple-page">
    <section className="login-simple-card" aria-labelledby="login-title">
      <header className="login-simple-brand"><span className="login-simple-mark"><Icon name="fan" size={23} /></span><span><strong>Rotor Console</strong><small>Motor utama</small></span></header>
      <div className="login-simple-heading"><p>Akses perangkat</p><h1 id="login-title">Masuk</h1><span>Gunakan akun yang diberikan admin.</span></div>
      <form className="login-simple-form" onSubmit={handleSubmit}>
        <label htmlFor="login-email">Email</label>
        <input id="login-email" name="email" type="email" autoComplete="username" inputMode="email" placeholder="nama@contoh.com" value={email} onChange={event => setEmail(event.target.value)} required disabled={pending} />
        <label htmlFor="login-password">Password</label>
        <div className="login-simple-password"><input id="login-password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="Masukkan password" value={password} onChange={event => setPassword(event.target.value)} required disabled={pending} /><button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"} aria-pressed={showPassword} disabled={pending}>{showPassword ? "Sembunyikan" : "Tampilkan"}</button></div>
        {error && <div className="login-simple-error" role="alert"><Icon name="alert" size={17} /><span>{error}</span></div>}
        <button type="submit" className="login-simple-submit" disabled={pending}>{pending ? <><span className="login-spinner" aria-hidden="true"/>Memeriksa akun…</> : "Masuk"}</button>
      </form>
      <p className="login-simple-foot">Belum punya akun? Minta admin membuat akses untukmu.</p>
      {!firebaseConfigured && <p className="login-simple-config">Koneksi Firebase belum dikonfigurasi.</p>}
    </section>
    <footer className="login-simple-footer"><span>ROTOR CONSOLE</span><span>AKSES PERANGKAT TERBATAS</span></footer>
  </main>;
}
