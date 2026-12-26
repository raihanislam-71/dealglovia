# DealGlovia

Price-comparison affiliate website. Public site and admin panel are one React app;
the admin panel lives at `/admin`.

Stack: TypeScript, React, Vite, Tailwind CSS · Supabase (Postgres, Auth, Edge Functions) · Cloudinary.

## Run locally

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # prices, filters, database access rules, Edge Functions
npm run build    # type-check + production files in dist/
```

The site needs the `.env` file below: without it no products can be loaded.
Example products for the tests are in `tests/fixtures`; the website never uses them.

## Connect Supabase

1. **Create a project** at supabase.com.
2. **Database:** in SQL Editor run `supabase/migrations/20261226000000_init.sql`, then `supabase/seed.sql`
   (starter categories and brands). Add products in `/admin`.
3. **`.env`:** copy `.env.example` to `.env` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`
   (Project Settings → API). Restart `npm run dev`.
4. **Google sign-in:**
   - Google Cloud Console → Credentials → OAuth client ID → Web application. Authorized redirect URI:
     `https://<project-ref>.supabase.co/auth/v1/callback`
   - Supabase → Authentication → Providers → Google: enable, paste the client ID and client secret.
   - Supabase → Authentication → URL Configuration: Site URL = your domain (or `http://localhost:5173`).
     Redirect URLs: `http://localhost:5173/**` and `https://<your-domain>/**`
   - Keep "Confirm email" switched on.
   - Until Google is enabled, its button tells the visitor that it is not available yet.
   - Supabase's built-in email sender is for testing only. Set up your own SMTP before going live.
5. **Secrets:** Edge Functions → Secrets: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`.
   Supabase adds its own `SUPABASE_*` values automatically. If uploads are refused, copy the API secret and run
   `npm run check:cloudinary -- <cloud-name> <api-key>`: it tells whether the secret belongs to that key.
6. **Deploy the functions:**

   ```bash
   npx supabase login
   npx supabase link --project-ref <project-ref>
   npx supabase functions deploy admin-images fetch-product
   ```

## Hosting

Live at https://dealglovia.pages.dev (Cloudflare Pages, project `dealglovia`). Product changes made in
`/admin` show at once. After a code change, publish again:

```bash
npm run build
npx wrangler login
npx wrangler pages deploy dist --project-name dealglovia --branch main
```

With a new domain, also change Supabase → Authentication → URL Configuration (Site URL and Redirect URLs).

## How it is protected

- The admin address is written in one place: the SQL function `is_admin()`. It also requires that the
  session came from Google sign-in, so registering that address with a password gives nothing.
- Row Level Security checks every read and write. Hiding the Admin button is only cosmetic.
- Image uploads are signed by `admin-images` after the admin check. No unsigned upload preset is used.
- A product has 1 to 5 pictures (the first is the main one). The database enforces the limit.
- One upload = one compressed file in Cloudinary. Card, detail and thumbnail sizes are delivery URLs of it.
- `fetch-product` opens only known retailer domains and re-checks every redirect.

## Where things are

| Path | What |
| --- | --- |
| `src/pages`, `src/components` | Public website |
| `src/pages/admin` | Admin panel (loaded only at `/admin`) |
| `src/lib` | Prices, filters, data access |
| `supabase/migrations` | Tables, access rules, `save_product()` |
| `supabase/functions` | `admin-images`, `fetch-product` |

Contact messages and newsletter addresses are in the tables `contact_messages` and
`newsletter_subscribers` (Supabase → Table Editor). Add social media links in `src/components/Footer.tsx`.
