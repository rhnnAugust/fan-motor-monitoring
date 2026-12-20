"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Icon, type IconName } from "@/app/components/ui-icon";
import { supabase } from "@/lib/supabase/client";

export type UserRole = "admin" | "viewer";
export type AppUser = { id: string; role: UserRole; displayName: string; email: string };

const navigation: { href: string; label: string; icon: IconName; adminOnly?: boolean }[] = [
  { href: "/", label: "Ringkasan", icon: "overview" },
  { href: "/control", label: "Kontrol perangkat", icon: "control" },
  { href: "/history", label: "Riwayat sensor", icon: "history" },
  { href: "/admin/users", label: "Pengguna", icon: "users", adminOnly: true },
];

export function useAppUser() {
  const router = useRouter();
  const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
  const [loading, setLoading] = useState(!demoMode);
  const [user, setUser] = useState<AppUser | null>(demoMode ? { id: "demo", role: "admin", displayName: "Admin demo", email: "" } : null);

  useEffect(() => {
    if (demoMode) return;
    if (!supabase) {
      router.replace("/login?error=configuration");
      return;
    }
    let active = true;
    void (async () => {
      const { data: { user: authUser }, error } = await supabase.auth.getUser();
      if (!active) return;
      if (error || !authUser) {
        router.replace("/login");
        return;
      }
      const { data: profile } = await supabase.from("profiles").select("role, display_name").eq("user_id", authUser.id).maybeSingle();
      if (!active) return;
      if (!profile || (profile.role !== "admin" && profile.role !== "viewer")) {
        await supabase.auth.signOut();
        router.replace("/login?error=profile");
        return;
      }
      setUser({ id: authUser.id, role: profile.role, displayName: profile.display_name || authUser.email || "Pengguna", email: authUser.email || "" });
      setLoading(false);
    })();
    return () => { active = false; };
  }, [demoMode, router]);

  return { loading, user, demoMode };
}

export function AppShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { loading, user, demoMode } = useAppUser();

  async function signOut() {
    if (!demoMode && supabase) await supabase.auth.signOut();
    router.replace("/login");
  }

  if (loading || !user) return <main className="shell-loading" aria-live="polite">Memeriksa sesi…</main>;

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
