"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Icon, type IconName } from "@/app/components/ui-icon";
import { useSessionState } from "@/app/components/session-provider";
import { signOut as firebaseSignOut } from "firebase/auth";
import { firebaseAuth, firebaseConfigured } from "@/lib/firebase/client";

export type UserRole = "admin" | "viewer";
export type AppUser = { id: string; role: UserRole; displayName: string; email: string };

const navigation: { href: string; label: string; icon: IconName; adminOnly?: boolean }[] = [
  { href: "/", label: "Ringkasan", icon: "overview" },
  { href: "/control", label: "Kontrol perangkat", icon: "control" },
  { href: "/history", label: "Riwayat sensor", icon: "history" },
  { href: "/admin/users", label: "Pengguna", icon: "users", adminOnly: true },
];

export function useAppUser() {
  return useSessionState();
}

export function AppShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { loading, user, demoMode } = useAppUser();
  const [showSkeleton, setShowSkeleton] = useState(false);

  useEffect(() => {
    if (!loading) return;
    const timer = window.setTimeout(() => setShowSkeleton(true), 800);
    return () => window.clearTimeout(timer);
  }, [loading]);

  useEffect(() => {
    if (!loading && !user && !demoMode) router.replace(firebaseConfigured ? "/login" : "/login?error=configuration");
  }, [demoMode, loading, router, user]);

  async function signOut() {
    if (!demoMode && firebaseAuth) await firebaseSignOut(firebaseAuth);
    router.replace("/login");
  }

  if (loading) return showSkeleton ? <main className="console-shell" aria-busy="true" aria-label="Memuat ruang kontrol"><aside className="console-sidebar"><div className="skeleton-shape skeleton-brand"/><div className="skeleton-shape skeleton-device"/><div className="skeleton-shape skeleton-nav"/><div className="skeleton-shape skeleton-nav"/><div className="skeleton-shape skeleton-nav"/></aside><section className="console-main"><header className="console-topbar"/><div className="console-content"><div className="skeleton-shape skeleton-heading"/><div className="skeleton-metric-grid">{[0, 1, 2].map(item => <div className="skeleton-shape skeleton-metric" key={item}/>)}</div><div className="skeleton-shape skeleton-wide-panel"/></div></section></main> : <main className="shell-wait" aria-busy="true" aria-label="Memuat akun" />;
  if (!user) return <main className="shell-loading" aria-live="polite">Membuka halaman masuk…</main>;

  return (
    <main className="console-shell">
      <aside className="console-sidebar">
        <Link className="console-brand" href="/" aria-label="Rotor Console, ringkasan">
          <span className="console-brand-mark"><Icon name="fan" size={22} /></span>
          <span className="console-brand-name">Rotor<span>Console</span></span>
        </Link>
        <div className="console-device"><span className="console-device-mark"><Icon name="motor" size={20} /></span><span><strong>Motor utama</strong><small>Satu perangkat</small></span></div>
        <nav className="console-nav" aria-label="Navigasi utama">
          {navigation.filter(item => !item.adminOnly || user.role === "admin").map(item => (
            <Link key={item.href} href={item.href} className={`console-nav-link ${pathname === item.href || item.href !== "/" && pathname.startsWith(`${item.href}/`) ? "active" : ""}`} aria-current={pathname === item.href ? "page" : undefined}>
              <Icon name={item.icon} size={19} /><span>{item.label}</span>
            </Link>
          ))}
        </nav>
        <div className="console-sidebar-bottom">
          {demoMode && <div className="console-demo-note">Mode demo <span>Data simulasi</span></div>}
          <div className="console-account"><span className="console-avatar">{user.displayName.slice(0, 1).toUpperCase()}</span><span className="console-account-copy"><strong>{user.displayName}</strong><small>{user.role === "admin" ? "Admin" : "Viewer"}</small></span><button type="button" onClick={signOut} aria-label="Keluar"><Icon name="logout" size={18} /></button></div>
        </div>
      </aside>
      <section className="console-main">
        <header className="console-topbar"><div className="console-topbar-device"><span className="console-device-mark"><Icon name="motor" size={19} /></span><span>Motor utama</span></div><span className={`console-role ${user.role}`}>{user.role === "admin" ? "Admin" : "Viewer"}</span></header>
        <div className="console-content"><div className="console-page-heading"><div><p className="console-kicker">RUANG KONTROL / MOTOR UTAMA</p><h1>{title}</h1><p>{subtitle}</p></div></div>{children}</div>
      </section>
      <nav className="console-mobile-nav" aria-label="Navigasi utama">
        {navigation.filter(item => !item.adminOnly || user.role === "admin").map(item => <Link key={item.href} href={item.href} className={pathname === item.href || item.href !== "/" && pathname.startsWith(`${item.href}/`) ? "active" : ""} aria-label={item.label} aria-current={pathname === item.href ? "page" : undefined}><Icon name={item.icon} size={20} /><span>{item.label}</span></Link>)}
      </nav>
    </main>
  );
}
