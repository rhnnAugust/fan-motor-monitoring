import { NextResponse } from "next/server";
import { adminAuth } from "@/lib/firebase/admin";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!adminAuth) return NextResponse.json({ error: "Firebase Admin belum dikonfigurasi." }, { status: 503 });
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return NextResponse.json({ error: "Login diperlukan." }, { status: 401 });
  try {
    const account = await adminAuth.verifyIdToken(token);
    const bootstrapEmail = process.env.FIREBASE_BOOTSTRAP_EMAIL?.trim().toLowerCase();
    if (!bootstrapEmail || account.email?.toLowerCase() !== bootstrapEmail) return NextResponse.json({ error: "Email ini tidak diizinkan untuk bootstrap admin." }, { status: 403 });
    const admins = await adminAuth.listUsers(1000);
    if (admins.users.some(user => user.customClaims?.role === "admin" && !user.disabled)) return NextResponse.json({ error: "Admin Firebase sudah tersedia." }, { status: 409 });
    await adminAuth.setCustomUserClaims(account.uid, { role: "admin" });
    return NextResponse.json({ ok: true });
  } catch { return NextResponse.json({ error: "Bootstrap admin gagal." }, { status: 401 }); }
}
