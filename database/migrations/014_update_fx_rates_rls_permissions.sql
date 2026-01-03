-- Migration: Update RLS Policies for daily_fx_rates to match new permission requirements
-- 
-- New permissions:
-- - VIEW: Administrator, Manager, Super Administrator, Accountant, Viewer (all authenticated users)
-- - CREATE/EDIT: Administrator, Manager, Super Administrator
-- - DELETE: Administrator, Super Administrator only (Manager cannot delete)

-- ============================================================================
-- STEP 1: Drop Existing Policies
-- ============================================================================

DROP POLICY IF EXISTS "Users can view FX rates" ON public.daily_fx_rates;
DROP POLICY IF EXISTS "Authorized users can insert FX rates" ON public.daily_fx_rates;
DROP POLICY IF EXISTS "Authorized users can update FX rates" ON public.daily_fx_rates;
DROP POLICY IF EXISTS "Authorized users can delete FX rates" ON public.daily_fx_rates;

-- ============================================================================
-- STEP 2: Create Updated RLS Policies
-- ============================================================================

-- Policy: All authenticated users can view FX rates
-- Allows: Administrator, Manager, Super Administrator, Accountant, Viewer, Warehouse Staff
CREATE POLICY "Users can view FX rates"
ON public.daily_fx_rates FOR SELECT
USING (
  auth.uid() IS NOT NULL  -- Any authenticated user
);

-- Policy: Authorized users can insert FX rates
-- Allows: Administrator, Manager, Super Administrator
CREATE POLICY "Authorized users can insert FX rates"
ON public.daily_fx_rates FOR INSERT
WITH CHECK (
  public.has_role(ARRAY['Administrator', 'Manager', 'Super Administrator'])
);

-- Policy: Authorized users can update FX rates
-- Allows: Administrator, Manager, Super Administrator
CREATE POLICY "Authorized users can update FX rates"
ON public.daily_fx_rates FOR UPDATE
USING (
  public.has_role(ARRAY['Administrator', 'Manager', 'Super Administrator'])
)
WITH CHECK (
  public.has_role(ARRAY['Administrator', 'Manager', 'Super Administrator'])
);

-- Policy: Only Administrators and Super Administrators can delete FX rates
-- Allows: Administrator, Super Administrator (Manager cannot delete)
CREATE POLICY "Administrators can delete FX rates"
ON public.daily_fx_rates FOR DELETE
USING (
  public.has_role(ARRAY['Administrator', 'Super Administrator'])
);

-- ============================================================================
-- NOTES
-- ============================================================================
-- FX rates are global reference data and do not have organization_id
-- All organizations share the same FX rates
-- 
-- Permission Summary:
-- - VIEW: All authenticated users (SELECT policy)
-- - CREATE: Administrator, Manager, Super Administrator (INSERT policy)
-- - EDIT: Administrator, Manager, Super Administrator (UPDATE policy)
-- - DELETE: Administrator, Super Administrator only (DELETE policy)

