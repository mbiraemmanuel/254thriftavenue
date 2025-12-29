--seed.sql for 254 Thrift Avenue
--Seeds organizations, base warehouse, sample SKUs, app settings, sample companies, contacts, and initial FX rates
--This seed file matches the current schema (v2) with companies, contacts, organizations, and all required audit fields
--
--Usage: Run this after creating the schema. All created_by/updated_by fields are set to NULL for seed data.
--In production, these would typically reference a system user or the first admin user.
--
--NOTE: This seed file assumes multi-tenancy is enabled (migrations 006 and 007 have been run)
--NOTE: Currencies should be seeded separately or already exist in the database

-- ============================================
-- ORGANIZATIONS
-- ============================================
--Default organization (created by migration 006, but ensure it exists)
--Note: If migration 006 already created this, the ON CONFLICT will prevent duplicates
INSERT INTO public.organizations (id, name, code, is_active, created_by, created_at, updated_by, updated_at) VALUES
  (gen_random_uuid(), 'Default Organization', 'DEFAULT', true, NULL::uuid, now(), NULL::uuid, now())
ON CONFLICT (code) DO NOTHING;

--Get the default organization ID for use in other inserts
--Note: In a real seed script, you might want to use a fixed UUID for the default org
DO $$
DECLARE
  default_org_id uuid;
BEGIN
  SELECT id INTO default_org_id FROM public.organizations WHERE code = 'DEFAULT' LIMIT 1;
  
  -- Store in a temporary table or use in subsequent inserts
  -- For now, we'll reference it directly in each INSERT
END $$;

-- ============================================
-- WAREHOUSES
-- ============================================
--Base warehouse (Nairobi Main DC)
--Note: organization_id is required - uses default organization
INSERT INTO public.warehouses (
  id, 
  name, 
  code, 
  location, 
  is_active, 
  organization_id,
  created_by, 
  created_at, 
  updated_by, 
  updated_at
) 
SELECT 
  gen_random_uuid(), 
  'Nairobi Main DC', 
  'NRB-01', 
  'Nairobi, Kenya', 
  true,
  (SELECT id FROM public.organizations WHERE code = 'DEFAULT' LIMIT 1),
  NULL, 
  now(), 
  NULL, 
  now()
WHERE NOT EXISTS (SELECT 1 FROM public.warehouses WHERE code = 'NRB-01');

-- ============================================
-- APP SETTINGS
-- ============================================
--Single row per organization for application-wide settings
--Note: organization_id is required and must be unique per organization
INSERT INTO public.app_settings (
  id, 
  brand_name, 
  primary_color, 
  secondary_color, 
  logo_url,
  default_reporting_currency, 
  default_supply_currency, 
  default_sales_currency,
  invoice_footer_text,
  organization_id,
  created_by,
  created_at,
  updated_by,
  updated_at
) 
SELECT 
  gen_random_uuid(),
  '254 Thrift Avenue',
  '#1A1A1A',
  '#FFFFFF',
  NULL,
  'USD',
  'USD',
  'KES',
  'Thank you for your business!',
  (SELECT id FROM public.organizations WHERE code = 'DEFAULT' LIMIT 1),
  NULL::uuid,
  now(),
  NULL::uuid,
  now()
WHERE NOT EXISTS (
  SELECT 1 FROM public.app_settings 
  WHERE organization_id = (SELECT id FROM public.organizations WHERE code = 'DEFAULT' LIMIT 1)
);

-- ============================================
-- SKUs (Sample Product Catalog)
-- ============================================
INSERT INTO public.skus (
  id, 
  sku_code, 
  name, 
  category, 
  subcategory,
  grade_default, 
  default_bale_weight_kg, 
  default_pieces_per_bale,
  is_active,
  created_by,
  created_at,
  updated_by,
  updated_at,
  organization_id
) 
SELECT
  gen_random_uuid(), 'CHD-LIGHT', 'Children Light Mix', 'kids_wear', 'Light Wear', 'extra_premium', 45.00, '450-500', true, NULL::uuid, now(), NULL::uuid, now(), (SELECT id FROM public.organizations WHERE code = 'DEFAULT' LIMIT 1)
UNION ALL SELECT
  gen_random_uuid(), 'LAD-JEANS', 'Ladies Jeans Pants', 'ladies_wear', 'Jeans', 'extra_premium', 45.00, '100-150', true, NULL::uuid, now(), NULL::uuid, now(), (SELECT id FROM public.organizations WHERE code = 'DEFAULT' LIMIT 1)
