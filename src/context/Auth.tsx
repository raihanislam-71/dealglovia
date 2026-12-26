import type { User } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { supabase } from "../lib/supabase";

interface Auth {
  /** False while the saved session and the admin check are still loading. */
  ready: boolean;
  user: User | null;
  isAdmin: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<Auth>({ ready: true, user: null, isAdmin: false, signOut: async () => {} });
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [sessionLoaded, setSessionLoaded] = useState(!supabase);
  // The admin answer belongs to one session; a new sign-in must be checked again.
  const [checked, setChecked] = useState<{ key: string; isAdmin: boolean } | null>(null);
  const key = user ? `${user.id}:${user.last_sign_in_at}` : "";

  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setSessionLoaded(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!supabase || !key) return;
    let current = true;
    // Only decides what to SHOW. The database checks every admin action itself.
    supabase.rpc("is_admin").then(({ data }) => {
      if (current) setChecked({ key, isAdmin: data === true });
    });
    return () => {
      current = false;
    };
  }, [key]);

  const value = useMemo<Auth>(
    () => ({
      ready: sessionLoaded && (!key || checked?.key === key),
      user,
      isAdmin: Boolean(key) && checked?.key === key && checked.isAdmin,
      signOut: async () => {
        // "local" ends this browser's session even when the network is down.
        await supabase?.auth.signOut({ scope: "local" });
      },
    }),
    [sessionLoaded, key, checked, user],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
