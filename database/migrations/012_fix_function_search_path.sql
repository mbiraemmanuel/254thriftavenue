-- Migration: Fix Function Search Path Security Issue
-- This migration adds SET search_path = pg_catalog, pg_temp to all SECURITY DEFINER functions
-- to prevent search path injection attacks
-- pg_catalog contains built-in functions, pg_temp is for temporary objects
-- Reference: https://supabase.com/docs/guides/database/database-linter?lint=0011_function_search_path_mutable

-- ============================================================================
-- STEP 1: Fix RLS Helper Functions
-- ============================================================================

-- Drop functions first if they exist (in case return types changed)
DROP FUNCTION IF EXISTS public.get_user_profile() CASCADE;
DROP FUNCTION IF EXISTS public.get_user_organization_id() CASCADE;
DROP FUNCTION IF EXISTS public.can_access_organization(uuid) CASCADE;
DROP FUNCTION IF EXISTS public.is_super_admin() CASCADE;
DROP FUNCTION IF EXISTS public.is_admin() CASCADE;
DROP FUNCTION IF EXISTS public.has_role(text[]) CASCADE;
DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;
DROP FUNCTION IF EXISTS public.generate_order_number() CASCADE;
DROP FUNCTION IF EXISTS public.get_primary_fx_rate_id(date) CASCADE;
DROP FUNCTION IF EXISTS public.current_user_id() CASCADE;
DROP FUNCTION IF EXISTS public.current_profile() CASCADE;
DROP FUNCTION IF EXISTS public.current_user_role() CASCADE;
DROP FUNCTION IF EXISTS public.current_is_test_mode() CASCADE;
DROP FUNCTION IF EXISTS public.is_manager() CASCADE;
DROP FUNCTION IF EXISTS public.is_warehouse_staff() CASCADE;
DROP FUNCTION IF EXISTS public.is_accountant() CASCADE;
DROP FUNCTION IF EXISTS public.is_viewer() CASCADE;
DROP FUNCTION IF EXISTS public.is_admin_or_manager() CASCADE;

-- Fix get_user_profile function
CREATE OR REPLACE FUNCTION public.get_user_profile()
RETURNS TABLE (
  user_id uuid,
  test_mode_enabled boolean,
  role text,
  organization_id uuid
) 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    p.id,
    COALESCE(p.test_mode_enabled, false) as test_mode_enabled,
    p.role::text as role,
    p.organization_id
  FROM public.profiles p
  WHERE p.id = auth.uid();
END;
$$;

-- Fix get_user_organization_id function
CREATE OR REPLACE FUNCTION public.get_user_organization_id()
RETURNS uuid 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  org_id uuid;
BEGIN
  SELECT organization_id INTO org_id
  FROM public.profiles
  WHERE id = auth.uid();
  RETURN org_id;
END;
$$;

-- Fix can_access_organization function
CREATE OR REPLACE FUNCTION public.can_access_organization(check_org_id uuid)
RETURNS boolean 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  -- Super admins can access all organizations
  IF public.is_super_admin() THEN
    RETURN true;
  END IF;
  
  -- Regular users can only access their own organization
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() 
    AND organization_id = check_org_id
  );
END;
$$;

-- Fix is_super_admin function
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role::text = 'Super Administrator'
  );
END;
$$;

-- Fix is_admin function
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role::text = 'Administrator'
  );
END;
$$;

-- Fix has_role function
CREATE OR REPLACE FUNCTION public.has_role(allowed_roles text[])
RETURNS boolean 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role::text = ANY(allowed_roles)
  );
END;
$$;

-- ============================================================================
-- STEP 2: Fix Other Helper Functions (if they exist)
-- ============================================================================

-- Fix handle_new_user function
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  default_org_id uuid;
  user_org_id uuid;
