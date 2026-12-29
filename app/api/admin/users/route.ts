import { NextResponse } from "next/server";
import { requireFirebaseAdmin, adminAuth } from "@/lib/firebase/admin";

export const runtime = "nodejs";
type Role = "admin" | "viewer" | "device";
const fail = (status: number, error: string) => NextResponse.json({ error }, { status });

export async function GET(request: Request) {
  const auth = await requireFirebaseAdmin(request);
  if (!auth.ok) return fail(auth.status, auth.message);
  try {
    const result = await adminAuth!.listUsers(1000);
    const users = result.users.filter(account => account.customClaims?.role !== "device").map(account => ({
      id: account.uid, email: account.email ?? "Email tidak tersedia",
      role: account.customClaims?.role === "admin" || account.customClaims?.role === "viewer" ? account.customClaims.role as Role : null,
      displayName: account.displayName ?? "", createdAt: account.metadata.creationTime,
      lastSignInAt: account.metadata.lastSignInTime || null, suspended: account.disabled,
    }));
    return NextResponse.json({ users });
  } catch (error) { console.error("Firebase user list failed", error); return fail(500, "Daftar akun Firebase gagal dimuat."); }
}

export async function POST(request: Request) {
  const auth = await requireFirebaseAdmin(request);
  if (!auth.ok) return fail(auth.status, auth.message);
  let input: { email?: string; password?: string; displayName?: string; role?: Role };
  try { input = await request.json(); } catch { return fail(400, "Data akun tidak valid."); }
  const email = input.email?.trim().toLowerCase(); const password = input.password ?? "";
  const displayName = input.displayName?.trim() ?? ""; const role = input.role;
  if (!email || !/^\S+@\S+\.\S+$/.test(email)) return fail(400, "Masukkan email yang valid.");
  if (password.length < 10) return fail(400, "Password minimal 10 karakter.");
  if (role !== "admin" && role !== "viewer" && role !== "device") return fail(400, "Role akun tidak valid.");
  if (!displayName || displayName.length > 80) return fail(400, "Nama tampilan wajib diisi (maksimal 80 karakter).");
  try {
    const created = await adminAuth!.createUser({ email, password, displayName, emailVerified: true });
    try { await adminAuth!.setCustomUserClaims(created.uid, { role }); }
    catch (error) { await adminAuth!.deleteUser(created.uid); throw error; }
    return NextResponse.json({ id: created.uid, email: created.email }, { status: 201 });
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
    return fail(code.includes("email-already-exists") ? 409 : 400, code.includes("email-already-exists") ? "Email ini sudah terdaftar di Firebase Authentication." : "Akun gagal dibuat di Firebase.");
  }
}

export async function PATCH(request: Request) {
  const auth = await requireFirebaseAdmin(request);
  if (!auth.ok) return fail(auth.status, auth.message);
  let input: { userId?: string; role?: "admin" | "viewer"; displayName?: string; suspended?: boolean };
  try { input = await request.json(); } catch { return fail(400, "Perubahan akun tidak valid."); }
  const { userId, role, displayName, suspended } = input;
  if (!userId || userId === auth.uid && suspended) return fail(400, "Admin tidak dapat menonaktifkan akunnya sendiri.");
  if (role !== undefined && role !== "admin" && role !== "viewer") return fail(400, "Role akun tidak valid.");
  if (displayName !== undefined && displayName.trim().length > 80) return fail(400, "Nama maksimal 80 karakter.");
  if (suspended !== undefined && typeof suspended !== "boolean") return fail(400, "Status akun tidak valid.");
  try {
    const target = await adminAuth!.getUser(userId);
    if (target.customClaims?.role === "device") return fail(403, "Akun perangkat tidak dapat dikelola dari panel ini.");
    const removingAdmin = target.customClaims?.role === "admin" && (role === "viewer" || suspended === true);
    if (removingAdmin) {
      const all = await adminAuth!.listUsers(1000);
      if (all.users.filter(account => account.customClaims?.role === "admin" && !account.disabled).length <= 1) return fail(409, "Tidak bisa menonaktifkan atau mengubah role admin terakhir.");
    }
    if (role !== undefined && role !== target.customClaims?.role) {
      await adminAuth!.setCustomUserClaims(userId, { ...(target.customClaims ?? {}), role });
      await adminAuth!.revokeRefreshTokens(userId);
    }
    const updates: { displayName?: string; disabled?: boolean } = {};
    if (displayName !== undefined) updates.displayName = displayName.trim();
    if (suspended !== undefined) updates.disabled = suspended;
    if (Object.keys(updates).length) await adminAuth!.updateUser(userId, updates);
    if (suspended === true) await adminAuth!.revokeRefreshTokens(userId);
    return NextResponse.json({ ok: true });
  } catch { return fail(500, "Perubahan akun Firebase gagal disimpan."); }
}
