-- Migration: Remove hardcoded currency CHECK constraints and update profile creation to inherit from app_settings
-- This allows any currency from the currencies table to be used in profiles
-- Profiles will inherit currency preferences from app_settings when created

BEGIN;

-- Step 1: Remove CHECK constraints on currency fields in profiles table
-- These constraints only allowed USD, KES, CNY, but we now support any currency from the currencies table
-- PostgreSQL auto-generates constraint names as {table}_{column}_check for inline CHECK constraints
-- We use a dynamic approach to find and drop the constraints regardless of their exact names
DO $$
DECLARE
  constraint_rec record;
BEGIN
  -- Find and drop all CHECK constraints on currency columns in profiles table
  FOR constraint_rec IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.profiles'::regclass
      AND contype = 'c'
      AND (
        conname LIKE '%preferred_supply_currency%'
        OR conname LIKE '%preferred_sales_currency%'
        OR conname LIKE '%preferred_reporting_currency%'
      )
  LOOP
    EXECUTE format('ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS %I', constraint_rec.conname);
  END LOOP;
  
  -- Find and drop all CHECK constraints on currency columns in app_settings table
  FOR constraint_rec IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.app_settings'::regclass
      AND contype = 'c'
      AND (
        conname LIKE '%default_reporting_currency%'
        OR conname LIKE '%default_supply_currency%'
        OR conname LIKE '%default_sales_currency%'
      )
  LOOP
    EXECUTE format('ALTER TABLE public.app_settings DROP CONSTRAINT IF EXISTS %I', constraint_rec.conname);
  END LOOP;
END $$;

-- Step 2: Update handle_new_user function to inherit currency values from app_settings
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  default_org_id uuid;
  user_org_id uuid;
  app_supply_currency text;
  app_sales_currency text;
  app_reporting_currency text;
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
  
  -- Get currency preferences from app_settings for this organization
  SELECT 
    default_supply_currency,
    default_sales_currency,
    default_reporting_currency
  INTO 
    app_supply_currency,
    app_sales_currency,
    app_reporting_currency
  FROM public.app_settings
  WHERE organization_id = user_org_id
  LIMIT 1;
  
  -- If no app_settings found, use defaults
  IF app_supply_currency IS NULL THEN
    app_supply_currency := 'USD';
  END IF;
  IF app_sales_currency IS NULL THEN
    app_sales_currency := 'KES';
  END IF;
  IF app_reporting_currency IS NULL THEN
    app_reporting_currency := 'USD';
  END IF;
  
  -- Insert a matching profile row if it does not already exist
  -- Note: The profiles table uses first_name, middle_initial, last_name (not full_name)
  -- Extract name components from metadata if available
  INSERT INTO public.profiles (
    id, 
    role, 
    first_name,
    organization_id,
    preferred_supply_currency,
    preferred_sales_currency,
    preferred_reporting_currency,
    created_at, 
    updated_at
  )
  VALUES (
    NEW.id, 
    'Viewer'::public.user_role,
    COALESCE(NEW.raw_user_meta_data->>'first_name', NEW.raw_user_meta_data->>'full_name', ''),
    user_org_id,
    app_supply_currency,
    app_sales_currency,
    app_reporting_currency,
    now(), 
    now()
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

COMMIT;

