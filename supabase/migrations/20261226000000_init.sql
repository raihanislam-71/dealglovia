-- DealGlovia schema, access rules and admin functions.
-- Run once in the Supabase SQL Editor (or with `supabase db push`).

-- ───────────── Who is the admin? ─────────────
-- This function is the ONLY place the admin Gmail is written. The website, the
-- Edge Functions and every policy below ask this function.
--
-- An email match alone is not enough: anybody could try to register that address
-- with a password. The session must also have come from Google sign-in ("oauth")
-- and the account must own a Google identity with the same address.
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select auth.jwt()) -> 'amr' @> '[{"method":"oauth"}]'::jsonb, false)
    and exists (
      select 1
      from auth.users u
      join auth.identities i on i.user_id = u.id and i.provider = 'google'
      where u.id = (select auth.uid())
        and u.email_confirmed_at is not null
        and lower(u.email) = 'raihanislam778571@gmail.com'
        and lower(i.identity_data ->> 'email') = 'raihanislam778571@gmail.com'
    );
$$;

-- ───────────── Tables ─────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text check (char_length(full_name) <= 120),
  created_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.categories (id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  icon text not null default 'category' check (icon ~ '^[a-z0-9_]{1,40}$'),
  image_url text check (image_url ~ '^(https://|/images/)' and char_length(image_url) <= 1000),
  sort_order int not null default 100,
  created_at timestamptz not null default now(),
  check (parent_id is distinct from id)
);
create index categories_parent_idx on public.categories (parent_id);

create table public.brands (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  created_at timestamptz not null default now()
);
create unique index brands_name_idx on public.brands (lower(name));

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(btrim(title)) between 2 and 200),
  description text not null default '' check (char_length(description) <= 5000),
  highlights text[] not null default '{}' check (cardinality(highlights) <= 20),
  category_id uuid not null references public.categories (id) on delete restrict,
  subcategory_id uuid references public.categories (id) on delete set null,
  brand_id uuid references public.brands (id) on delete restrict,
  rating numeric(2,1) check (rating between 0 and 5),
  review_count int not null default 0 check (review_count >= 0),
  list_price numeric(10,2) check (list_price > 0),
  status text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status = 'draft' or published_at is not null)
);
create index products_status_idx on public.products (status, published_at desc);
create index products_category_idx on public.products (category_id);
create index products_subcategory_idx on public.products (subcategory_id);
create index products_brand_idx on public.products (brand_id);

-- 1 to 5 pictures per product; position 0 is the main one shown on cards.
-- public_id is set only for Cloudinary uploads, and one upload belongs to one product.
create table public.product_images (
  product_id uuid not null references public.products (id) on delete cascade,
  position int not null check (position between 0 and 4),
  url text not null check (url ~ '^(https://|/images/)' and char_length(url) <= 1000),
  public_id text unique check (public_id ~ '^dealglovia/products/[A-Za-z0-9-]+$'),
  primary key (product_id, position)
);

create table public.retailer_offers (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  retailer text not null check (char_length(btrim(retailer)) between 1 and 60),
  price numeric(10,2) not null check (price > 0),
  shipping numeric(10,2) not null default 0 check (shipping >= 0),
  total numeric(10,2) generated always as (price + shipping) stored,
  stock text not null default 'in_stock' check (stock in ('in_stock', 'low_stock', 'out_of_stock')),
  delivery text not null default '' check (char_length(delivery) <= 60),
  affiliate_url text not null check (affiliate_url ~* '^https://[^\s/]+\.[^\s]+$' and char_length(affiliate_url) <= 2000),
  last_checked timestamptz not null default now(),
  unique (product_id, retailer)
);

create table public.home_sections (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  title text not null,
  badge_type text not null check (badge_type in ('text', 'discount', 'rating')),
  badge_text text,
  max_price numeric(10,2),
  sort_order int not null
);