BEGIN
  -- Try to get organization_id from user metadata first
  user_org_id := (NEW.raw_user_meta_data->>'organization_id')::uuid;
  
  -- If not in metadata, get the first active organization as default
  IF user_org_id IS NULL THEN
    SELECT id INTO default_org_id
    FROM public.organizations
    WHERE is_active = true
    LIMIT 1;
    
    -- If no organization exists, raise an error
    IF default_org_id IS NULL THEN
      RAISE EXCEPTION 'No active organization found. Please create an organization before creating users.';
    END IF;
    
    user_org_id := default_org_id;
  END IF;
  
  -- Insert a matching profile row if it does not already exist
  -- Note: The profiles table uses first_name, middle_initial, last_name (not full_name)
  -- Extract name components from metadata if available
  INSERT INTO public.profiles (
    id, 
    role, 
    first_name,
    organization_id,
    created_at, 
    updated_at
  )
  VALUES (
    NEW.id, 
    'Viewer'::public.user_role,
    COALESCE(NEW.raw_user_meta_data->>'first_name', NEW.raw_user_meta_data->>'full_name', ''),
    user_org_id,
    now(), 
    now()
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- Fix generate_order_number function
CREATE OR REPLACE FUNCTION public.generate_order_number()
RETURNS text 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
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
$$;

-- Fix get_primary_fx_rate_id function
CREATE OR REPLACE FUNCTION public.get_primary_fx_rate_id(p_rate_date date)
RETURNS uuid 
LANGUAGE sql
STABLE
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT id FROM public.daily_fx_rates
  WHERE rate_date = p_rate_date AND currency_code = 'USD'
  LIMIT 1;
$$;

-- ============================================================================
-- STEP 3: Fix Legacy Helper Functions (if they exist)
-- ============================================================================

-- Fix current_user_id function (if exists)
CREATE OR REPLACE FUNCTION public.current_user_id()
RETURNS uuid 
LANGUAGE sql
STABLE
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT auth.uid();
$$;

-- Fix current_profile function (if exists)
CREATE OR REPLACE FUNCTION public.current_profile()
RETURNS TABLE (
  id uuid,
  role text,
  test_mode_enabled boolean,
  organization_id uuid
) 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    p.id,
    p.role::text,
    COALESCE(p.test_mode_enabled, false),
    p.organization_id
  FROM public.profiles p
  WHERE p.id = auth.uid();
END;
$$;

-- Fix current_user_role function (if exists)
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS text 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  user_role text;
BEGIN
  SELECT role::text INTO user_role
  FROM public.profiles
  WHERE id = auth.uid();
  RETURN user_role;
END;
$$;

-- Fix current_is_test_mode function (if exists)
CREATE OR REPLACE FUNCTION public.current_is_test_mode()
RETURNS boolean 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  is_test boolean;
BEGIN
  SELECT COALESCE(test_mode_enabled, false) INTO is_test
  FROM public.profiles
  WHERE id = auth.uid();
  RETURN is_test;
END;
$$;

-- Fix is_manager function (if exists)
CREATE OR REPLACE FUNCTION public.is_manager()
RETURNS boolean 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role::text = 'Manager'
  );
END;
$$;

-- Fix is_warehouse_staff function (if exists)
CREATE OR REPLACE FUNCTION public.is_warehouse_staff()
RETURNS boolean 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role::text = 'Warehouse Staff'
  );
END;
$$;

-- Fix is_accountant function (if exists)
CREATE OR REPLACE FUNCTION public.is_accountant()
RETURNS boolean 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role::text = 'Accountant'
  );
END;
$$;

-- Fix is_viewer function (if exists)
CREATE OR REPLACE FUNCTION public.is_viewer()
RETURNS boolean 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role::text = 'Viewer'
  );
END;
$$;

-- Fix is_admin_or_manager function (if exists)
CREATE OR REPLACE FUNCTION public.is_admin_or_manager()
RETURNS boolean 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() 
    AND role::text IN ('Administrator', 'Manager')
  );
END;
$$;

-- ============================================================================
-- NOTES
-- ============================================================================
-- All functions now have SET search_path = pg_catalog, pg_temp to prevent search path injection
-- pg_catalog contains built-in PostgreSQL functions (now(), COALESCE(), etc.)
-- pg_temp is for temporary objects
-- This ensures functions only reference explicitly qualified objects (e.g., public.profiles)
-- Functions use updated enum values: 'Administrator', 'Manager', 'Super Administrator', etc.
-- handle_new_user now uses 'Viewer'::public.user_role instead of 'viewer'