UNION ALL SELECT
  gen_random_uuid(), 'MEN-SHIRTS', 'Mens Cotton Shirts', 'mens_wear', 'Shirts', 'premium', 45.00, '250-300', true, NULL::uuid, now(), NULL::uuid, now(), (SELECT id FROM public.organizations WHERE code = 'DEFAULT' LIMIT 1)
UNION ALL SELECT
  gen_random_uuid(), 'HM-CURTAINS', 'Curtains & Drapes', 'home_living', 'Curtains', 'extra_premium', 45.00, '60-70', true, NULL::uuid, now(), NULL::uuid, now(), (SELECT id FROM public.organizations WHERE code = 'DEFAULT' LIMIT 1)
UNION ALL SELECT
  gen_random_uuid(), 'BAG-MIX', 'Mixed Bags', 'bags_accessories', 'Bags', 'extra_premium', 45.00, 'Varies', true, NULL::uuid, now(), NULL::uuid, now(), (SELECT id FROM public.organizations WHERE code = 'DEFAULT' LIMIT 1)
UNION ALL SELECT
  gen_random_uuid(), 'CREME-TOWEL', 'CREME Bath Towels', 'premium_creme', 'Towels', 'creme', 45.00, '48', true, NULL::uuid, now(), NULL::uuid, now(), (SELECT id FROM public.organizations WHERE code = 'DEFAULT' LIMIT 1)
UNION ALL SELECT
  gen_random_uuid(), 'LAD-DRESS', 'Ladies Dresses Mix', 'ladies_wear', 'Dresses', 'super_premium', 45.00, '80-100', true, NULL::uuid, now(), NULL::uuid, now(), (SELECT id FROM public.organizations WHERE code = 'DEFAULT' LIMIT 1)
UNION ALL SELECT
  gen_random_uuid(), 'MEN-JACKET', 'Mens Jackets & Coats', 'mens_wear', 'Outerwear', 'extra_premium', 45.00, '60-80', true, NULL::uuid, now(), NULL::uuid, now(), (SELECT id FROM public.organizations WHERE code = 'DEFAULT' LIMIT 1)
UNION ALL SELECT
  gen_random_uuid(), 'HM-BEDDING', 'Bedding Sets & Linens', 'home_living', 'Bedding', 'premium', 45.00, '20-30', true, NULL::uuid, now(), NULL::uuid, now(), (SELECT id FROM public.organizations WHERE code = 'DEFAULT' LIMIT 1)
ON CONFLICT (sku_code) DO NOTHING;

-- ============================================
-- SKU PRICE REFERENCES
-- ============================================
--Sample price references (China list prices)
INSERT INTO public.sku_price_reference (
  id, 
  sku_id, 
  market, 
  currency_code, 
  list_price_per_bale, 
  valid_from,
  organization_id,
  created_by,
  created_at,
  updated_by,
  updated_at
) 
SELECT
  gen_random_uuid(), 
  id, 
  'china_list', 
  'USD', 
  100.00, 
  CURRENT_DATE,
  (SELECT id FROM public.organizations WHERE code = 'DEFAULT' LIMIT 1),
  NULL::uuid,
  now(),
  NULL::uuid,
  now()
FROM public.skus
WHERE sku_code IN ('CHD-LIGHT', 'LAD-JEANS', 'MEN-SHIRTS', 'HM-CURTAINS', 'BAG-MIX', 'CREME-TOWEL', 'LAD-DRESS', 'MEN-JACKET', 'HM-BEDDING')
ON CONFLICT DO NOTHING;

--Sample price references (Kenya market prices)
INSERT INTO public.sku_price_reference (
  id, 
  sku_id, 
  market, 
  currency_code, 
  list_price_per_bale, 
  valid_from,
  organization_id,
  created_by,
  created_at,
  updated_by,
  updated_at
) 
SELECT
  gen_random_uuid(), 
  id, 
  'kenya_market', 
  'KES', 
  25000.00, 
  CURRENT_DATE,
  (SELECT id FROM public.organizations WHERE code = 'DEFAULT' LIMIT 1),
  NULL::uuid,
  now(),
  NULL::uuid,
  now()
FROM public.skus
WHERE sku_code IN ('CHD-LIGHT', 'LAD-JEANS', 'MEN-SHIRTS', 'HM-CURTAINS', 'BAG-MIX', 'CREME-TOWEL', 'LAD-DRESS', 'MEN-JACKET', 'HM-BEDDING')
ON CONFLICT DO NOTHING;

