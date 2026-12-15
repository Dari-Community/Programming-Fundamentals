/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Supabase project URL. Without it (or the key) cloud save is off and Barfi stays local only. */
  readonly VITE_SUPABASE_URL?: string;
  /** Supabase anon or publishable key (public; Row Level Security protects the data). */
  readonly VITE_SUPABASE_ANON_KEY?: string;
}
