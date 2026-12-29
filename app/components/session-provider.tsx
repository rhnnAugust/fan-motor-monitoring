"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { onAuthStateChanged, getIdTokenResult } from "firebase/auth";
import { firebaseAuth, firebaseConfigured } from "@/lib/firebase/client";
import type { AppUser, UserRole } from "@/app/components/app-shell";

type SessionState = { loading: boolean; user: AppUser | null; demoMode: boolean };
const SessionContext = createContext<SessionState>({ loading: true, user: null, demoMode: false });

export function SessionProvider({ children }: { children: ReactNode }) {
  const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
  const [loading, setLoading] = useState(!demoMode && firebaseConfigured);
  const [user, setUser] = useState<AppUser | null>(demoMode ? { id: "demo", role: "admin", displayName: "Admin demo", email: "" } : null);

  useEffect(() => {
    if (demoMode || !firebaseAuth) return;
    let active = true;
    const unsubscribe = onAuthStateChanged(firebaseAuth, async (account) => {
      if (!account) { if (active) { setUser(null); setLoading(false); } return; }
      try {
        const token = await getIdTokenResult(account, true);
        const role = token.claims.role;
        if (!active) return;
        if (role === "admin" || role === "viewer") {
          setUser({ id: account.uid, role: role as UserRole, displayName: account.displayName || account.email || "Pengguna", email: account.email || "" });
        } else setUser(null);
      } catch { if (active) setUser(null); }
      if (active) setLoading(false);
    });
    return () => { active = false; unsubscribe(); };
  }, [demoMode]);

  const value = useMemo(() => ({ loading, user, demoMode }), [loading, user, demoMode]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSessionState() { return useContext(SessionContext); }