-- ============================================
-- COMPANIES (Sample Companies)
-- ============================================
--Sample supplier company
INSERT INTO public.companies (
  id,
  name,
  is_supplier,
  is_buyer,
  is_vendor,
  is_logistics,
  is_internal,
  phone,
  email,
  whatsapp,
  address,
  city,
  country,
  default_currency,
  is_active,
  is_test,
  organization_id,
  created_by,
  created_at,
  updated_by,
  updated_at
) 
SELECT
  gen_random_uuid(),
  'Guangzhou Textile Export Co.',
  true,  -- is_supplier
  false, -- is_buyer
  true,  -- is_vendor
  false, -- is_logistics
  false, -- is_internal
  '+86-20-1234-5678',
  'contact@guangzhou-textile.com',
  '+86-138-0013-8000',
  '123 Textile Street',
  'Guangzhou',
  'China',
  'USD',
  true,
  false,
  (SELECT id FROM public.organizations WHERE code = 'DEFAULT' LIMIT 1),
  NULL::uuid,
  now(),
  NULL::uuid,
  now()
WHERE NOT EXISTS (SELECT 1 FROM public.companies WHERE name = 'Guangzhou Textile Export Co.');

--Sample buyer company
INSERT INTO public.companies (
  id,
  name,
  is_supplier,
  is_buyer,
  is_vendor,
  is_logistics,
  is_internal,
  phone,
  email,
  address,
  city,
  country,
  default_currency,
  is_active,
  is_test,
  organization_id,
  created_by,
  created_at,
  updated_by,
  updated_at
) 
SELECT
  gen_random_uuid(),
  'Nairobi Retail Distributors',
  false, -- is_supplier
  true,  -- is_buyer
  false, -- is_vendor
  false, -- is_logistics
  false, -- is_internal
  '+254-20-123-4567',
  'orders@nairobi-retail.co.ke',
  '456 Market Street',
  'Nairobi',
  'Kenya',
  'KES',
  true,
  false,
  (SELECT id FROM public.organizations WHERE code = 'DEFAULT' LIMIT 1),
  NULL::uuid,
  now(),
  NULL::uuid,
  now()
WHERE NOT EXISTS (SELECT 1 FROM public.companies WHERE name = 'Nairobi Retail Distributors');

--Sample company that is both supplier and buyer
INSERT INTO public.companies (
  id,
  name,
  is_supplier,
  is_buyer,
  is_vendor,
  is_logistics,
  is_internal,
  phone,
  email,
  address,
  city,
  country,
  default_currency,
  is_active,
  is_test,
  organization_id,
  created_by,
  created_at,
  updated_by,
  updated_at
) 
SELECT
  gen_random_uuid(),
  'East Africa Trading Partners',
  true,  -- is_supplier
  true,  -- is_buyer
  false, -- is_vendor
  false, -- is_logistics
  false, -- is_internal
  '+254-20-234-5678',
  'info@eastafrica-trading.com',
  '789 Business Park',
  'Nairobi',
  'Kenya',
  'KES',
  true,
  false,
  (SELECT id FROM public.organizations WHERE code = 'DEFAULT' LIMIT 1),
  NULL::uuid,
  now(),
  NULL::uuid,
  now()
WHERE NOT EXISTS (SELECT 1 FROM public.companies WHERE name = 'East Africa Trading Partners');

--Sample logistics company
INSERT INTO public.companies (
  id,
  name,
  is_supplier,
  is_buyer,
  is_vendor,
  is_logistics,
  is_internal,
  phone,
  email,
  whatsapp,
  address,
  city,
  country,
  default_currency,
  is_active,
  is_test,
  organization_id,
  created_by,
  created_at,
  updated_by,
  updated_at
) 
SELECT
  gen_random_uuid(),
  'Mombasa Port Logistics Ltd',
  false, -- is_supplier
  false, -- is_buyer
  false, -- is_vendor
  true,  -- is_logistics
  false, -- is_internal
  '+254-41-123-4567',
  'operations@mombasa-logistics.co.ke',
  '+254-700-123-456',
  'Port Road, Mombasa Port',
  'Mombasa',
  'Kenya',
  'KES',
  true,
  false,
  (SELECT id FROM public.organizations WHERE code = 'DEFAULT' LIMIT 1),
  NULL::uuid,
  now(),
  NULL::uuid,
  now()
WHERE NOT EXISTS (SELECT 1 FROM public.companies WHERE name = 'Mombasa Port Logistics Ltd');

