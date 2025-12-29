-- Migration: Enable RLS and Create Policies for daily_fx_rates
-- FX rates are global reference data (same for all organizations)
-- All authenticated users can view rates, but only authorized users can modify them

-- ============================================================================
-- STEP 1: Enable Row Level Security
-- ============================================================================

-- Enable RLS (idempotent - safe to run if already enabled)
ALTER TABLE public.daily_fx_rates ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- STEP 2: Drop Existing Policies (if they exist)
-- ============================================================================

-- Drop old policies from migration 003 that use old enum values
DROP POLICY IF EXISTS "Authenticated users can view FX rates" ON public.daily_fx_rates;
DROP POLICY IF EXISTS "Admins and managers can manage FX rates" ON public.daily_fx_rates;

-- ============================================================================
-- STEP 3: Create New RLS Policies with Updated Enum Values
-- ============================================================================

-- Policy: All authenticated users can view FX rates
-- FX rates are global reference data, so all users need access
CREATE POLICY "Users can view FX rates"
ON public.daily_fx_rates FOR SELECT
USING (
  auth.uid() IS NOT NULL  -- Any authenticated user
);

-- Policy: Authorized users can insert FX rates
-- Only administrators, managers, and super administrators can create rates
CREATE POLICY "Authorized users can insert FX rates"
ON public.daily_fx_rates FOR INSERT
WITH CHECK (
  public.has_role(ARRAY['Administrator', 'Manager', 'Super Administrator'])
);

-- Policy: Authorized users can update FX rates
-- Only administrators, managers, and super administrators can update rates
CREATE POLICY "Authorized users can update FX rates"
ON public.daily_fx_rates FOR UPDATE
USING (
  public.has_role(ARRAY['Administrator', 'Manager', 'Super Administrator'])
)
WITH CHECK (
  public.has_role(ARRAY['Administrator', 'Manager', 'Super Administrator'])
);

-- Policy: Authorized users can delete FX rates
-- Only administrators, managers, and super administrators can delete rates
CREATE POLICY "Authorized users can delete FX rates"
ON public.daily_fx_rates FOR DELETE
USING (
  public.has_role(ARRAY['Administrator', 'Manager', 'Super Administrator'])
);

-- ============================================================================
-- NOTES
-- ============================================================================
-- FX rates are global reference data and do not have organization_id
-- All organizations share the same FX rates
-- Policies use the new enum values: 'Administrator', 'Manager', 'Super Administrator'

