import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

const SESSION_ONLY = "dealglovia-session-only";

/** "Remember me" off keeps the session in this tab only. */
export function rememberSession(remember: boolean) {
  if (remember) localStorage.removeItem(SESSION_ONLY);
  else localStorage.setItem(SESSION_ONLY, "1");
}

const storage = {
  getItem: (key: string) => sessionStorage.getItem(key) ?? localStorage.getItem(key),
  setItem: (key: string, value: string) => {
    // The one-time code verifier must survive opening an email link in a new tab.
    const tabOnly = localStorage.getItem(SESSION_ONLY) && !key.endsWith("code-verifier");
    (tabOnly ? sessionStorage : localStorage).setItem(key, value);
    (tabOnly ? localStorage : sessionStorage).removeItem(key);
  },
  removeItem: (key: string) => {
    sessionStorage.removeItem(key);
    localStorage.removeItem(key);
  },
};

/** null until .env is filled in: the website then says that prices cannot be loaded. */
export const supabase =
  url && anonKey ? createClient(url, anonKey, { auth: { flowType: "pkce", detectSessionInUrl: true, storage } }) : null;

export const NOT_CONNECTED = "Supabase is not connected yet. Add the two values from .env.example to .env and restart.";

export function requireSupabase() {
  if (!supabase) throw new Error(NOT_CONNECTED);
  return supabase;
}

/**
 * Supabase answers switched-off Google sign-in with a bare error page, so ask first.
 * When the question itself fails, let the sign-in go on.
 */
export async function googleEnabled(): Promise<boolean> {
  requireSupabase();
  try {
    const res = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: anonKey! } });
    return !res.ok || (await res.json()).external?.google !== false;
  } catch {
    return true;
  }
}

/** Calls an Edge Function and turns its JSON error into a normal Error. */
export async function callFunction<T>(name: string, body: object): Promise<T> {
  const { data, error } = await requireSupabase().functions.invoke(name, { body });
  if (!error) return data as T;
  const details = await (error.context as Response | undefined)?.json?.().catch(() => null);
  throw new Error(details?.error ?? "The server could not be reached. Please try again.");
}
