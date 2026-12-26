declare const Deno: { env: { get(name: string): string | undefined } };

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};

/** An error whose message is safe to show to the user. */
export class PublicError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function env(name: string): string {
  const value = Deno.env.get(name);
  if (!value) {
    console.error(`Missing secret: ${name}`);
    throw new PublicError(500, "The server is not fully configured yet.");
  }
  return value;
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });

/** Calls the Supabase REST API with the caller's own token, so RLS applies. */
export function rest(req: Request, path: string, init: RequestInit = {}) {
  return fetch(`${env("SUPABASE_URL")}/rest/v1/${path}`, {
    ...init,
    headers: {
      // The website's own public key, so this keeps working when legacy keys are switched off.
      apikey: req.headers.get("apikey") ?? "",
      Authorization: req.headers.get("Authorization") ?? "",
      "Content-Type": "application/json",
    },
  });
}

async function requireAdmin(req: Request) {
  if (!req.headers.get("Authorization")?.startsWith("Bearer ")) throw new PublicError(401, "Please sign in.");
  const res = await rest(req, "rpc/is_admin", { method: "POST", body: "{}" });
  if (!res.ok) throw new PublicError(401, "Please sign in again.");
  if ((await res.json()) !== true) throw new PublicError(403, "Admin access required.");
}

/** Wraps a handler: CORS, POST only, admin only, and no internal details in errors. */
export function adminHandler(handle: (body: Record<string, unknown>, req: Request) => Promise<unknown>) {
  return async (req: Request): Promise<Response> => {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
    try {
      if (req.method !== "POST") throw new PublicError(405, "Method not allowed.");
      await requireAdmin(req);
      const body = await req.json().catch(() => null);
      if (!body || typeof body !== "object") throw new PublicError(400, "Invalid request.");
      return json(200, await handle(body as Record<string, unknown>, req));
    } catch (error) {
      if (error instanceof PublicError) return json(error.status, { error: error.message });
      console.error(error instanceof Error ? error.message : "Unknown error");
      return json(500, { error: "Something went wrong. Please try again." });
    }
  };
}
