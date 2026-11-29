-- ============================================================================
-- LOCALFIT — Idempotent Ho Chi Minh City Seed Script
-- ============================================================================

INSERT INTO public.categories (slug, name, description, marker_color, sort_order)
VALUES
  ('vintage', 'Vintage', 'Curated 1980s-2000s Americana, Japanese workwear, and archive denim.', '#B45309', 1),
  ('thrift', 'Thrift', 'High-turnover Saigon thrift lofts and alley racks with accessible pricing.', '#15803D', 2),
  ('secondhand', 'Secondhand', 'Consignment boutiques and lightly worn designer resale.', '#0F766E', 3),
  ('streetwear', 'Streetwear', 'Skate, technical outerwear, boxy heavy cotton, and sneaker culture.', '#111111', 4),
  ('local-brand', 'Local Brand', 'Independent Ho Chi Minh City designers and cut-and-sew flagships.', '#C83E2B', 5),
  ('avant-garde', 'Avant-Garde', 'Architectural tailoring, draped linen, and monochrome showrooms.', '#3730A3', 6)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.styles (slug, name, description)
VALUES
  ('workwear', 'Workwear', 'Canvas chore coats, raw selvedge, and utility silhouettes.'),
  ('americana', 'Americana', 'Heritage denim, vintage tees, and Western leather.'),
  ('minimalism', 'Minimalism', 'Architectural cuts, tonal fabrics, and understated proportions.'),
  ('techwear', 'Techwear', 'Water-resistant nylon, articulated cargos, and modular layers.'),
  ('y2k', 'Y2K', 'Early-2000s graphic baby tees, baggy denim, and retro sportswear.'),
  ('archive', 'Archive', 'Rare Japanese and European runway pieces from past decades.'),
  ('skate', 'Skate', 'Boxy graphic fleece, loose chinos, and Saigon street staples.'),
  ('tropical-linen', 'Tropical Linen', 'Breathable natural fibers built for Ho Chi Minh City humidity.')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.shops (
  slug, name, tagline, description, category_id, area_slug, district, city, address,
  location, price_tier, price_min_vnd, price_max_vnd, instagram_handle, is_verified, is_claimed, status
)
SELECT
  'khu-14-vintage-archive',
  'Khu 14 Vintage Archive',
  'Japanese selvedge denim & 1990s workwear tucked inside Chung Cu Ton That Dam.',
  'Located on the second floor of the historic 14 Ton That Dam apartment block in District 1.',
  c.id,
  'district-1',
  'District 1',
  'Ho Chi Minh City',
  '2nd Floor, 14 Ton That Dam, Ben Nghe, District 1',
  ST_SetSRID(ST_MakePoint(106.7034, 10.7708), 4326)::geography,
  'mid',
  280000,
  1450000,
  'khu14.archive',
  TRUE,
  TRUE,
  'published'
FROM public.categories c
WHERE c.slug = 'vintage'
ON CONFLICT (slug) DO NOTHING;
