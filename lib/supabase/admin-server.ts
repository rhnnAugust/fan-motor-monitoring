import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type AdminContext = {
  userId: string;
  client: SupabaseClient;
};

export type AdminAuthResult =
  | { ok: true; context: AdminContext }
  | { ok: false; status: number; message: string };

export async function requireAdmin(request: Request): Promise<AdminAuthResult> {
  const authorization = request.headers.get("authorization");
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const secretKey = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !publishableKey) {
    return { ok: false, status: 503, message: "Konfigurasi Supabase belum lengkap." };
  }
  if (!token) return { ok: false, status: 401, message: "Sesi login diperlukan." };

  const authClient = createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: { user }, error: authError } = await authClient.auth.getUser(token);
  if (authError || !user) return { ok: false, status: 401, message: "Sesi login tidak valid." };

  const { data: profile, error: profileError } = await authClient
    .from("profiles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();
  if (profileError || profile?.role !== "admin") {
    return { ok: false, status: 403, message: "Akses admin diperlukan." };
  }
  if (!secretKey) {
    return { ok: false, status: 503, message: "Secret key Supabase belum diatur di server." };
  }

  const client = createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return { ok: true, context: { userId: user.id, client } };
}