--Sample vendor company
INSERT INTO public.companies (
  id,
  name,
  is_supplier,
  is_buyer,
  is_vendor,
  is_logistics,
  is_internal,
  phone,
  email,
  address,
  city,
  country,
  default_currency,
  is_active,
  is_test,
  organization_id,
  created_by,
  created_at,
  updated_by,
  updated_at
) 
SELECT
  gen_random_uuid(),
  'Shanghai Fashion Wholesale',
  true,  -- is_supplier
  false, -- is_buyer
  true,  -- is_vendor
  false, -- is_logistics
  false, -- is_internal
  '+86-21-8765-4321',
  'sales@shanghai-fashion.com',
  '888 Fashion District',
  'Shanghai',
  'China',
  'CNY',
  true,
  false,
  (SELECT id FROM public.organizations WHERE code = 'DEFAULT' LIMIT 1),
  NULL::uuid,
  now(),
  NULL::uuid,
  now()
WHERE NOT EXISTS (SELECT 1 FROM public.companies WHERE name = 'Shanghai Fashion Wholesale');

--Sample internal company
INSERT INTO public.companies (
  id,
  name,
  is_supplier,
  is_buyer,
  is_vendor,
  is_logistics,
  is_internal,
  phone,
  email,
  address,
  city,
  country,
  default_currency,
  is_active,
  is_test,
  organization_id,
  created_by,
  created_at,
  updated_by,
  updated_at
) 
SELECT
  gen_random_uuid(),
  '254 Thrift Avenue - Internal',
  false, -- is_supplier
  false, -- is_buyer
  false, -- is_vendor
  false, -- is_logistics
  true,  -- is_internal
  '+254-20-111-2222',
  'internal@254thriftavenue.com',
  '123 Warehouse Street',
  'Nairobi',
  'Kenya',
  'KES',
  true,
  false,
  (SELECT id FROM public.organizations WHERE code = 'DEFAULT' LIMIT 1),
  NULL::uuid,
  now(),
  NULL::uuid,
  now()
WHERE NOT EXISTS (SELECT 1 FROM public.companies WHERE name = '254 Thrift Avenue - Internal');

-- ============================================
-- CONTACTS (Sample Contacts for Companies)
-- ============================================
--Contact for Guangzhou Textile Export Co. (supplier)
INSERT INTO public.contacts (
  id,
  company_id,
  full_name,
  role_title,
  phone,
  email,
  is_primary,
  is_active,
  is_test,
  organization_id,
  created_by,
  created_at,
  updated_by,
  updated_at
)
SELECT
  gen_random_uuid(),
  c.id,
  'Li Wei',
  'Sales Manager',
  '+86-138-0013-8000',
  'liwei@guangzhou-textile.com',
  true,
  true,
  false,
  (SELECT id FROM public.organizations WHERE code = 'DEFAULT' LIMIT 1),
  NULL::uuid,
  now(),
  NULL::uuid,
  now()
FROM public.companies c
WHERE c.name = 'Guangzhou Textile Export Co.'
LIMIT 1
ON CONFLICT DO NOTHING;

--Contact for Nairobi Retail Distributors (buyer)
INSERT INTO public.contacts (
  id,
  company_id,
  full_name,
  role_title,
  phone,
  email,
  is_primary,
  is_active,
  is_test,
  organization_id,
  created_by,
  created_at,
  updated_by,
  updated_at
)
SELECT
  gen_random_uuid(),
  c.id,
  'James Mwangi',
  'Procurement Manager',
  '+254-712-345-678',
  'james@nairobi-retail.co.ke',
  true,
  true,
  false,
  (SELECT id FROM public.organizations WHERE code = 'DEFAULT' LIMIT 1),
  NULL::uuid,
  now(),
  NULL::uuid,
  now()
FROM public.companies c
WHERE c.name = 'Nairobi Retail Distributors'
LIMIT 1
ON CONFLICT DO NOTHING;

--Contact for East Africa Trading Partners
INSERT INTO public.contacts (
  id,
  company_id,
  full_name,
  role_title,
  phone,
  email,
  is_primary,
  is_active,
  is_test,
  organization_id,
  created_by,
  created_at,
  updated_by,
  updated_at
)
SELECT
  gen_random_uuid(),
  c.id,
  'Sarah Ochieng',
  'Business Development Manager',
  '+254-723-456-789',
  'sarah@eastafrica-trading.com',
  true,
  true,
  false,
  (SELECT id FROM public.organizations WHERE code = 'DEFAULT' LIMIT 1),
  NULL::uuid,
  now(),
  NULL::uuid,
  now()
FROM public.companies c
WHERE c.name = 'East Africa Trading Partners'
LIMIT 1
ON CONFLICT DO NOTHING;

