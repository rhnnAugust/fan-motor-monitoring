"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AppShell, useAppUser, type UserRole } from "@/app/components/app-shell";
import { Icon } from "@/app/components/ui-icon";
import { supabase } from "@/lib/supabase/client";

type ManagedUser = { id: string; email: string; role: UserRole; displayName: string; createdAt: string; lastSignInAt: string | null; suspended: boolean };
type Draft = { role: UserRole; displayName: string };

export default function UsersAdminPage() {
  const router = useRouter();
  const { user, demoMode } = useAppUser();
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [loading, setLoading] = useState(true);
  const [pendingId, setPendingId] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("viewer");
  const [creating, setCreating] = useState(false);

  useEffect(() => { if (!demoMode && user?.role === "viewer") router.replace("/"); }, [demoMode, router, user]);

  const request = useCallback(async (method: "GET" | "POST" | "PATCH", body?: object) => {
    if (!supabase) throw new Error("Supabase belum dikonfigurasi.");
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) throw new Error("Sesi berakhir. Silakan masuk kembali.");
    const response = await fetch("/api/admin/users", { method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Permintaan gagal.");
    return result;
  }, []);

  const loadUsers = useCallback(async () => {
    if (demoMode) { setLoading(false); setError("Pengelolaan akun hanya tersedia saat Supabase tersambung di deployment."); return; }
    try {
      const result = await request("GET");
      const nextUsers = result.users as ManagedUser[];
      setUsers(nextUsers);
      setDrafts(Object.fromEntries(nextUsers.map(account => [account.id, { role: account.role, displayName: account.displayName }])));
      setError("");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Daftar akun gagal dimuat."); }
    finally { setLoading(false); }
  }, [demoMode, request]);

  useEffect(() => {
    if (user?.role === "admin") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the protected user list after admin verification.
      void loadUsers();
    }
  }, [loadUsers, user]);

  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setSuccess(""); setCreating(true);
    try {
      await request("POST", { email: email.trim(), password, displayName, role });
      setSuccess(`Akun ${email.trim()} berhasil dibuat.`); setEmail(""); setPassword(""); setDisplayName(""); setRole("viewer");
      await loadUsers();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Akun gagal dibuat."); }
    finally { setCreating(false); }
  }

  async function saveUser(account: ManagedUser) {
    const draft = drafts[account.id]; setError(""); setSuccess(""); setPendingId(account.id);
    try {
      await request("PATCH", { userId: account.id, ...draft });
      setSuccess(`Perubahan untuk ${account.email} tersimpan.`); await loadUsers();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Perubahan gagal disimpan."); }
    finally { setPendingId(""); }
  }

  async function toggleSuspended(account: ManagedUser) {
    setError(""); setSuccess(""); setPendingId(account.id);
    try {
      await request("PATCH", { userId: account.id, suspended: !account.suspended });
      setSuccess(account.suspended ? `Akses ${account.email} dipulihkan.` : `Akses ${account.email} dinonaktifkan.`); await loadUsers();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Status akun gagal diubah."); }
    finally { setPendingId(""); }
  }

  if (!demoMode && user?.role === "viewer") return <main className="shell-loading">Membuka ringkasan…</main>;

  return <AppShell title="Pengguna" subtitle="Buat akun dan atur akses ke perangkat.">
    <div className="users-intro"><span><Icon name="users" size={20} /></span><p>Admin menentukan role dan password awal. Bagikan kredensial lewat kanal pribadi, bukan melalui halaman atau catatan publik.</p></div>
    <section className="user-create-panel">
      <div className="section-heading"><div><h2>Buat akun</h2><p>Berikan akses admin untuk mengelola perangkat atau viewer untuk membaca status.</p></div></div>
      <form className="user-create-form" onSubmit={createUser}>
        <label>Nama tampilan<input value={displayName} onChange={event => setDisplayName(event.target.value)} maxLength={80} autoComplete="name" placeholder="Nama pengguna" required disabled={creating} /></label>
        <label>Email<input type="email" value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" placeholder="nama@contoh.com" required disabled={creating} /></label>
        <label>Password awal<input type="password" value={password} onChange={event => setPassword(event.target.value)} autoComplete="new-password" minLength={10} placeholder="Minimal 10 karakter" required disabled={creating} /></label>
        <label>Peran<select value={role} onChange={event => setRole(event.target.value as UserRole)} disabled={creating}><option value="viewer">Viewer · hanya melihat</option><option value="admin">Admin · mengelola</option></select></label>
        <button type="submit" className="primary-button create-user-button" disabled={creating || demoMode}>{creating ? "Membuat akun…" : "Buat akun"}</button>
      </form>
      <p className="user-form-help">Akun dikonfirmasi agar dapat langsung masuk. Jangan gunakan password yang sama dengan akun pribadi.</p>
    </section>
    <section className="users-list-section">
      <div className="section-heading"><div><h2>Akun terdaftar</h2><p>{users.length} akun memiliki akses aplikasi.</p></div><button className="quiet-button" type="button" onClick={() => { setLoading(true); void loadUsers(); }} disabled={loading}>{loading ? "Memuat…" : "Muat ulang"}</button></div>
      {loading ? <div className="inline-loading">Memuat daftar akun…</div> : error && users.length === 0 ? <div className="users-empty error" role="alert">{error}</div> : users.length === 0 ? <div className="users-empty">Belum ada akun aplikasi.</div> : <div className="users-table-wrap"><table className="users-table"><thead><tr><th>Akun</th><th>Peran</th><th>Status</th><th>Masuk terakhir</th><th>Aksi</th></tr></thead><tbody>{users.map(account => {
        const draft = drafts[account.id] ?? { role: account.role, displayName: account.displayName };
        return <tr key={account.id}>
          <td><div className="user-table-name"><span className="user-table-avatar">{(draft.displayName || account.email)[0].toUpperCase()}</span><span><input className="user-name-edit" aria-label={`Nama ${account.email}`} value={draft.displayName} placeholder="Nama tampilan" onChange={event => setDrafts(current => ({ ...current, [account.id]: { ...draft, displayName: event.target.value } }))} /><small>{account.email}</small></span></div></td>
          <td><select aria-label={`Peran ${account.email}`} value={draft.role} onChange={event => setDrafts(current => ({ ...current, [account.id]: { ...draft, role: event.target.value as UserRole } }))} disabled={pendingId === account.id}><option value="viewer">Viewer</option><option value="admin">Admin</option></select></td>
          <td><span className={`user-status ${account.suspended ? "suspended" : "active"}`}><i />{account.suspended ? "Nonaktif" : "Aktif"}</span></td>
          <td>{account.lastSignInAt ? new Date(account.lastSignInAt).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }) : "Belum masuk"}</td>
          <td><div className="user-row-actions"><button type="button" className="quiet-button" disabled={pendingId === account.id || draft.role === account.role && draft.displayName === account.displayName} onClick={() => void saveUser(account)}>{pendingId === account.id ? "Menyimpan…" : "Simpan"}</button><button type="button" className="user-suspend-button" disabled={pendingId === account.id || account.id === user?.id} onClick={() => void toggleSuspended(account)}>{account.suspended ? "Aktifkan" : "Nonaktifkan"}</button></div></td>
        </tr>;
      })}</tbody></table></div>}
    </section>
    {(error && users.length > 0 || success) && <div className={`inline-notice ${error ? "error" : ""}`} role={error ? "alert" : "status"}>{error || success}</div>}
  </AppShell>;
}
