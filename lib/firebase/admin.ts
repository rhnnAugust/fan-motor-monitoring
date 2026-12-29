import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getDatabase } from "firebase-admin/database";

function serviceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) return null;
  try { return JSON.parse(raw) as { project_id: string; client_email: string; private_key: string }; }
  catch { return null; }
}

const account = serviceAccount();
export const firebaseAdminReady = Boolean(account && process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL);
const app = firebaseAdminReady
  ? getApps()[0] ?? initializeApp({ credential: cert({
      projectId: account!.project_id,
      clientEmail: account!.client_email,
      privateKey: account!.private_key.replace(/\\n/g, "\n"),
    }), databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL })
  : null;

export const adminAuth = app ? getAuth(app) : null;
export const adminDb = app ? getDatabase(app) : null;

export async function requireFirebaseAdmin(request: Request) {
  if (!adminAuth || !adminDb) return { ok: false as const, status: 503, message: "Firebase Admin belum dikonfigurasi di server." };
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return { ok: false as const, status: 401, message: "Sesi login diperlukan." };
  try {
    const decoded = await adminAuth.verifyIdToken(token, true);
    if (decoded.role !== "admin") return { ok: false as const, status: 403, message: "Akses admin diperlukan." };
    return { ok: true as const, uid: decoded.uid };
  } catch {
    return { ok: false as const, status: 401, message: "Sesi login tidak valid." };
  }
}
