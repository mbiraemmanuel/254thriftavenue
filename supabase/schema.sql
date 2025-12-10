-- Canvas ID: 69278931ce4481918e1334e6d3f1eb92

-- schema.sql (v2) for 254 Thrift Avenue
-- Fully aligned with v2 architecture:
-- - Companies + Contacts
-- - Deals + Deal Lines
-- - Shipments + Shipment Lines
-- - Bales + Inventory Movements
-- - Bills
-- - Currencies + Daily FX
-- - Test Mode support
-- - REQUIRED audit fields on every table:
--   created_by, created_at, updated_by, updated_at

-- Enable pgcrypto for uuid generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =============
-- currencies
-- =============
CREATE TABLE public.currencies (
  code text PRIMARY KEY,
  name text NOT NULL,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ==================
-- daily_fx_rates
-- ==================
CREATE TABLE public.daily_fx_rates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rate_date date UNIQUE NOT NULL,
  usd_to_kes numeric(14,6),
  usd_to_cny numeric(14,6),
  kes_to_cny numeric(14,6),
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- =============
-- warehouses
-- =============
CREATE TABLE public.warehouses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text NOT NULL UNIQUE,
  location text,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ====================
-- user_role enum type
-- ====================
CREATE TYPE public.user_role AS ENUM ('admin', 'manager', 'warehouse_staff', 'accountant', 'viewer');

-- =============================
-- profiles (extends auth.users)
-- =============================
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text,
  role public.user_role NOT NULL DEFAULT 'viewer',
  default_warehouse_id uuid REFERENCES public.warehouses(id),
  preferred_supply_currency text CHECK (preferred_supply_currency IN ('USD','KES','CNY')) DEFAULT 'USD',
  preferred_sales_currency text CHECK (preferred_sales_currency IN ('USD','KES','CNY')) DEFAULT 'KES',
  preferred_reporting_currency text CHECK (preferred_reporting_currency IN ('USD','KES','CNY')) DEFAULT 'USD',
  test_mode_enabled boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- =============
-- app_settings
-- =============
CREATE TABLE public.app_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_name text NOT NULL DEFAULT '254 Thrift Avenue',
  primary_color text NOT NULL DEFAULT '#000000',
  secondary_color text NOT NULL DEFAULT '#FFFFFF',
  logo_url text,
  default_reporting_currency text NOT NULL CHECK (default_reporting_currency IN ('USD','KES','CNY')) DEFAULT 'USD',
  default_supply_currency text NOT NULL CHECK (default_supply_currency IN ('USD','KES','CNY')) DEFAULT 'USD',
  default_sales_currency text NOT NULL CHECK (default_sales_currency IN ('USD','KES','CNY')) DEFAULT 'KES',
  invoice_footer_text text,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- =============
-- companies
-- =============
CREATE TABLE public.companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  company_type text NOT NULL CHECK (company_type IN ('supplier','buyer','both','logistics','internal','other')),
  phone text,
  email text,
  whatsapp text,
  website text,
  address text,
  city text,
  country text,
  default_currency text CHECK (default_currency IN ('USD','KES','CNY')),
  is_active boolean NOT NULL DEFAULT true,
  is_test boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ==========
-- contacts
-- ==========
CREATE TABLE public.contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  role_title text,
  phone text,
  whatsapp text,
  email text,
  is_primary boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  is_test boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- =====
-- skus
-- =====
CREATE TABLE public.skus (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sku_code text NOT NULL UNIQUE,
  name text NOT NULL,
  category text NOT NULL CHECK (category IN ('kids_wear','ladies_wear','mens_wear','home_living','bags_accessories','premium_creme')),
  subcategory text,
  grade_default text CHECK (grade_default IN ('standard','premium','extra_premium','super_premium','grade_one','grade_b','creme','mixed','new')),
  default_bale_weight_kg numeric(14,2),
  default_pieces_per_bale text,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- =====================
-- sku_price_reference
-- =====================
CREATE TABLE public.sku_price_reference (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sku_id uuid NOT NULL REFERENCES public.skus(id) ON DELETE CASCADE,
  market text NOT NULL CHECK (market IN ('china_list','kenya_market')),
  currency_code text NOT NULL CHECK (currency_code IN ('USD','KES','CNY')),
  list_price_per_bale numeric(14,2) NOT NULL,
  valid_from date NOT NULL,
  valid_to date,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- =======
-- deals
-- =======
CREATE TABLE public.deals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  deal_number text NOT NULL UNIQUE,
  title text NOT NULL,
  company_id uuid NOT NULL REFERENCES public.companies(id),
  deal_type text NOT NULL CHECK (deal_type IN ('purchase','sale')),
  stage text NOT NULL CHECK (stage IN ('lead','qualified','proposal','negotiation','won','lost')) DEFAULT 'lead',
  owner_user_id uuid REFERENCES auth.users(id),
  expected_close_date date,
  close_date date,
  currency_code text CHECK (currency_code IN ('USD','KES','CNY')),
  amount numeric(14,2),
  fx_rate_id uuid REFERENCES public.daily_fx_rates(id),
  amount_reporting_currency numeric(14,2),
  source text,
  notes text,
  is_test boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- =============
-- deal_lines
-- =============
CREATE TABLE public.deal_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  deal_id uuid NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE,
  sku_id uuid NOT NULL REFERENCES public.skus(id),
  warehouse_id uuid REFERENCES public.warehouses(id),
  quantity int NOT NULL CHECK (quantity > 0),
  unit_price_amount numeric(14,2),
  unit_price_currency text CHECK (unit_price_currency IN ('USD','KES','CNY')),
  line_total_amount numeric(14,2),
  fx_rate_id uuid REFERENCES public.daily_fx_rates(id),
  line_total_reporting_currency numeric(14,2),
  status text NOT NULL CHECK (status IN ('open','partial','fulfilled','cancelled')) DEFAULT 'open',
  is_test boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- =====
-- bales
-- =====
CREATE TABLE public.bales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bale_code text NOT NULL UNIQUE,
  sku_id uuid NOT NULL REFERENCES public.skus(id),
  grade text CHECK (grade IN ('standard','premium','extra_premium','super_premium','grade_one','grade_b','creme','mixed','new')),
  warehouse_id uuid REFERENCES public.warehouses(id),
  status text NOT NULL CHECK (status IN ('in_transit','in_stock','reserved','sold','damaged','lost')) DEFAULT 'in_transit',
  bale_weight_kg numeric(14,2),
  purchase_price_amount numeric(14,2),
  purchase_price_currency text CHECK (purchase_price_currency IN ('USD','KES','CNY')),
  landed_cost_reporting_currency numeric(14,2),
  fx_rate_id uuid REFERENCES public.daily_fx_rates(id),
  is_test boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- =============
-- shipments
-- =============
CREATE TABLE public.shipments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_number text NOT NULL UNIQUE,
  deal_id uuid REFERENCES public.deals(id),
  company_id uuid NOT NULL REFERENCES public.companies(id),
  warehouse_id uuid REFERENCES public.warehouses(id),
  direction text NOT NULL CHECK (direction IN ('inbound','outbound')),
  status text NOT NULL CHECK (status IN ('planned','in_transit','delivered','cancelled')) DEFAULT 'planned',
  planned_ship_date date,
  actual_ship_date date,
  arrival_date date,
  reference_code text,
  notes text,
  is_test boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ===================
-- shipment_lines
-- ===================
CREATE TABLE public.shipment_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id uuid NOT NULL REFERENCES public.shipments(id) ON DELETE CASCADE,
  deal_line_id uuid REFERENCES public.deal_lines(id),
  sku_id uuid NOT NULL REFERENCES public.skus(id),
  bale_id uuid REFERENCES public.bales(id),
  quantity int NOT NULL CHECK (quantity > 0),
  is_test boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- =====================
-- inventory_movements
-- =====================
CREATE TABLE public.inventory_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bale_id uuid NOT NULL REFERENCES public.bales(id),
  warehouse_id uuid REFERENCES public.warehouses(id),
  movement_type text NOT NULL CHECK (movement_type IN ('in','out','adjustment')),
  related_shipment_id uuid REFERENCES public.shipments(id),
  related_deal_id uuid REFERENCES public.deals(id),
  movement_reason text,
  quantity int NOT NULL DEFAULT 1,
  movement_date timestamptz NOT NULL DEFAULT now(),
  is_test boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- =====
-- bills
-- =====
CREATE TABLE public.bills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bill_number text NOT NULL UNIQUE,
  company_id uuid REFERENCES public.companies(id),
  shipment_id uuid REFERENCES public.shipments(id),
  issue_date date NOT NULL,
  due_date date,
  amount numeric(14,2) NOT NULL,
  currency_code text CHECK (currency_code IN ('USD','KES','CNY')),
  fx_rate_id uuid REFERENCES public.daily_fx_rates(id),
  amount_reporting_currency numeric(14,2),
  status text NOT NULL CHECK (status IN ('draft','open','partial','paid','cancelled')) DEFAULT 'draft',
  notes text,
  is_test boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ===============
-- activity_logs
-- ===============
CREATE TABLE public.activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id),
  entity_type text NOT NULL,
  entity_id uuid,
  action text NOT NULL,
  old_values jsonb,
  new_values jsonb,
  is_test boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

