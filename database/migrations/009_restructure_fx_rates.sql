-- Migration: Restructure daily_fx_rates to normalized format
-- Change from wide format (columns per currency) to long format (one row per currency per date)
-- Each row represents: rate_date, currency_code, value (where 1 USD = value of currency_code)

-- Step 1: Create new table structure
-- Note: Old table has already been renamed to daily_fx_rates_DELETEME in Supabase

-- Create new table with normalized structure
CREATE TABLE IF NOT EXISTS public.daily_fx_rates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rate_date date NOT NULL,
  currency_code text NOT NULL REFERENCES public.currencies(code),
  value numeric(14,6) NOT NULL,  -- 1 USD = value of currency_code
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(rate_date, currency_code)  -- One rate per currency per date
);

-- Step 2: Migrate existing data
-- Migrate from legacy columns (usd_to_kes, usd_to_cny)
INSERT INTO public.daily_fx_rates (rate_date, currency_code, value, created_by, created_at, updated_by, updated_at)
SELECT 
  rate_date,
  'KES' AS currency_code,
  usd_to_kes AS value,
  created_by,
  created_at,
  updated_by,
  updated_at
FROM public."daily_fx_rates_DELETEME"
WHERE usd_to_kes IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.daily_fx_rates 
    WHERE rate_date = public."daily_fx_rates_DELETEME".rate_date 
    AND currency_code = 'KES'
  )
ON CONFLICT (rate_date, currency_code) DO NOTHING;

INSERT INTO public.daily_fx_rates (rate_date, currency_code, value, created_by, created_at, updated_by, updated_at)
SELECT 
  rate_date,
  'CNY' AS currency_code,
  usd_to_cny AS value,
  created_by,
  created_at,
  updated_by,
  updated_at
FROM public."daily_fx_rates_DELETEME"
WHERE usd_to_cny IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.daily_fx_rates 
    WHERE rate_date = public."daily_fx_rates_DELETEME".rate_date 
    AND currency_code = 'CNY'
  )
ON CONFLICT (rate_date, currency_code) DO NOTHING;

-- Step 3: Add USD = 1.0 for each date that has rates
-- Ensure USD exists in currencies table first
INSERT INTO public.currencies (code, name, created_at, updated_at)
SELECT 'USD', 'US Dollar', now(), now()
WHERE NOT EXISTS (SELECT 1 FROM public.currencies WHERE code = 'USD');

-- Add USD = 1.0 for all dates that have at least one rate
INSERT INTO public.daily_fx_rates (rate_date, currency_code, value, created_by, created_at, updated_by, updated_at)
SELECT DISTINCT
  rate_date,
  'USD' AS currency_code,
  1.0 AS value,
  created_by,
  created_at,
  updated_by,
  updated_at
FROM public.daily_fx_rates
WHERE currency_code != 'USD'
  AND NOT EXISTS (
    SELECT 1 FROM public.daily_fx_rates 
    WHERE rate_date = public.daily_fx_rates.rate_date 
    AND currency_code = 'USD'
  )
ON CONFLICT (rate_date, currency_code) DO NOTHING;

-- Step 4: Handle foreign key references
-- The fx_rate_id in other tables references daily_fx_rates(id)
-- With the new structure, we'll use the USD rate's ID as the "primary" ID for each date
-- This allows foreign keys to continue working

