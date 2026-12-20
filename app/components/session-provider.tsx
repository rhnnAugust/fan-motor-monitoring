"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase/client";
import type { AppUser, UserRole } from "@/app/components/app-shell";

type SessionState = { loading: boolean; user: AppUser | null; demoMode: boolean };
const SessionContext = createContext<SessionState>({ loading: true, user: null, demoMode: false });

export function SessionProvider({ children }: { children: ReactNode }) {
  const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
  const [loading, setLoading] = useState(!demoMode && Boolean(supabase));
  const [user, setUser] = useState<AppUser | null>(demoMode ? { id: "demo", role: "admin", displayName: "Admin demo", email: "" } : null);

  useEffect(() => {
    if (demoMode) return;
    if (!supabase) return;
    let active = true;
    let generation = 0;
    async function syncSession(session: Session | null) {
      const requestGeneration = ++generation;
      if (!session?.user) {
        if (active) { setUser(null); setLoading(false); }
        return;
      }
      const { data: profile, error } = await supabase!.from("profiles").select("role, display_name").eq("user_id", session.user.id).maybeSingle();
      if (!active || requestGeneration !== generation) return;
      if (error || !profile || (profile.role !== "admin" && profile.role !== "viewer")) {
        setUser(null);
      } else {
        setUser({ id: session.user.id, role: profile.role as UserRole, displayName: profile.display_name || session.user.email || "Pengguna", email: session.user.email || "" });
      }
      setLoading(false);
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        generation++;
        setUser(null);
        setLoading(false);
      } else if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "USER_UPDATED") {
        // Defer Supabase data work out of the auth callback to avoid holding its internal lock.
        window.setTimeout(() => { if (active) void syncSession(session); }, 0);
      }
    });
    void supabase.auth.getSession().then(({ data: { session } }) => syncSession(session));
    return () => { active = false; subscription.unsubscribe(); };
  }, [demoMode]);

  const value = useMemo(() => ({ loading, user, demoMode }), [loading, user, demoMode]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSessionState() { return useContext(SessionContext); }
