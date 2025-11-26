--seed.sql for 254 Thrift Avenue
--Seeds currencies, base warehouse, sample SKUs, app settings

--Currencies
INSERT INTO currencies (code, name) VALUES
  ('USD','United States Dollar'),
  ('KES','Kenyan Shilling'),
  ('CNY','Chinese Yuan');

--Base warehouse
INSERT INTO warehouses (id, name, code, location) VALUES
  (gen_random_uuid(), 'Nairobi Main DC', 'NRB-01', 'Nairobi, Kenya');

--App settings (single row)
INSERT INTO app_settings (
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
);

--Sample SKUs
INSERT INTO skus (
  id, sku_code, name, category, subcategory,
  grade_default, default_bale_weight_kg, default_pieces_per_bale
) VALUES
  (gen_random_uuid(), 'CHD-LIGHT', 'Children Light Mix', 'kids_wear', 'Light Wear', 'extra_premium', 45, '450-500'),
  (gen_random_uuid(), 'LAD-JEANS', 'Ladies Jeans Pants', 'ladies_wear', 'Jeans', 'extra_premium', 45, '100-150'),
  (gen_random_uuid(), 'MEN-SHIRTS', 'Mens Cotton Shirts', 'mens_wear', 'Shirts', 'premium', 45, '250-300'),
  (gen_random_uuid(), 'HM-CURTAINS', 'Curtains & Drapes', 'home_living', 'Curtains', 'extra_premium', 45, '60-70'),
  (gen_random_uuid(), 'BAG-MIX', 'Mixed Bags', 'bags_accessories', 'Bags', 'extra_premium', 45, 'Varies'),
  (gen_random_uuid(), 'CREME-TOWEL', 'CREME Bath Towels', 'premium_creme', 'Towels', 'creme', 45, '48');

--Sample price references (China list)
INSERT INTO sku_price_reference (
  id, sku_id, market, currency_code, list_price_per_bale, valid_from
) SELECT
  gen_random_uuid(), id, 'china_list', 'USD', 100.00, CURRENT_DATE
FROM skus;

--Sample price references (Kenya market)
INSERT INTO sku_price_reference (
  id, sku_id, market, currency_code, list_price_per_bale, valid_from
) SELECT
  gen_random_uuid(), id, 'kenya_market', 'KES', 25000.00, CURRENT_DATE
FROM skus;

--Initial FX snapshot
INSERT INTO daily_fx_rates (
  id, rate_date, usd_to_kes, usd_to_cny, kes_to_cny
) VALUES (
  gen_random_uuid(), CURRENT_DATE, 160.00, 7.20, 0.045
);