-- Create a function to get the primary rate ID for a date (USD rate's ID)
CREATE OR REPLACE FUNCTION public.get_primary_fx_rate_id(p_rate_date date)
RETURNS uuid AS $$
  SELECT id FROM public.daily_fx_rates
  WHERE rate_date = p_rate_date AND currency_code = 'USD'
  LIMIT 1;
$$ LANGUAGE sql STABLE;

-- Step 5: Create mapping from old IDs to new structure
-- We'll create a temporary mapping table to help migrate foreign key references
CREATE TABLE IF NOT EXISTS public.fx_rate_id_mapping (
  old_id uuid PRIMARY KEY,
  new_id uuid,
  rate_date date NOT NULL,
  CONSTRAINT fx_rate_id_mapping_new_id_fkey FOREIGN KEY (new_id) REFERENCES public.daily_fx_rates(id)
);

-- Map old IDs to new USD rate IDs for each date
INSERT INTO public.fx_rate_id_mapping (old_id, new_id, rate_date)
SELECT 
  old_rates.id AS old_id,
  new_rates.id AS new_id,
  old_rates.rate_date
FROM public."daily_fx_rates_DELETEME" old_rates
INNER JOIN public.daily_fx_rates new_rates 
  ON old_rates.rate_date = new_rates.rate_date 
  AND new_rates.currency_code = 'USD'
ON CONFLICT (old_id) DO NOTHING;

-- Step 6: Update foreign key references in other tables
-- Update bales.fx_rate_id
UPDATE public.bales b
SET fx_rate_id = m.new_id
FROM public.fx_rate_id_mapping m
WHERE b.fx_rate_id = m.old_id;

-- Update bills.fx_rate_id
UPDATE public.bills b
SET fx_rate_id = m.new_id
FROM public.fx_rate_id_mapping m
WHERE b.fx_rate_id = m.old_id;

-- Update deals.fx_rate_id
UPDATE public.deals d
SET fx_rate_id = m.new_id
FROM public.fx_rate_id_mapping m
WHERE d.fx_rate_id = m.old_id;

-- Update deal_lines.fx_rate_id
UPDATE public.deal_lines dl
SET fx_rate_id = m.new_id
FROM public.fx_rate_id_mapping m
WHERE dl.fx_rate_id = m.old_id;

-- Update sales_orders.fx_rate_id
UPDATE public.sales_orders so
SET fx_rate_id = m.new_id
FROM public.fx_rate_id_mapping m
WHERE so.fx_rate_id = m.old_id;

-- Update sales_order_lines.fx_rate_id
UPDATE public.sales_order_lines sol
SET fx_rate_id = m.new_id
FROM public.fx_rate_id_mapping m
WHERE sol.fx_rate_id = m.old_id;

-- Step 7: Drop old foreign key constraints (before updating foreign keys)
ALTER TABLE public.bales DROP CONSTRAINT IF EXISTS bales_fx_rate_id_fkey;
ALTER TABLE public.bills DROP CONSTRAINT IF EXISTS bills_fx_rate_id_fkey;
ALTER TABLE public.deals DROP CONSTRAINT IF EXISTS deals_fx_rate_id_fkey;
ALTER TABLE public.deal_lines DROP CONSTRAINT IF EXISTS deal_lines_fx_rate_id_fkey;
ALTER TABLE public.sales_orders DROP CONSTRAINT IF EXISTS sales_orders_fx_rate_id_fkey;
ALTER TABLE public.sales_order_lines DROP CONSTRAINT IF EXISTS sales_order_lines_fx_rate_id_fkey;

-- Step 8: Recreate foreign key constraints pointing to new table
ALTER TABLE public.bales 
  ADD CONSTRAINT bales_fx_rate_id_fkey 
  FOREIGN KEY (fx_rate_id) REFERENCES public.daily_fx_rates(id);

ALTER TABLE public.bills 
  ADD CONSTRAINT bills_fx_rate_id_fkey 
  FOREIGN KEY (fx_rate_id) REFERENCES public.daily_fx_rates(id);

ALTER TABLE public.deals 
  ADD CONSTRAINT deals_fx_rate_id_fkey 
  FOREIGN KEY (fx_rate_id) REFERENCES public.daily_fx_rates(id);

ALTER TABLE public.deal_lines 
  ADD CONSTRAINT deal_lines_fx_rate_id_fkey 
  FOREIGN KEY (fx_rate_id) REFERENCES public.daily_fx_rates(id);

ALTER TABLE public.sales_orders 
  ADD CONSTRAINT sales_orders_fx_rate_id_fkey 
  FOREIGN KEY (fx_rate_id) REFERENCES public.daily_fx_rates(id);

ALTER TABLE public.sales_order_lines 
  ADD CONSTRAINT sales_order_lines_fx_rate_id_fkey 
  FOREIGN KEY (fx_rate_id) REFERENCES public.daily_fx_rates(id);

-- Drop the mapping table (no longer needed)
DROP TABLE IF EXISTS public.fx_rate_id_mapping;

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_daily_fx_rates_date ON public.daily_fx_rates(rate_date);
CREATE INDEX IF NOT EXISTS idx_daily_fx_rates_currency ON public.daily_fx_rates(currency_code);
CREATE INDEX IF NOT EXISTS idx_daily_fx_rates_date_currency ON public.daily_fx_rates(rate_date, currency_code);

-- Add comments
COMMENT ON TABLE public.daily_fx_rates IS 'Normalized FX rates table. Each row represents one currency rate for a date. USD is stored explicitly with value 1.0.';
COMMENT ON COLUMN public.daily_fx_rates.value IS 'Exchange rate: 1 USD = value of currency_code';

