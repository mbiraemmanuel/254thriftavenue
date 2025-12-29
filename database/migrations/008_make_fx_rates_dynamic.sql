-- Migration: Make FX rates dynamic with USD as base currency
-- This migration changes daily_fx_rates to store rates dynamically
-- USD is the base currency, all rates are stored as USD to X

-- Step 1: Add a JSONB column to store dynamic rates
-- Format: { "KES": 150.50, "CNY": 7.25, ... }
ALTER TABLE public.daily_fx_rates 
ADD COLUMN IF NOT EXISTS rates_jsonb JSONB DEFAULT '{}'::jsonb;

-- Step 2: Migrate existing data from old columns to JSONB
-- Only migrate if rates_jsonb is empty and old columns have data
UPDATE public.daily_fx_rates
SET rates_jsonb = jsonb_build_object(
  'KES', usd_to_kes,
  'CNY', usd_to_cny
)
WHERE (rates_jsonb IS NULL OR rates_jsonb = '{}'::jsonb)
  AND (usd_to_kes IS NOT NULL OR usd_to_cny IS NOT NULL);

-- Remove NULL values from JSONB
UPDATE public.daily_fx_rates
SET rates_jsonb = rates_jsonb - 'null'
WHERE rates_jsonb ? 'null';

-- Step 3: Create an index on the JSONB column for better query performance
CREATE INDEX IF NOT EXISTS idx_daily_fx_rates_rates_jsonb ON public.daily_fx_rates USING GIN (rates_jsonb);

-- Step 4: Add a constraint to ensure USD is not in the rates (since USD is the base)
-- We can't enforce this at the DB level easily, but we'll handle it in application code

-- Note: We keep the old columns (usd_to_kes, usd_to_cny, kes_to_cny) for backward compatibility
-- They can be dropped in a future migration after all code is updated

-- Step 5: Add a comment explaining the structure
COMMENT ON COLUMN public.daily_fx_rates.rates_jsonb IS 'JSONB object storing USD to X exchange rates. Format: {"KES": 150.50, "CNY": 7.25}. USD is the base currency and should not be included in this object.';

