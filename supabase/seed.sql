-- Starter categories and brands. Run after the migration. Safe to run twice.
insert into public.categories (slug, name, icon, image_url, sort_order) values
  ('phones', 'Phones', 'smartphone', '/images/categories/phones.webp', 1),
  ('laptops', 'Laptops', 'laptop_mac', '/images/categories/laptops.webp', 2),
  ('consoles', 'Consoles', 'sports_esports', '/images/categories/consoles.webp', 3),
  ('tvs', 'TVs', 'tv', null, 4),
  ('headphones', 'Headphones & Audio', 'headphones', '/images/categories/headphones.webp', 5),
  ('smartwatches', 'Smartwatches', 'watch', '/images/categories/smartwatches.webp', 6),
  ('cameras', 'Cameras', 'photo_camera', null, 7),
  ('home-appliances', 'Home Appliances', 'air_purifier', '/images/categories/home-appliances.webp', 8),
  ('gaming', 'Gaming', 'stadia_controller', '/images/categories/gaming.webp', 9),
  ('sneakers', 'Sneakers', 'steps', '/images/categories/sneakers.webp', 10),
  ('home-tech', 'Home Tech', 'speaker', null, 11)
on conflict do nothing;

insert into public.categories (parent_id, slug, name, sort_order)
select c.id, v.slug, v.name, v.n from (values
  ('phones', 'smartphones', 'Smartphones', 1),
  ('phones', 'foldables', 'Foldables', 2),
  ('phones', 'budget-phones', 'Budget Phones', 3),
  ('phones', 'phone-accessories', 'Phone Accessories', 4),
  ('laptops', 'macbooks', 'MacBooks', 1),
  ('laptops', 'ultrabooks', 'Ultrabooks', 2),
  ('laptops', 'gaming-laptops', 'Gaming Laptops', 3),
  ('laptops', '2-in-1', '2-in-1', 4),
  ('consoles', 'playstation-consoles', 'PlayStation Consoles', 1),
  ('consoles', 'xbox-consoles', 'Xbox Consoles', 2),
  ('consoles', 'nintendo-consoles', 'Nintendo Consoles', 3),
  ('tvs', 'oled-tvs', 'OLED TVs', 1),
  ('tvs', 'qled-tvs', 'QLED TVs', 2),
  ('tvs', '4k-tvs', '4K TVs', 3),
  ('headphones', 'over-ear', 'Over-ear', 1),
  ('headphones', 'earbuds', 'Earbuds', 2),
  ('headphones', 'studio', 'Studio', 3),
  ('smartwatches', 'smart-watches', 'Smart Watches', 1),
  ('smartwatches', 'fitness-trackers', 'Fitness Trackers', 2),
  ('smartwatches', 'gps-watches', 'GPS Watches', 3),
  ('cameras', 'action-cameras', 'Action Cameras', 1),
  ('cameras', 'mirrorless-cameras', 'Mirrorless Cameras', 2),
  ('home-appliances', 'air-purifiers', 'Air Purifiers', 1),
  ('home-appliances', 'robot-vacuums', 'Robot Vacuums', 2),
  ('gaming', 'gaming-headsets', 'Gaming Headsets', 1),
  ('gaming', 'pc-gaming', 'PC Gaming', 2),
  ('sneakers', 'running', 'Running', 1),
  ('sneakers', 'lifestyle', 'Lifestyle', 2),
  ('sneakers', 'training', 'Training', 3),
  ('home-tech', 'smart-speakers', 'Smart Speakers', 1)
) v(parent, slug, name, n) join public.categories c on c.slug = v.parent
on conflict do nothing;

insert into public.brands (slug, name) values
  ('asus', 'ASUS'),
  ('adidas', 'Adidas'),
  ('apple', 'Apple'),
  ('bose', 'Bose'),
  ('dell', 'Dell'),
  ('dyson', 'Dyson'),
  ('garmin', 'Garmin'),
  ('gopro', 'GoPro'),
  ('google', 'Google'),
  ('hp', 'HP'),
  ('hyperx', 'HyperX'),
  ('lg', 'LG'),
  ('lenovo', 'Lenovo'),
  ('nike', 'Nike'),
  ('nintendo', 'Nintendo'),
  ('philips', 'Philips'),
  ('playstation', 'PlayStation'),
  ('samsung', 'Samsung'),
  ('sony', 'Sony'),
  ('xbox', 'Xbox')
on conflict do nothing;
