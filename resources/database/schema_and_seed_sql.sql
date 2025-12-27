--schema.sql for 254 Thrift Avenue
--All tables follow global conventions: uuid PKs, timestamptz, numeric(14,2)
--
--⚠️ WARNING: This file is OUTDATED and kept for reference only.
--The actual schema has been updated with the following changes:
--1. Customers consolidated into companies table
--2. Suppliers are companies with company_type = 'supplier'
--3. Profiles table uses first_name, middle_initial, last_name (migrated from full_name)
--4. User role is an enum type (not text)
--5. Additional tables: deals, deal_lines, shipments, shipment_lines, bills, contacts
--
--For the current schema, see: database/schema.sql

--Enable pgcrypto for uuid generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

--Users table is Supabase auth.users
--Profiles extend user metadata
CREATE TABLE profiles (
    id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name text,
    role text CHECK (role IN ('admin','manager','warehouse_staff','accountant','viewer')) NOT NULL DEFAULT 'viewer',
    default_warehouse_id uuid,
    preferred_supply_currency text CHECK (preferred_supply_currency IN ('USD','KES','CNY')) DEFAULT 'USD',
    preferred_sales_currency text CHECK (preferred_sales_currency IN ('USD','KES','CNY')) DEFAULT 'KES',
    preferred_reporting_currency text CHECK (preferred_reporting_currency IN ('USD','KES','CNY')) DEFAULT 'USD',
    test_mode_enabled boolean DEFAULT false,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
);

CREATE TABLE warehouses (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL,
    code text UNIQUE NOT NULL,
    location text,
    is_active boolean DEFAULT true,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
);

CREATE TABLE currencies (
    code text PRIMARY KEY,
    name text NOT NULL
);

CREATE TABLE daily_fx_rates (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    rate_date date UNIQUE NOT NULL,
    usd_to_kes numeric(14,6),
    usd_to_cny numeric(14,6),
    kes_to_cny numeric(14,6),
    created_at timestamptz DEFAULT now()
);

CREATE TABLE suppliers (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL,
    contact_name text,
    phone text,
    email text,
    country text,
    notes text,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
);

CREATE TABLE skus (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    sku_code text UNIQUE NOT NULL,
    name text NOT NULL,
    category text NOT NULL CHECK (category IN ('kids_wear','ladies_wear','mens_wear','home_living','bags_accessories','premium_creme')),
    subcategory text,
    grade_default text CHECK (grade_default IN ('standard','premium','extra_premium','super_premium','grade_one','grade_b','creme','mixed','new')),
    default_bale_weight_kg numeric(14,2),
    default_pieces_per_bale text,
    is_active boolean DEFAULT true,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
);

CREATE TABLE sku_price_reference (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    sku_id uuid REFERENCES skus(id) ON DELETE CASCADE,
    market text CHECK (market IN ('china_list','kenya_market')),
    currency_code text CHECK (currency_code IN ('USD','KES','CNY')),
    list_price_per_bale numeric(14,2),
    valid_from date NOT NULL,
    valid_to date
);

CREATE TABLE containers (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    container_code text UNIQUE NOT NULL,
    supplier_id uuid REFERENCES suppliers(id),
    warehouse_id uuid REFERENCES warehouses(id),
    eta date,
    arrival_date date,
    status text CHECK (status IN ('planned','in_transit','receiving','received','closed')) DEFAULT 'planned',
    freight_cost_amount numeric(14,2),
    freight_cost_currency text,
    duty_cost_amount numeric(14,2),
    duty_cost_currency text,
    clearing_cost_amount numeric(14,2),
    clearing_cost_currency text,
    local_transport_cost_amount numeric(14,2),
    local_transport_cost_currency text,
    fx_rate_id uuid REFERENCES daily_fx_rates(id),
    total_landed_cost_reporting numeric(14,2),
    is_test boolean DEFAULT false,
    created_by uuid REFERENCES auth.users(id),
    created_at timestamptz DEFAULT now()
);

CREATE TABLE container_sku_lots (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    container_id uuid REFERENCES containers(id) ON DELETE CASCADE,
    sku_id uuid REFERENCES skus(id),
    grade text,
    planned_bale_count int,
    planned_unit_price_amount numeric(14,2),
    planned_unit_price_currency text,
    actual_bale_count int DEFAULT 0,
    notes text
);

