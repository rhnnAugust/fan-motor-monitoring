import { NextResponse } from "next/server";
import { adminAuth } from "@/lib/firebase/admin";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!adminAuth) return NextResponse.json({ error: "Firebase Admin belum dikonfigurasi." }, { status: 503 });
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return NextResponse.json({ error: "Login diperlukan." }, { status: 401 });
  let account;
  try {
    account = await adminAuth.verifyIdToken(token, true);
  } catch {
    return NextResponse.json({ error: "Token login Firebase tidak dapat diverifikasi oleh server." }, { status: 401 });
  }
  const bootstrapEmail = process.env.FIREBASE_BOOTSTRAP_EMAIL?.trim().toLowerCase();
  if (!bootstrapEmail) return NextResponse.json({ error: "FIREBASE_BOOTSTRAP_EMAIL belum diatur untuk Production." }, { status: 503 });
  if (account.email?.toLowerCase() !== bootstrapEmail) return NextResponse.json({ error: "Email login tidak sama dengan FIREBASE_BOOTSTRAP_EMAIL." }, { status: 403 });
  try {
    const admins = await adminAuth.listUsers(1000);
    if (admins.users.some(user => user.customClaims?.role === "admin" && !user.disabled)) return NextResponse.json({ error: "Admin Firebase sudah tersedia." }, { status: 409 });
    await adminAuth.setCustomUserClaims(account.uid, { role: "admin" });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Firebase admin bootstrap operation failed", error);
    return NextResponse.json({ error: "Server gagal mengatur role admin. Periksa FIREBASE_SERVICE_ACCOUNT_JSON di Vercel Production." }, { status: 500 });
  }
}
