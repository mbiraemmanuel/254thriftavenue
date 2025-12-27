-- Migration: Consolidate customers into companies
-- This migration:
-- 1. Adds boolean role flags to companies table (replacing company_type enum)
-- 2. Migrates customers to companies (all companies are legal entities)
-- 3. Creates contacts for individual customers (people are always contacts)
-- 4. Updates sales_orders to reference companies instead of customers
-- 5. Drops the customers table

-- ============================================
-- STEP 1: Add boolean role columns to companies
-- ============================================
ALTER TABLE public.companies 
  ADD COLUMN IF NOT EXISTS is_supplier boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_buyer boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_vendor boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_logistics boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_internal boolean NOT NULL DEFAULT false;

-- ============================================
-- STEP 2: Migrate existing company_type to boolean flags
-- ============================================
UPDATE public.companies 
SET 
  is_supplier = (company_type IN ('supplier', 'both')),
  is_buyer = (company_type IN ('buyer', 'both')),
  is_vendor = (company_type = 'supplier'),
  is_logistics = (company_type = 'logistics'),
  is_internal = (company_type = 'internal')
WHERE company_type IS NOT NULL;

-- ============================================
-- STEP 3: Migrate customers to companies
-- All customers become companies with is_buyer = true
-- ============================================
-- For customers with a company_name, use that as the company name
-- For customers without company_name, use the customer name as company name
INSERT INTO public.companies (
  id,
  name,
  phone,
  email,
  address,
  is_buyer,
  is_active,
  is_test,
  created_by,
  created_at,
  updated_by,
  updated_at
)
SELECT 
  id,
  -- Use company_name if it exists and is not empty, otherwise use name
  COALESCE(NULLIF(TRIM(company_name), ''), name) as name,
  phone,
  email,
  address,
  true as is_buyer,  -- All customers are buyers
  is_active,
  is_test,
  created_by,
  created_at,
  updated_by,
  updated_at
FROM public.customers
WHERE NOT EXISTS (
  -- Avoid duplicates if customer ID already exists in companies
  SELECT 1 FROM public.companies WHERE companies.id = customers.id
)
ON CONFLICT (id) DO NOTHING;

-- ============================================
-- STEP 4: Create contacts for individual customers
-- For customers that were individuals (no company_name or company_name = name),
-- create a contact record with their personal information
-- ============================================
INSERT INTO public.contacts (
  company_id,
  full_name,
  phone,
  email,
  is_primary,
  is_active,
  is_test,
  created_by,
  created_at,
  updated_by,
  updated_at
)
SELECT 
  c.id as company_id,
  cust.name as full_name,
  cust.phone,
  cust.email,
  true as is_primary,  -- Primary contact for individual customers
  cust.is_active,
  cust.is_test,
  cust.created_by,
  cust.created_at,
  cust.updated_by,
  cust.updated_at
FROM public.customers cust
INNER JOIN public.companies c ON c.id = cust.id
WHERE 
  -- Only create contact if customer was an individual (no separate company_name)
  (cust.company_name IS NULL OR TRIM(cust.company_name) = '' OR cust.company_name = cust.name)
  AND NOT EXISTS (
    -- Avoid duplicates - check if contact already exists
    SELECT 1 FROM public.contacts 
    WHERE contacts.company_id = c.id 
    AND contacts.full_name = cust.name
  );

-- ============================================
-- STEP 5: Update sales_orders to use company_id
-- ============================================
-- Add new company_id column
ALTER TABLE public.sales_orders 
  ADD COLUMN IF NOT EXISTS company_id uuid REFERENCES public.companies(id);

-- Migrate customer_id to company_id
-- Note: This assumes customer_id column exists (it should from migration 002)
UPDATE public.sales_orders so
SET company_id = so.customer_id
WHERE so.customer_id IS NOT NULL 
  AND so.company_id IS NULL
  AND EXISTS (SELECT 1 FROM public.companies WHERE companies.id = so.customer_id);

-- Drop old foreign key constraint and index (if they exist)
ALTER TABLE public.sales_orders 
  DROP CONSTRAINT IF EXISTS sales_orders_customer_id_fkey;

DROP INDEX IF EXISTS idx_sales_orders_customer_id;

-- Rename customer_id to customer_id_old for safety (we'll drop it later)
-- Only rename if the column still exists
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'sales_orders' 
    AND column_name = 'customer_id'
  ) THEN
    ALTER TABLE public.sales_orders RENAME COLUMN customer_id TO customer_id_old;
  END IF;
END $$;

-- Add new index for company_id
CREATE INDEX IF NOT EXISTS idx_sales_orders_company_id ON public.sales_orders(company_id);

-- ============================================
-- STEP 6: Update reports route queries (if any views/functions exist)
-- This is handled in code, but we verify data integrity here
-- ============================================
-- Verify all sales_orders have valid company_id
DO $$
DECLARE
  orphaned_count integer;
BEGIN
  SELECT COUNT(*) INTO orphaned_count
  FROM public.sales_orders so
  WHERE so.company_id IS NOT NULL 
    AND NOT EXISTS (SELECT 1 FROM public.companies WHERE companies.id = so.company_id);
  
  IF orphaned_count > 0 THEN
    RAISE WARNING 'Found % sales_orders with invalid company_id references', orphaned_count;
  END IF;
END $$;

-- ============================================
-- STEP 7: Drop customers table
-- ============================================
-- First, verify all customers have been migrated
DO $$
DECLARE
  unmigrated_count integer;
  migrated_count integer;
  total_customers integer;
BEGIN
  SELECT COUNT(*) INTO total_customers FROM public.customers;
  SELECT COUNT(*) INTO migrated_count 
  FROM public.customers c
  WHERE EXISTS (SELECT 1 FROM public.companies WHERE companies.id = c.id);
  
  unmigrated_count := total_customers - migrated_count;
  
  IF unmigrated_count > 0 THEN
    RAISE EXCEPTION 'Cannot drop customers table: % customers were not migrated to companies', unmigrated_count;
  END IF;
  
  RAISE NOTICE 'Successfully migrated % customers to companies', migrated_count;
END $$;

-- Drop the customers table
DROP TABLE IF EXISTS public.customers CASCADE;

-- ============================================
-- STEP 8: Remove old customer_id_old column from sales_orders
-- (After verification period, uncomment this)
-- ============================================
-- ALTER TABLE public.sales_orders DROP COLUMN IF EXISTS customer_id_old;

-- ============================================
-- STEP 9: Make company_type column nullable (optional - can be removed later)
-- We keep it for now in case of rollback needs, but it's no longer used
-- ============================================
-- ALTER TABLE public.companies ALTER COLUMN company_type DROP NOT NULL;

-- ============================================
-- VERIFICATION QUERIES (for manual checking)
-- ============================================
-- Run these after migration to verify:
-- 
-- 1. Check all customers were migrated:
--    SELECT COUNT(*) FROM companies WHERE is_buyer = true;
--
-- 2. Check contacts were created for individual customers:
--    SELECT COUNT(*) FROM contacts WHERE is_primary = true;
--
-- 3. Check sales_orders have valid company_id:
--    SELECT COUNT(*) FROM sales_orders WHERE company_id IS NOT NULL;
--    SELECT COUNT(*) FROM sales_orders so
--    LEFT JOIN companies c ON so.company_id = c.id
--    WHERE so.company_id IS NOT NULL AND c.id IS NULL;
--
-- 4. Check no orphaned data:
--    SELECT COUNT(*) FROM sales_orders WHERE company_id IS NULL AND customer_id_old IS NOT NULL;

