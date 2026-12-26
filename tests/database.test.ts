// Runs the real migration and seed on an in-memory Postgres and checks who can do what.
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

const ADMIN = "raihanislam778571@gmail.com";
const ids = {
  admin: "00000000-0000-4000-8000-000000000001",
  user: "00000000-0000-4000-8000-000000000002",
  other: "00000000-0000-4000-8000-000000000003",
};
let db: PGlite;

type Who = { role: "anon" | "authenticated"; id?: string; method?: string };
const guest: Who = { role: "anon" };
const user: Who = { role: "authenticated", id: ids.user, method: "oauth" };
const other: Who = { role: "authenticated", id: ids.other, method: "password" };
const admin: Who = { role: "authenticated", id: ids.admin, method: "oauth" };

async function as<T = any>(who: Who, sql: string, params: unknown[] = []): Promise<T[]> {
  return db.transaction(async (tx) => {
    const claims = JSON.stringify({ sub: who.id, email: who.id === ids.admin ? ADMIN : "x@example.com", amr: [{ method: who.method }] });
    await tx.query("select set_config('request.jwt.claims', $1, true)", [claims]);
    await tx.exec(`set local role ${who.role}`);
    return (await tx.query<T>(sql, params)).rows;
  });
}
const save = (who: Who, payload: object) => as<{ id: string }>(who, "select save_product($1::jsonb) as id", [JSON.stringify(payload)]);

let phones: string;
const draft = (extra: object = {}) => ({
  title: "Test Phone X",
  category_id: phones,
  status: "draft",
  offers: [{ retailer: "Amazon", price: 100, shipping: 5.5, affiliate_url: "https://www.amazon.com/dp/1" }],
  images: [{ url: "https://i.test/a.jpg" }],
  section_ids: ["best-deals"],
  ...extra,
});

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; grant usage on schema auth, public to anon, authenticated;
    create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz, raw_user_meta_data jsonb default '{}');
    create table auth.identities (user_id uuid references auth.users(id), provider text, identity_data jsonb);
    create function auth.jwt() returns jsonb language sql stable as $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
    create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt() ->> 'sub')::uuid $$;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;`);
  const dir = "supabase/migrations/";
  await db.exec(readFileSync(dir + "20261226000000_init.sql", "utf8"));
  const seed = readFileSync("supabase/seed.sql", "utf8");
  await db.exec(seed);
  await db.exec(seed); // must be safe to run twice
  await db.exec(readFileSync("tests/fixtures/products.sql", "utf8"));
  await db.exec(`
    insert into auth.users (id, email, email_confirmed_at) values
      ('${ids.admin}', '${ADMIN}', now()), ('${ids.user}', 'user@gmail.com', now()), ('${ids.other}', 'other@example.com', now());
    insert into auth.identities values
      ('${ids.admin}', 'google', '{"email":"${ADMIN}"}'), ('${ids.user}', 'google', '{"email":"user@gmail.com"}');`);
  phones = (await as(guest, "select id from categories where slug = 'phones'"))[0].id;
}, 60_000);

describe("admin identity", () => {
  const isAdmin = async (who: Who) => (await as(who, "select is_admin() as ok"))[0].ok;

  it("accepts only the admin Gmail signed in through Google", async () => {
    expect(await isAdmin(admin)).toBe(true);
    expect(await isAdmin(user)).toBe(false);
    expect(await isAdmin(guest)).toBe(false);
  });
  it("rejects the admin address when the session came from a password", async () => {
    expect(await isAdmin({ ...admin, method: "password" })).toBe(false);
  });
  it("rejects an account that only claims the admin address", async () => {
    await db.exec(`update auth.users set email = '${ADMIN}' where id = '${ids.other}'`);
    expect(await isAdmin({ ...other, method: "oauth" })).toBe(false);
    await db.exec(`update auth.users set email = 'other@example.com' where id = '${ids.other}'`);
  });
});

describe("catalog access", () => {
  it("lets guests read published products with offers", async () => {
    expect((await as(guest, "select id from products")).length).toBe(20);
    expect((await as(guest, "select id from retailer_offers")).length).toBeGreaterThan(50);
  });
  it("hides drafts, their offers and their sections from everyone but the admin", async () => {
    const [{ id }] = await save(admin, draft());
    for (const who of [guest, user]) {
      expect(await as(who, "select id from products where id = $1", [id])).toEqual([]);
      expect(await as(who, "select id from retailer_offers where product_id = $1", [id])).toEqual([]);
      expect(await as(who, "select section_id from product_sections where product_id = $1", [id])).toEqual([]);
    }
    expect((await as(admin, "select id from products where id = $1", [id])).length).toBe(1);
    await as(admin, "delete from products where id = $1", [id]);
  });
  it("blocks writes from guests and normal users", async () => {
    await expect(save(guest, draft())).rejects.toThrow();
    await expect(save(user, draft())).rejects.toThrow(/Admin access required/);
    for (const table of ["categories", "brands"]) {
      await expect(as(guest, `insert into ${table} (slug, name) values ('hack', 'Hack')`)).rejects.toThrow();
      await expect(as(user, `insert into ${table} (slug, name) values ('hack', 'Hack')`)).rejects.toThrow();
    }
    expect(await as(user, "update products set title = 'Hacked' returning id")).toEqual([]);
    expect(await as(user, "update retailer_offers set price = 1 returning id")).toEqual([]);
    expect(await as(user, "delete from products returning id")).toEqual([]);
    await expect(as(guest, "delete from products")).rejects.toThrow();
  });
});

describe("categories", () => {
  it("lets the admin add a category and a subcategory, two levels only", async () => {
    const add = async (slug: string, parent: string | null) =>
      (await as(admin, "insert into categories (name, slug, parent_id, sort_order) values ('New', $1, $2, 12) returning id", [slug, parent]))[0].id as string;
    const top = await add("new-top", null);
    const sub = await add("new-sub", top);
    await expect(add("too-deep", sub)).rejects.toThrow(/cannot contain/);
    expect((await as(guest, "select id from categories where id in ($1, $2)", [top, sub])).length).toBe(2);
    await as(admin, "delete from categories where id = $1", [top]);
  });
});

describe("save_product", () => {
  it("creates, publishes and edits in place", async () => {
    const [{ id }] = await save(admin, draft({ status: "published" }));
    const [row] = await as(guest, "select slug, published_at, (select total from retailer_offers where product_id = p.id) as total from products p where id = $1", [id]);
    expect(row.slug).toBe("test-phone-x");
    expect(row.published_at).toBeTruthy();
    expect(Number(row.total)).toBe(105.5);

    await db.query("update retailer_offers set last_checked = '2020-01-01' where product_id = $1", [id]);
    const checked = async () => new Date((await as(admin, "select last_checked from retailer_offers where product_id = $1", [id]))[0].last_checked).getFullYear();
    await save(admin, draft({ id, title: "Renamed", status: "published" }));
    expect(await checked()).toBe(2020); // same price: date must not move
    await save(admin, draft({ id, status: "published", prices_checked: true }));
    expect(await checked()).toBeGreaterThan(2020);
    expect((await as(admin, "select slug from products where id = $1", [id]))[0].slug).toBe("test-phone-x");

    const [second] = await save(admin, draft());
    expect((await as(admin, "select slug from products where id = $1", [second.id]))[0].slug).toBe("test-phone-x-2");
    await as(admin, "delete from products where id in ($1, $2)", [id, second.id]);
  });
  it("keeps up to five pictures in order, visible only with their product", async () => {
    const picture = (n: number) => ({ url: `https://i.test/${n}.jpg`, public_id: `dealglovia/products/p${n}` });
    const urls = async (who: typeof admin, id: string) => (await as(who, "select url from product_images where product_id = $1 order by position", [id])).map((r) => r.url);
    const [{ id }] = await save(admin, draft({ images: [1, 2, 3, 4, 5].map(picture) }));
    expect(await urls(admin, id)).toHaveLength(5);
    expect(await urls(guest, id)).toEqual([]); // still a draft
    await save(admin, draft({ id, status: "published", images: [picture(3), picture(1)] }));
    expect(await urls(guest, id)).toEqual(["https://i.test/3.jpg", "https://i.test/1.jpg"]);
    await expect(save(admin, draft({ images: [picture(1)] }))).rejects.toThrow(); // one upload, one product
    await expect(as(user, "insert into product_images (product_id, position, url) values ($1, 4, 'https://x.test/a')", [id])).rejects.toThrow();
    expect(await as(user, "delete from product_images returning url")).toEqual([]);
    await as(admin, "delete from products where id = $1", [id]);
    expect(await urls(admin, id)).toEqual([]);
  });
  it("rejects bad input and leaves nothing behind", async () => {
    const offer = draft().offers[0];
    const bad = [
      { status: "published", offers: [] },
      { title: "" },
      { category_id: ids.user },
      { status: "published", images: [] },
      { images: [{ url: "javascript:alert(1)" }] },
      { images: [{ url: "" }] },
      { images: [{ url: "https://i.test/a.jpg", public_id: "someone/else" }] },
      { images: Array.from({ length: 6 }, (_, i) => ({ url: `https://i.test/${i}.jpg` })) },
      { rating: 9 },
      { offers: [{ ...offer, affiliate_url: "javascript:alert(1)" }] },
      { offers: [{ ...offer, affiliate_url: "" }] },
      { offers: [{ ...offer, price: -1 }] },
      { offers: [offer, offer] },
    ];
    for (const extra of bad) await expect(save(admin, draft(extra)), JSON.stringify(extra)).rejects.toThrow();
    expect((await as(admin, "select id from products")).length).toBe(20);
  });
  it("refuses to delete a category that still has products", async () => {
    await expect(as(admin, "delete from categories where slug = 'phones'")).rejects.toThrow();
  });
});