CREATE TABLE bales (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    bale_code text UNIQUE NOT NULL,
    sku_id uuid REFERENCES skus(id),
    grade text,
    container_id uuid REFERENCES containers(id),
    lot_id uuid REFERENCES container_sku_lots(id),
    warehouse_id uuid REFERENCES warehouses(id),
    status text CHECK (status IN ('in_transit','in_stock','reserved','sold','damaged','lost')) DEFAULT 'in_transit',
    bale_weight_kg numeric(14,2),
    purchase_price_amount numeric(14,2),
    purchase_price_currency text,
    landed_cost_reporting_currency numeric(14,2),
    fx_rate_id uuid REFERENCES daily_fx_rates(id),
    is_test boolean DEFAULT false,
    created_by uuid REFERENCES auth.users(id),
    created_at timestamptz DEFAULT now()
);

CREATE TABLE customers (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text,
    company_name text,
    phone text,
    email text,
    address text,
    is_active boolean DEFAULT true,
    is_test boolean DEFAULT false,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
);

CREATE TABLE sales_orders (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number text UNIQUE NOT NULL,
    customer_id uuid REFERENCES customers(id),
    warehouse_id uuid REFERENCES warehouses(id),
    order_date timestamptz DEFAULT now(),
    status text CHECK (status IN ('draft','finalized','cancelled')) DEFAULT 'draft',
    subtotal_amount numeric(14,2),
    service_fee_amount numeric(14,2),
    vat_amount numeric(14,2),
    total_amount numeric(14,2),
    currency_code text,
    fx_rate_id uuid REFERENCES daily_fx_rates(id),
    total_reporting_currency numeric(14,2),
    payment_method text CHECK (payment_method IN ('cash','mpesa','bank_transfer','credit')),
    payment_status text CHECK (payment_status IN ('unpaid','partial','paid')) DEFAULT 'unpaid',
    payment_details jsonb,
    is_test boolean DEFAULT false,
    created_by uuid REFERENCES auth.users(id),
    created_at timestamptz DEFAULT now()
);

CREATE TABLE sales_order_lines (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    sales_order_id uuid REFERENCES sales_orders(id) ON DELETE CASCADE,
    bale_id uuid REFERENCES bales(id),
    sku_id uuid REFERENCES skus(id),
    grade text,
    unit_price_amount numeric(14,2),
    unit_price_currency text,
    line_total_amount numeric(14,2),
    reporting_currency_total numeric(14,2),
    fx_rate_id uuid REFERENCES daily_fx_rates(id),
    is_test boolean DEFAULT false
);

CREATE TABLE inventory_movements (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    bale_id uuid REFERENCES bales(id),
    warehouse_id uuid REFERENCES warehouses(id),
    movement_type text CHECK (movement_type IN ('in','out','adjustment')),
    related_container_id uuid,
    related_sales_order_id uuid,
    movement_reason text,
    quantity int DEFAULT 1,
    movement_date timestamptz DEFAULT now(),
    is_test boolean DEFAULT false,
    created_by uuid REFERENCES auth.users(id),
    created_at timestamptz DEFAULT now()
);

CREATE TABLE activity_logs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid REFERENCES auth.users(id),
    entity_type text,
    entity_id uuid,
    action text,
    old_values jsonb,
    new_values jsonb,
    created_at timestamptz DEFAULT now()
);

--app_settings
CREATE TABLE app_settings (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    brand_name text DEFAULT '254 Thrift Avenue',
    primary_color text DEFAULT '#000000',
    secondary_color text DEFAULT '#FFFFFF',
    logo_url text,
    default_reporting_currency text CHECK (default_reporting_currency IN ('USD','KES','CNY')) DEFAULT 'USD',
    default_supply_currency text CHECK (default_supply_currency IN ('USD','KES','CNY')) DEFAULT 'USD',
    default_sales_currency text CHECK (default_sales_currency IN ('USD','KES','CNY')) DEFAULT 'KES',
    invoice_footer_text text,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()