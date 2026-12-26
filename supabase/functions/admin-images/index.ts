import { adminHandler, env, PublicError, rest } from "../_shared/http.ts";

declare const Deno: { serve(handler: (req: Request) => Promise<Response>): void };

const PUBLIC_ID = /^dealglovia\/products\/[A-Za-z0-9-]+$/;

/** Cloudinary signature: sorted "key=value" pairs + API secret, SHA-1. */
async function sign(params: Record<string, string>) {
  const text = Object.keys(params).sort().map((key) => `${key}=${params[key]}`).join("&");
  const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(text + env("CLOUDINARY_API_SECRET")));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(adminHandler(async (body, req) => {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const cloud = env("CLOUDINARY_CLOUD_NAME");
  const apiKey = env("CLOUDINARY_API_KEY");

  if (body.action === "sign") {
    // Everything here is covered by the signature, so the browser cannot change
    // it. The transformation is "incoming": only the compressed file is stored.
    const params = {
      allowed_formats: "jpg,png,webp,avif",
      format: "webp",
      overwrite: "false",
      public_id: `dealglovia/products/${crypto.randomUUID()}`,
      timestamp,
      transformation: "c_limit,h_1600,w_1600/q_auto",
    };
    return {
      url: `https://api.cloudinary.com/v1_1/${cloud}/image/upload`,
      fields: { ...params, api_key: apiKey, signature: await sign(params) },
    };
  }

  if (body.action === "delete") {
    const publicId = body.public_id;
    if (typeof publicId !== "string" || !PUBLIC_ID.test(publicId)) throw new PublicError(400, "Invalid image.");

    const used = await rest(req, `product_images?select=product_id&limit=1&public_id=eq.${encodeURIComponent(publicId)}`);
    if (!used.ok) throw new Error(`Image usage check failed: ${used.status}`);
    if ((await used.json()).length > 0) throw new PublicError(409, "This image is still used by a product.");

    const params = { invalidate: "true", public_id: publicId, timestamp };
    const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/destroy`, {
      method: "POST",
      body: new URLSearchParams({ ...params, api_key: apiKey, signature: await sign(params) }),
    });
    if (!res.ok) throw new Error(`Cloudinary destroy failed: ${res.status}`);
    return { deleted: true };
  }

  throw new PublicError(400, "Unknown action.");
}));
