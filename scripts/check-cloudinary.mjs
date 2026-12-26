/**
 * Tells whether the Cloudinary API secret you just COPIED belongs to an API key.
 *   npm run check:cloudinary -- <cloud-name> <api-key>
 * The secret is read from the clipboard and never printed or saved. Nothing is uploaded.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";

/** Removes the usual copy mistakes. */
export function clean(copied, apiKey) {
  let text = copied.trim().replace(/^CLOUDINARY_(URL|API_SECRET)\s*=\s*/i, "").replace(/^["']|["']$/g, "").trim();
  const link = /^cloudinary:\/\/([^:]+):([^@]+)@/.exec(text);
  if (link && link[1] !== apiKey) return { problem: `This is the link of another API key (${link[1]}). Copy the secret of ${apiKey}.` };
  if (link) text = link[2];
  if (!text) return { problem: "The clipboard is empty. Copy the API secret first." };
  if (text === apiKey) return { problem: "This is the API KEY. Copy the API SECRET next to it." };
  if (/[*•]/.test(text)) return { problem: "This is the hidden form (****). Reveal the secret first, then copy it." };
  if (!/^[A-Za-z0-9_-]{20,60}$/.test(text)) return { problem: "This does not look like an API secret. Press the copy button next to the secret and run this again." };
  return { secret: text };
}

/** Signs a request without a file: a wrong secret is refused, a right one only misses the file. */
export async function check(cloud, apiKey, secret) {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = createHash("sha1").update(`timestamp=${timestamp}${secret}`).digest("hex");
  const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud)}/image/upload`, {
    method: "POST",
    body: new URLSearchParams({ timestamp, api_key: apiKey, signature }),
  });
  const message = (await res.json().catch(() => null))?.error?.message ?? "";
  if (/invalid signature/i.test(message)) return "wrong";
  if (/invalid api_key/i.test(message)) return "unknown-key";
  if (res.status === 400 && /file/i.test(message)) return "right";
  return `unclear (${res.status})`;
}

async function main() {
  const [cloud, apiKey] = process.argv.slice(2);
  if (!cloud || !apiKey) return console.log("Use: npm run check:cloudinary -- <cloud-name> <api-key>");
  const copied = execFileSync("powershell", ["-NoProfile", "-Command", "Get-Clipboard -Raw"], { encoding: "utf8" });
  const { secret, problem } = clean(copied, apiKey);
  if (problem) return console.log(`\n  X  ${problem}\n`);
  const result = await check(cloud, apiKey, secret).catch(() => "Cloudinary could not be reached, check your internet");
  if (result === "right") {
    execFileSync("clip", { input: secret });
    console.log("\n  OK  This secret is RIGHT, and a clean copy is in your clipboard.\n      Paste it now in Supabase > Edge Functions > Secrets > CLOUDINARY_API_SECRET and save.\n");
  } else if (result === "wrong") console.log(`\n  X  This secret does NOT belong to API key ${apiKey}. Copy the one in the same row as that key.\n`);
  else if (result === "unknown-key") console.log(`\n  X  Cloudinary does not know API key ${apiKey}.\n`);
  else console.log(`\n  ?  Cloudinary gave an unexpected answer: ${result}. Try again.\n`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main();
