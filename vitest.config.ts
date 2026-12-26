import { defineConfig } from "vitest/config";

// Tests must never talk to the real project, even when .env is filled in.
export default defineConfig({
  test: { env: { VITE_SUPABASE_URL: "", VITE_SUPABASE_ANON_KEY: "" } },
});