create table public.product_sections (
  product_id uuid not null references public.products (id) on delete cascade,
  section_id text not null references public.home_sections (id) on delete cascade,
  position int not null default 0, -- lower comes first; ties show the newest product first
  primary key (product_id, section_id)
);
create index product_sections_section_idx on public.product_sections (section_id);

create table public.wishlists (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
create index wishlists_product_idx on public.wishlists (product_id);

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  email text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  topic text not null check (char_length(topic) between 1 and 60),
  message text not null check (char_length(btrim(message)) between 5 and 4000),
  created_at timestamptz not null default now()
);

create table public.newsletter_subscribers (
  email text primary key check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  created_at timestamptz not null default now()
);

-- "Newly Added" is not a row here: the website builds it from published_at.
insert into public.home_sections (id, title, badge_type, badge_text, max_price, sort_order) values
  ('best-sellers',    'Best Sellers',              'text',     'Best Seller',   null, 1),
  ('best-deals',      'Best Deals',                'discount', null,            null, 2),
  ('top-rated',       'Best Products / Top Rated', 'rating',   null,            null, 3),
  ('best-for-gamers', 'Best for Gamers',           'text',     'For Gamers',    null, 4),
  ('trending-now',    'Trending Now',              'text',     'Trending',      null, 5),
  ('best-under-100',  'Best Under $100',           'text',     'Under $100',    100,  6),
  ('editors-picks',   'Editor''s Picks',           'text',     'Editor''s Pick', null, 7);

-- ───────────── Triggers ─────────────
create function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'), 120))
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users for each row execute function public.handle_new_user();

-- Accounts that already existed before this script.
insert into public.profiles (id, email)
select id, email from auth.users on conflict (id) do nothing;

create function public.touch_product()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end $$;

create trigger products_touch
  before insert or update on public.products for each row execute function public.touch_product();

-- Categories are exactly two levels: category → subcategory.
create function public.check_category_depth()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.parent_id is not null and (
    exists (select 1 from public.categories p where p.id = new.parent_id and p.parent_id is not null)
    or exists (select 1 from public.categories c where c.parent_id = new.id)
  ) then
    raise exception 'Subcategories cannot contain other categories' using errcode = '23514';
  end if;
  return new;
end $$;

create trigger categories_depth
  before insert or update of parent_id on public.categories for each row execute function public.check_category_depth();

-- ───────────── Functions called by the website ─────────────
-- Saves a product, its pictures, offers and Home sections in ONE transaction.
-- Runs with the caller's rights, so Row Level Security still applies.
create function public.save_product(payload jsonb)
returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  pid uuid := nullif(payload ->> 'id', '')::uuid;
  new_status text := coalesce(payload ->> 'status', 'draft');
  cat uuid := nullif(payload ->> 'category_id', '')::uuid;
  sub uuid := nullif(payload ->> 'subcategory_id', '')::uuid;
  base_slug text;
  new_slug text;
  n int := 1;
  old_offers jsonb := '[]';