describe("personal data", () => {
  it("keeps every wishlist private to its owner", async () => {
    const [{ id }] = await as(guest, "select id from products limit 1");
    await as(user, "insert into wishlists (product_id) values ($1)", [id]);
    expect((await as(user, "select * from wishlists")).length).toBe(1);
    expect(await as(other, "select * from wishlists")).toEqual([]);
    expect(await as(other, "delete from wishlists returning product_id")).toEqual([]);
    await expect(as(guest, "select * from wishlists")).rejects.toThrow();
    await expect(as(other, "insert into wishlists (user_id, product_id) values ($1, $2)", [ids.user, id])).rejects.toThrow();
  });
  it("shows each user only their own profile", async () => {
    expect((await as(user, "select id from profiles")).map((r) => r.id)).toEqual([ids.user]);
    await expect(as(user, "update profiles set email = 'x@y.zz'")).rejects.toThrow();
  });
  it("accepts messages and subscriptions but never shows them to the public", async () => {
    await as(guest, "insert into contact_messages (name, email, topic, message) values ('A', 'a@b.co', 'General', 'Hello there')");
    await as(guest, "select subscribe_newsletter('A@b.co')");
    await as(guest, "select subscribe_newsletter('a@b.co')");
    await expect(as(guest, "select * from contact_messages")).rejects.toThrow();
    expect(await as(user, "select * from contact_messages")).toEqual([]);
    expect(await as(user, "select * from newsletter_subscribers")).toEqual([]);
    expect((await as(admin, "select * from contact_messages")).length).toBe(1);
    expect((await as(admin, "select * from newsletter_subscribers")).length).toBe(1);
  });
});
