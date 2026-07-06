// Separate Supabase client for the admin surface.
// Stores the auth session in sessionStorage (cleared on tab close)
// so the admin tab is isolated from the customer site's localStorage session.
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;

// Fallback to in-memory storage if sessionStorage is unavailable (e.g. SSR / restrictive contexts)
const memoryStore = new Map<string, string>();
const inMemoryStorage = {
  getItem: (k: string) => memoryStore.get(k) ?? null,
  setItem: (k: string, v: string) => { memoryStore.set(k, v); },
  removeItem: (k: string) => { memoryStore.delete(k); },
};

const adminStorage =
  typeof window !== "undefined" && typeof window.sessionStorage !== "undefined"
    ? window.sessionStorage
    : (inMemoryStorage as unknown as Storage);

export const adminSupabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storage: adminStorage,
    storageKey: "sanu-admin-auth",
    persistSession: true,
    autoRefreshToken: true,
  },
});
