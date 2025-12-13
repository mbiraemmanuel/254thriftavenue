--seed.sql for 254 Thrift Avenue (v2 Architecture)
--Seeds currencies, base warehouse, sample SKUs, app settings, sample companies

--Currencies
INSERT INTO public.currencies (code, name) VALUES
  ('USD','United States Dollar'),
  ('KES','Kenyan Shilling'),
  ('CNY','Chinese Yuan')
ON CONFLICT (code) DO NOTHING;

--Base warehouse
INSERT INTO public.warehouses (id, name, code, location) VALUES
  (gen_random_uuid(), 'Nairobi Main DC', 'NRB-01', 'Nairobi, Kenya')
ON CONFLICT (code) DO NOTHING;

--App settings (single row)
INSERT INTO public.app_settings (
  id, brand_name, primary_color, secondary_color, logo_url,
  default_reporting_currency, default_supply_currency, default_sales_currency,
  invoice_footer_text
) VALUES (
  gen_random_uuid(),
  '254 Thrift Avenue',
  '#1A1A1A',
  '#FFFFFF',
  NULL,
  'USD',
  'USD',
  'KES',
  'Thank you for your business!'
)
ON CONFLICT DO NOTHING;

--Sample SKUs
INSERT INTO public.skus (
  id, sku_code, name, category, subcategory,
  grade_default, default_bale_weight_kg, default_pieces_per_bale
) VALUES
  (gen_random_uuid(), 'CHD-LIGHT', 'Children Light Mix', 'kids_wear', 'Light Wear', 'extra_premium', 45, '450-500'),
  (gen_random_uuid(), 'LAD-JEANS', 'Ladies Jeans Pants', 'ladies_wear', 'Jeans', 'extra_premium', 45, '100-150'),
  (gen_random_uuid(), 'MEN-SHIRTS', 'Mens Cotton Shirts', 'mens_wear', 'Shirts', 'premium', 45, '250-300'),
  (gen_random_uuid(), 'HM-CURTAINS', 'Curtains & Drapes', 'home_living', 'Curtains', 'extra_premium', 45, '60-70'),
  (gen_random_uuid(), 'BAG-MIX', 'Mixed Bags', 'bags_accessories', 'Bags', 'extra_premium', 45, 'Varies'),
  (gen_random_uuid(), 'CREME-TOWEL', 'CREME Bath Towels', 'premium_creme', 'Towels', 'creme', 45, '48')
ON CONFLICT (sku_code) DO NOTHING;

--Sample price references (China list)
INSERT INTO public.sku_price_reference (
  id, sku_id, market, currency_code, list_price_per_bale, valid_from
) SELECT
  gen_random_uuid(), id, 'china_list', 'USD', 100.00, CURRENT_DATE
FROM public.skus
WHERE NOT EXISTS (
  SELECT 1 FROM public.sku_price_reference 
  WHERE sku_id = public.skus.id AND market = 'china_list' AND valid_to IS NULL
);

--Sample price references (Kenya market)
INSERT INTO public.sku_price_reference (
  id, sku_id, market, currency_code, list_price_per_bale, valid_from
) SELECT
  gen_random_uuid(), id, 'kenya_market', 'KES', 25000.00, CURRENT_DATE
FROM public.skus
WHERE NOT EXISTS (
  SELECT 1 FROM public.sku_price_reference 
  WHERE sku_id = public.skus.id AND market = 'kenya_market' AND valid_to IS NULL
);

--Sample companies (v2 architecture)
INSERT INTO public.companies (
  id, name, company_type, phone, email, country, default_currency, is_active
) VALUES
  (gen_random_uuid(), 'China Supplier Co', 'supplier', '+86-123-456-7890', 'contact@chinasupplier.com', 'China', 'USD', true),
  (gen_random_uuid(), 'Kenya Buyer Ltd', 'buyer', '+254-700-123-456', 'orders@kenyabuyer.co.ke', 'Kenya', 'KES', true),
  (gen_random_uuid(), 'Logistics Partner', 'logistics', '+254-700-789-012', 'info@logistics.co.ke', 'Kenya', 'KES', true)
ON CONFLICT DO NOTHING;

--Initial FX snapshot
INSERT INTO public.daily_fx_rates (
  id, rate_date, usd_to_kes, usd_to_cny, kes_to_cny
) VALUES (
  gen_random_uuid(), CURRENT_DATE, 160.00, 7.20, 0.045
)
ON CONFLICT (rate_date) DO NOTHING;

