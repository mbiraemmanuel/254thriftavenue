-- Migration to create sales_orders and sales_order_lines tables
-- Also creates customers table if it doesn't exist

-- Create customers table (if it doesn't exist)
CREATE TABLE IF NOT EXISTS public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  company_name text,
  phone text,
  email text,
  address text,
  is_active boolean NOT NULL DEFAULT true,
  is_test boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Create sales_orders table
CREATE TABLE IF NOT EXISTS public.sales_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text UNIQUE NOT NULL,
  customer_id uuid REFERENCES public.customers(id),
  warehouse_id uuid REFERENCES public.warehouses(id),
  order_date timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','finalized','cancelled')),
  -- Monetary fields
  subtotal_amount numeric(14,2) DEFAULT 0,
  service_fee_amount numeric(14,2) DEFAULT 0,
  vat_amount numeric(14,2) DEFAULT 0,
  total_amount numeric(14,2) DEFAULT 0,
  currency_code text CHECK (currency_code IN ('USD','KES','CNY')) DEFAULT 'KES',
  fx_rate_id uuid REFERENCES public.daily_fx_rates(id),
  total_reporting_currency numeric(14,2),
  -- Payment fields
  payment_method text CHECK (payment_method IN ('cash','mpesa','bank_transfer','credit')),
  payment_status text CHECK (payment_status IN ('unpaid','partial','paid')) DEFAULT 'unpaid',
  payment_details jsonb,
  is_test boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Create sales_order_lines table
CREATE TABLE IF NOT EXISTS public.sales_order_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sales_order_id uuid REFERENCES public.sales_orders(id) ON DELETE CASCADE,
  bale_id uuid REFERENCES public.bales(id),
  sku_id uuid REFERENCES public.skus(id),
  grade text CHECK (grade IN ('standard','premium','extra_premium','super_premium','grade_one','grade_b','creme','mixed','new')),
  unit_price_amount numeric(14,2) NOT NULL,
  unit_price_currency text CHECK (unit_price_currency IN ('USD','KES','CNY')) DEFAULT 'KES',
  line_total_amount numeric(14,2) NOT NULL,
  reporting_currency_total numeric(14,2),
  fx_rate_id uuid REFERENCES public.daily_fx_rates(id),
  is_test boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_sales_orders_customer_id ON public.sales_orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_sales_orders_warehouse_id ON public.sales_orders(warehouse_id);
CREATE INDEX IF NOT EXISTS idx_sales_orders_status ON public.sales_orders(status);
CREATE INDEX IF NOT EXISTS idx_sales_orders_order_date ON public.sales_orders(order_date);
CREATE INDEX IF NOT EXISTS idx_sales_orders_is_test ON public.sales_orders(is_test);
CREATE INDEX IF NOT EXISTS idx_sales_order_lines_sales_order_id ON public.sales_order_lines(sales_order_id);
CREATE INDEX IF NOT EXISTS idx_sales_order_lines_bale_id ON public.sales_order_lines(bale_id);
CREATE INDEX IF NOT EXISTS idx_sales_order_lines_sku_id ON public.sales_order_lines(sku_id);
CREATE INDEX IF NOT EXISTS idx_sales_order_lines_is_test ON public.sales_order_lines(is_test);
CREATE INDEX IF NOT EXISTS idx_customers_is_test ON public.customers(is_test);

-- Function to generate order number (format: SO-YYYYMMDD-0001)
CREATE OR REPLACE FUNCTION generate_order_number()
RETURNS text AS $$
DECLARE
  today_prefix text;
  last_number int;
  new_number text;
BEGIN
  today_prefix := 'SO-' || to_char(now(), 'YYYYMMDD') || '-';
  
  SELECT COALESCE(MAX(CAST(SUBSTRING(order_number FROM LENGTH(today_prefix) + 1) AS int)), 0) + 1
  INTO last_number
  FROM public.sales_orders
  WHERE order_number LIKE today_prefix || '%';
  
  new_number := today_prefix || LPAD(last_number::text, 4, '0');
  RETURN new_number;
END;
$$ LANGUAGE plpgsql;