begin
  if not public.is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if not exists (select 1 from public.categories where id = cat and parent_id is null) then
    raise exception 'Choose a category' using errcode = '23514';
  end if;
  if sub is not null and not exists (select 1 from public.categories where id = sub and parent_id = cat) then
    raise exception 'The subcategory does not belong to this category' using errcode = '23514';
  end if;
  if new_status = 'published' and jsonb_array_length(coalesce(payload -> 'offers', '[]')) = 0 then
    raise exception 'Add at least one retailer offer before publishing' using errcode = '23514';
  end if;
  if new_status = 'published' and jsonb_array_length(coalesce(payload -> 'images', '[]')) = 0 then
    raise exception 'Add at least one picture before publishing' using errcode = '23514';
  end if;
  if jsonb_array_length(coalesce(payload -> 'images', '[]')) > 5 then
    raise exception 'A product can have at most 5 pictures' using errcode = '23514';
  end if;

  if pid is null then
    base_slug := coalesce(nullif(btrim(regexp_replace(lower(left(payload ->> 'title', 80)), '[^a-z0-9]+', '-', 'g'), '-'), ''), 'product');
    new_slug := base_slug;
    while exists (select 1 from public.products where slug = new_slug) loop
      n := n + 1;
      new_slug := base_slug || '-' || n;
    end loop;
    pid := gen_random_uuid();
    insert into public.products (id, slug, title, category_id) values (pid, new_slug, payload ->> 'title', cat);
  end if;

  update public.products set
    title = btrim(payload ->> 'title'),
    description = coalesce(payload ->> 'description', ''),
    highlights = array(select btrim(h) from jsonb_array_elements_text(coalesce(payload -> 'highlights', '[]')) h where btrim(h) <> ''),
    category_id = cat,
    subcategory_id = sub,
    brand_id = nullif(payload ->> 'brand_id', '')::uuid,
    rating = nullif(payload ->> 'rating', '')::numeric,
    review_count = coalesce(nullif(payload ->> 'review_count', '')::int, 0),
    list_price = nullif(payload ->> 'list_price', '')::numeric,
    status = new_status
  where id = pid;
  if not found then
    raise exception 'Product not found' using errcode = 'P0002';
  end if;

  delete from public.product_images where product_id = pid;
  insert into public.product_images (product_id, position, url, public_id)
  select pid, i.n - 1, btrim(i.image ->> 'url'), nullif(i.image ->> 'public_id', '')
  from jsonb_array_elements(coalesce(payload -> 'images', '[]')) with ordinality as i(image, n);

  select coalesce(jsonb_agg(to_jsonb(o)), '[]') into old_offers from public.retailer_offers o where o.product_id = pid;
  delete from public.retailer_offers where product_id = pid;

  -- "Last checked" moves only when the offer changed or the admin confirmed the prices.
  insert into public.retailer_offers (product_id, retailer, price, shipping, stock, delivery, affiliate_url, last_checked)
  select pid, btrim(x.retailer), x.price, coalesce(x.shipping, 0), coalesce(x.stock, 'in_stock'),
         coalesce(x.delivery, ''), btrim(x.affiliate_url),
         case when coalesce((payload ->> 'prices_checked')::boolean, false) then now()
              else coalesce((
                select (o ->> 'last_checked')::timestamptz from jsonb_array_elements(old_offers) o
                where o ->> 'retailer' = btrim(x.retailer)
                  and (o ->> 'price')::numeric = x.price
                  and (o ->> 'shipping')::numeric = coalesce(x.shipping, 0)
                  and o ->> 'stock' = coalesce(x.stock, 'in_stock')
              ), now()) end
  from jsonb_to_recordset(coalesce(payload -> 'offers', '[]'))
    as x(retailer text, price numeric, shipping numeric, stock text, delivery text, affiliate_url text);

  delete from public.product_sections
  where product_id = pid
    and section_id not in (select jsonb_array_elements_text(coalesce(payload -> 'section_ids', '[]')));
  insert into public.product_sections (product_id, section_id)
  select pid, s from jsonb_array_elements_text(coalesce(payload -> 'section_ids', '[]')) s
  on conflict do nothing;

  return pid;
end $$;

-- Definer so the caller cannot find out whether an address is already subscribed.
create function public.subscribe_newsletter(subscriber_email text)
returns void language sql security definer set search_path = ''
as $$
  insert into public.newsletter_subscribers (email) values (lower(btrim(subscriber_email))) on conflict do nothing;
$$;

-- ───────────── Row Level Security ─────────────
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.brands enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.retailer_offers enable row level security;
alter table public.home_sections enable row level security;
alter table public.product_sections enable row level security;
alter table public.wishlists enable row level security;
alter table public.contact_messages enable row level security;
alter table public.newsletter_subscribers enable row level security;

create policy "read categories" on public.categories for select to anon, authenticated using (true);
create policy "admin inserts categories" on public.categories for insert to authenticated with check ((select public.is_admin()));
create policy "admin updates categories" on public.categories for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin deletes categories" on public.categories for delete to authenticated using ((select public.is_admin()));