--Contact for Mombasa Port Logistics Ltd (logistics)
INSERT INTO public.contacts (
  id,
  company_id,
  full_name,
  role_title,
  phone,
  email,
  is_primary,
  is_active,
  is_test,
  organization_id,
  created_by,
  created_at,
  updated_by,
  updated_at
)
SELECT
  gen_random_uuid(),
  c.id,
  'Ahmed Hassan',
  'Operations Manager',
  '+254-722-111-222',
  'ahmed@mombasa-logistics.co.ke',
  true,
  true,
  false,
  (SELECT id FROM public.organizations WHERE code = 'DEFAULT' LIMIT 1),
  NULL::uuid,
  now(),
  NULL::uuid,
  now()
FROM public.companies c
WHERE c.name = 'Mombasa Port Logistics Ltd'
LIMIT 1
ON CONFLICT DO NOTHING;

--Contact for Shanghai Fashion Wholesale (vendor)
INSERT INTO public.contacts (
  id,
  company_id,
  full_name,
  role_title,
  phone,
  email,
  is_primary,
  is_active,
  is_test,
  organization_id,
  created_by,
  created_at,
  updated_by,
  updated_at
)
SELECT
  gen_random_uuid(),
  c.id,
  'Wang Mei',
  'Export Manager',
  '+86-139-1234-5678',
  'wangmei@shanghai-fashion.com',
  true,
  true,
  false,
  (SELECT id FROM public.organizations WHERE code = 'DEFAULT' LIMIT 1),
  NULL::uuid,
  now(),
  NULL::uuid,
  now()
FROM public.companies c
WHERE c.name = 'Shanghai Fashion Wholesale'
LIMIT 1
ON CONFLICT DO NOTHING;

--Contact for 254 Thrift Avenue - Internal (internal)
INSERT INTO public.contacts (
  id,
  company_id,
  full_name,
  role_title,
  phone,
  email,
  is_primary,
  is_active,
  is_test,
  organization_id,
  created_by,
  created_at,
  updated_by,
  updated_at
)
SELECT
  gen_random_uuid(),
  c.id,
  'John Kamau',
  'Warehouse Manager',
  '+254-733-222-333',
  'john.kamau@254thriftavenue.com',
  true,
  true,
  false,
  (SELECT id FROM public.organizations WHERE code = 'DEFAULT' LIMIT 1),
  NULL::uuid,
  now(),
  NULL::uuid,
  now()
FROM public.companies c
WHERE c.name = '254 Thrift Avenue - Internal'
LIMIT 1
ON CONFLICT DO NOTHING;

-- ============================================
-- DAILY FX RATES
-- ============================================
--Initial FX snapshot for today (normalized structure)
--Note: These are sample rates. In production, fetch from ExchangeRate API or update manually.
--Structure: Each currency has its own row with value representing 1 USD = value of currency_code
INSERT INTO public.daily_fx_rates (
  id,
  rate_date,
  currency_code,
  value,
  created_by,
  created_at,
  updated_by,
  updated_at
) 
SELECT
  gen_random_uuid(),
  CURRENT_DATE,
  'KES',
  128.50,
  NULL::uuid,
  now(),
  NULL::uuid,
  now()
WHERE NOT EXISTS (
  SELECT 1 FROM public.daily_fx_rates 
  WHERE rate_date = CURRENT_DATE AND currency_code = 'KES'
)
UNION ALL
SELECT
  gen_random_uuid(),
  CURRENT_DATE,
  'CNY',
  7.02,
  NULL::uuid,
  now(),
  NULL::uuid,
  now()
WHERE NOT EXISTS (
  SELECT 1 FROM public.daily_fx_rates 
  WHERE rate_date = CURRENT_DATE AND currency_code = 'CNY'
)
UNION ALL
SELECT
  gen_random_uuid(),
  CURRENT_DATE,
  'USD',
  1.00,
  NULL::uuid,
  now(),
  NULL::uuid,
  now()
WHERE NOT EXISTS (
  SELECT 1 FROM public.daily_fx_rates 
  WHERE rate_date = CURRENT_DATE AND currency_code = 'USD'
);

-- ============================================
-- NOTES
-- ============================================
--1. All seed data uses is_test = false (live data)
--2. created_by and updated_by are set to NULL for seed data
--3. Use ON CONFLICT or WHERE NOT EXISTS to allow re-running this script safely
--4. Companies include sample suppliers, buyers, and a company that is both
--5. Contacts are linked to companies and marked as primary
--6. FX rates use the normalized structure (one row per currency per date)
--   - Each rate represents: 1 USD = value of currency_code
--   - USD rate is always 1.00 (base currency)
--   - Update or fetch from API as needed
--7. Warehouse code 'NRB-01' should be used as default_warehouse_id in profiles if needed
--8. Currencies must exist in the database before running this seed (not included in this file)
