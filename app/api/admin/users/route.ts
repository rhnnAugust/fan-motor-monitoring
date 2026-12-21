import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/admin-server";

export const runtime = "nodejs";

type Role = "admin" | "viewer" | "device";

function failure(status: number, message: string) {
  return NextResponse.json({ error: message }, { status });
}

export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return failure(auth.status, auth.message);

  const { data: authData, error: authError } = await auth.context.client.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (authError) {
    console.error("Admin user list failed at Auth Admin", { code: authError.code ?? "unknown", status: authError.status ?? null });
    return failure(500, `Daftar akun gagal dimuat dari Supabase Auth (kode ${authError.code ?? "tidak diketahui"}). Periksa secret key server di Vercel.`);
  }

  const { data: profiles, error: profileError } = await auth.context.client
    .from("profiles")
    .select("user_id, role, display_name, created_at")
    .order("created_at", { ascending: false });
  if (profileError) {
    console.error("Admin user list failed at profiles query", { code: profileError.code ?? "unknown" });
    return failure(500, `Daftar akun Auth terbaca, tetapi profil gagal dimuat (kode ${profileError.code ?? "tidak diketahui"}). Periksa tabel dan policy profiles.`);
  }

  const profileMap = new Map((profiles ?? []).map((profile) => [profile.user_id, profile]));
  const users = authData.users.filter(account => profileMap.get(account.id)?.role !== "device").map((account) => {
    const profile = profileMap.get(account.id);
    const bannedUntil = account?.banned_until ?? null;
    return {
      id: account.id,
      email: account?.email ?? "Email tidak tersedia",
      role: profile?.role === "admin" || profile?.role === "viewer" ? profile.role as Role : null,
      displayName: profile?.display_name ?? "",
      createdAt: profile?.created_at ?? account.created_at,
      lastSignInAt: account?.last_sign_in_at ?? null,
      suspended: Boolean(bannedUntil && new Date(bannedUntil).getTime() > Date.now()),
    };
  });
  return NextResponse.json({ users });
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return failure(auth.status, auth.message);

  let input: { email?: string; password?: string; displayName?: string; role?: Role };
  try {
    input = await request.json();
  } catch {
    return failure(400, "Data akun tidak valid.");
  }
  const email = input.email?.trim().toLowerCase();
  const password = input.password ?? "";
  const displayName = input.displayName?.trim() ?? "";
  const role = input.role;
  if (!email || !/^\S+@\S+\.\S+$/.test(email)) return failure(400, "Masukkan email yang valid.");
  if (password.length < 10) return failure(400, "Password minimal 10 karakter.");
  if (role !== "admin" && role !== "viewer" && role !== "device") return failure(400, "Role akun tidak valid.");
  if (displayName.length > 80) return failure(400, "Nama maksimal 80 karakter.");

  const { data: created, error: createError } = await auth.context.client.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (createError || !created.user) return failure(400, createError?.message ?? "Akun gagal dibuat.");

  const { error: profileError } = await auth.context.client.from("profiles").insert({
    user_id: created.user.id,
    role,
    display_name: displayName || null,
  });
  if (profileError) {
    await auth.context.client.auth.admin.deleteUser(created.user.id);
    console.error("Admin account profile insert failed", { code: profileError.code ?? "unknown" });
    return failure(500, `Profil akun gagal disimpan (kode ${profileError.code ?? "tidak diketahui"}). Akun Auth dibatalkan; periksa grant service_role pada tabel profiles.`);
  }
  return NextResponse.json({ id: created.user.id, email: created.user.email }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return failure(auth.status, auth.message);

  let input: { userId?: string; role?: Role; displayName?: string; suspended?: boolean };
  try {
    input = await request.json();
  } catch {
    return failure(400, "Perubahan akun tidak valid.");
  }
  const { userId, role, displayName, suspended } = input;
  if (!userId || userId === auth.context.userId && suspended) return failure(400, "Admin tidak dapat menonaktifkan akunnya sendiri.");
  if (role !== undefined && role !== "admin" && role !== "viewer") return failure(400, "Role akun tidak valid.");
  if (displayName !== undefined && displayName.trim().length > 80) return failure(400, "Nama maksimal 80 karakter.");
  if (suspended !== undefined && typeof suspended !== "boolean") return failure(400, "Status akun tidak valid.");

  const { data: target, error: targetError } = await auth.context.client
    .from("profiles").select("user_id, role").eq("user_id", userId).maybeSingle();
  if (targetError) return failure(500, "Profil akun gagal dibaca.");
  const { data: authAccount, error: authAccountError } = await auth.context.client.auth.admin.getUserById(userId);
  if (authAccountError || !authAccount.user) return failure(404, "Akun Auth tidak ditemukan.");
  if (target?.role === "device") return failure(403, "Akun perangkat tidak dapat dikelola dari panel ini.");

  const removingAdmin = target?.role === "admin" && (role === "viewer" || suspended === true);
  if (removingAdmin) {
    const { count, error: countError } = await auth.context.client
      .from("profiles").select("user_id", { count: "exact", head: true }).eq("role", "admin");
    if (countError) return failure(500, "Jumlah admin tidak dapat diverifikasi.");
    if ((count ?? 0) <= 1) return failure(409, "Tidak bisa menonaktifkan atau mengubah role admin terakhir.");
  }

  if (role !== undefined || displayName !== undefined) {
    const updates: Record<string, unknown> = {};
    if (role !== undefined) updates.role = role;
    if (displayName !== undefined) updates.display_name = displayName.trim() || null;
    updates.updated_at = new Date().toISOString();
    const { error } = target
      ? await auth.context.client.from("profiles").update(updates).eq("user_id", userId)
      : role === undefined
        ? { error: new Error("Akun ini belum memiliki role. Pilih Viewer atau Admin terlebih dahulu.") }
        : await auth.context.client.from("profiles").insert({ user_id: userId, role, display_name: displayName?.trim() || null });
    if (error) return failure(500, "Profil akun gagal diperbarui.");
  }

  if (suspended !== undefined) {
    const { error } = await auth.context.client.auth.admin.updateUserById(userId, {
      ban_duration: suspended ? "876000h" : "none",
    });
    if (error) return failure(500, "Status akun gagal diperbarui.");
  }
  return NextResponse.json({ ok: true });
}