create policy "read brands" on public.brands for select to anon, authenticated using (true);
create policy "admin inserts brands" on public.brands for insert to authenticated with check ((select public.is_admin()));
create policy "admin updates brands" on public.brands for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin deletes brands" on public.brands for delete to authenticated using ((select public.is_admin()));

create policy "read published products" on public.products for select to anon, authenticated using (status = 'published' or (select public.is_admin()));
create policy "admin inserts products" on public.products for insert to authenticated with check ((select public.is_admin()));
create policy "admin updates products" on public.products for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin deletes products" on public.products for delete to authenticated using ((select public.is_admin()));

-- The subqueries see only products the caller may see, so drafts stay hidden.
create policy "read offers of visible products" on public.retailer_offers for select to anon, authenticated using (exists (select 1 from public.products p where p.id = product_id));
create policy "admin inserts offers" on public.retailer_offers for insert to authenticated with check ((select public.is_admin()));
create policy "admin updates offers" on public.retailer_offers for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin deletes offers" on public.retailer_offers for delete to authenticated using ((select public.is_admin()));

create policy "read images of visible products" on public.product_images for select to anon, authenticated using (exists (select 1 from public.products p where p.id = product_id));
create policy "admin inserts images" on public.product_images for insert to authenticated with check ((select public.is_admin()));
create policy "admin deletes images" on public.product_images for delete to authenticated using ((select public.is_admin()));

create policy "read home sections" on public.home_sections for select to anon, authenticated using (true);
create policy "read sections of visible products" on public.product_sections for select to anon, authenticated using (exists (select 1 from public.products p where p.id = product_id));
create policy "admin inserts product sections" on public.product_sections for insert to authenticated with check ((select public.is_admin()));
create policy "admin deletes product sections" on public.product_sections for delete to authenticated using ((select public.is_admin()));

create policy "own profile" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "edit own profile" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "read own wishlist" on public.wishlists for select to authenticated using (user_id = (select auth.uid()));
create policy "add to own wishlist" on public.wishlists for insert to authenticated with check (user_id = (select auth.uid()) and exists (select 1 from public.products p where p.id = product_id));
create policy "remove from own wishlist" on public.wishlists for delete to authenticated using (user_id = (select auth.uid()));

create policy "send contact message" on public.contact_messages for insert to anon, authenticated with check (true);
create policy "admin reads messages" on public.contact_messages for select to authenticated using ((select public.is_admin()));
create policy "admin reads subscribers" on public.newsletter_subscribers for select to authenticated using ((select public.is_admin()));

-- ───────────── Privileges ─────────────
-- Start from nothing, then grant only what the website uses.
revoke all on public.profiles, public.categories, public.brands, public.products, public.product_images, public.retailer_offers,
  public.home_sections, public.product_sections, public.wishlists, public.contact_messages,
  public.newsletter_subscribers from anon, authenticated;

grant select on public.categories, public.brands, public.products, public.product_images, public.retailer_offers,
  public.home_sections, public.product_sections to anon, authenticated;
grant insert, update, delete on public.categories, public.brands, public.products, public.retailer_offers to authenticated;
grant insert, delete on public.product_sections, public.product_images to authenticated;
grant select, insert, delete on public.wishlists to authenticated;
grant select, update (full_name) on public.profiles to authenticated;
grant insert (name, email, topic, message) on public.contact_messages to anon, authenticated;
grant select on public.contact_messages, public.newsletter_subscribers to authenticated;

revoke execute on function public.handle_new_user(), public.touch_product(), public.check_category_depth() from public, anon, authenticated;
revoke execute on function public.save_product(jsonb) from public, anon;
revoke execute on function public.subscribe_newsletter(text) from public;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.save_product(jsonb) to authenticated;
grant execute on function public.subscribe_newsletter(text) to anon, authenticated;
