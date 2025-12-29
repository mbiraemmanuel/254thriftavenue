-- Migration: Add Multi-Tenancy Support
-- This migration adds organization support for multi-tenancy
-- - Creates organizations table
-- - Adds organization_id to profiles and app_settings
-- - Adds super_administrator role
-- - Updates RLS policies for organization isolation

-- ============================================================================
-- STEP 1: Create Organizations Table
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.organizations (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text NOT NULL UNIQUE,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_by uuid,
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT organizations_pkey PRIMARY KEY (id),
  CONSTRAINT organizations_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id),
  CONSTRAINT organizations_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id)
);

-- ============================================================================
-- STEP 2: Add super_administrator to user_role enum
-- ============================================================================

-- Add the new role to the enum
DO $$ BEGIN
  ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'super_administrator';
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- ============================================================================
-- STEP 3: Add organization_id to profiles table
-- ============================================================================

-- Add organization_id column (nullable initially for migration)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS organization_id uuid;

-- Add foreign key constraint
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_organization_id_fkey 
  FOREIGN KEY (organization_id) REFERENCES public.organizations(id);

-- ============================================================================
-- STEP 4: Add organization_id to app_settings table
-- ============================================================================

-- Add organization_id column
ALTER TABLE public.app_settings
  ADD COLUMN IF NOT EXISTS organization_id uuid;

-- Add foreign key constraint
ALTER TABLE public.app_settings
  ADD CONSTRAINT app_settings_organization_id_fkey 
  FOREIGN KEY (organization_id) REFERENCES public.organizations(id);

-- Make organization_id required (after data migration)
-- Note: This will be done after creating default organization and migrating data

-- ============================================================================
-- STEP 5: Create default organization for existing data
-- ============================================================================

-- Insert a default organization for existing users
INSERT INTO public.organizations (id, name, code, is_active, created_by, created_at, updated_by, updated_at)
VALUES (
  gen_random_uuid(),
  'Default Organization',
  'DEFAULT',
  true,
  NULL,
  now(),
  NULL,
  now()
)
ON CONFLICT (code) DO NOTHING;

-- Get the default organization ID
DO $$
DECLARE
  default_org_id uuid;
BEGIN
  SELECT id INTO default_org_id FROM public.organizations WHERE code = 'DEFAULT' LIMIT 1;
  
  -- Update existing profiles to use default organization
  UPDATE public.profiles
  SET organization_id = default_org_id
  WHERE organization_id IS NULL;
  
  -- Update existing app_settings to use default organization
  UPDATE public.app_settings
  SET organization_id = default_org_id
  WHERE organization_id IS NULL;
END $$;

-- ============================================================================
-- STEP 6: Make organization_id required (after data migration)
-- ============================================================================

-- Make organization_id NOT NULL for profiles
ALTER TABLE public.profiles
  ALTER COLUMN organization_id SET NOT NULL;

-- Add unique constraint: one app_settings per organization
-- This ensures each organization has only one settings record
CREATE UNIQUE INDEX IF NOT EXISTS app_settings_organization_unique 
ON public.app_settings (organization_id) 
WHERE organization_id IS NOT NULL;

-- ============================================================================
-- STEP 7: Update RLS Helper Functions
-- ============================================================================

-- First, drop all RLS policies that depend on get_user_profile()
-- These will be recreated in migration 007 with organization filtering
-- We need to drop them to allow dropping the function

-- Drop policies on containers
DROP POLICY IF EXISTS "Users can view containers in their test mode" ON public.containers;
DROP POLICY IF EXISTS "Users can insert containers in their test mode" ON public.containers;
DROP POLICY IF EXISTS "Authorized users can update containers in their test mode" ON public.containers;

-- Drop policies on container_sku_lots
DROP POLICY IF EXISTS "Users can view container lots in their test mode" ON public.container_sku_lots;
DROP POLICY IF EXISTS "Users can insert container lots in their test mode" ON public.container_sku_lots;
DROP POLICY IF EXISTS "Authorized users can update container lots in their test mode" ON public.container_sku_lots;

-- Drop policies on bales
DROP POLICY IF EXISTS "Users can view bales in their test mode" ON public.bales;
DROP POLICY IF EXISTS "Users can insert bales in their test mode" ON public.bales;
DROP POLICY IF EXISTS "Authorized users can update bales in their test mode" ON public.bales;

-- Drop policies on sales_orders
DROP POLICY IF EXISTS "Users can view sales orders in their test mode" ON public.sales_orders;
DROP POLICY IF EXISTS "Users can insert sales orders in their test mode" ON public.sales_orders;
DROP POLICY IF EXISTS "Authorized users can update sales orders in their test mode" ON public.sales_orders;

-- Drop policies on sales_order_lines
DROP POLICY IF EXISTS "Users can view sales order lines in their test mode" ON public.sales_order_lines;
DROP POLICY IF EXISTS "Users can insert sales order lines in their test mode" ON public.sales_order_lines;
DROP POLICY IF EXISTS "Authorized users can update sales order lines in their test mode" ON public.sales_order_lines;

-- Drop policies on inventory_movements
DROP POLICY IF EXISTS "Users can view inventory movements in their test mode" ON public.inventory_movements;
DROP POLICY IF EXISTS "Users can insert inventory movements in their test mode" ON public.inventory_movements;
DROP POLICY IF EXISTS "Authorized users can update inventory movements in their test mode" ON public.inventory_movements;

-- Drop policies on companies
DROP POLICY IF EXISTS "Users can view companies in their test mode" ON public.companies;
DROP POLICY IF EXISTS "Users can insert companies in their test mode" ON public.companies;
DROP POLICY IF EXISTS "Authorized users can update companies in their test mode" ON public.companies;

-- Drop policies on deals
DROP POLICY IF EXISTS "Users can view deals in their test mode" ON public.deals;
DROP POLICY IF EXISTS "Users can insert deals in their test mode" ON public.deals;
DROP POLICY IF EXISTS "Authorized users can update deals in their test mode" ON public.deals;

-- Drop policies on deal_lines
DROP POLICY IF EXISTS "Users can view deal lines in their test mode" ON public.deal_lines;
DROP POLICY IF EXISTS "Users can insert deal lines in their test mode" ON public.deal_lines;
DROP POLICY IF EXISTS "Authorized users can update deal lines in their test mode" ON public.deal_lines;

-- Drop policies on shipments
DROP POLICY IF EXISTS "Users can view shipments in their test mode" ON public.shipments;
DROP POLICY IF EXISTS "Users can insert shipments in their test mode" ON public.shipments;
DROP POLICY IF EXISTS "Authorized users can update shipments in their test mode" ON public.shipments;

-- Drop policies on shipment_lines
DROP POLICY IF EXISTS "Users can view shipment lines in their test mode" ON public.shipment_lines;
DROP POLICY IF EXISTS "Users can insert shipment lines in their test mode" ON public.shipment_lines;
DROP POLICY IF EXISTS "Authorized users can update shipment lines in their test mode" ON public.shipment_lines;

-- Drop policies on bills
DROP POLICY IF EXISTS "Users can view bills in their test mode" ON public.bills;
DROP POLICY IF EXISTS "Users can insert bills in their test mode" ON public.bills;
DROP POLICY IF EXISTS "Authorized users can update bills in their test mode" ON public.bills;

-- Drop policies on contacts
DROP POLICY IF EXISTS "Users can view contacts in their test mode" ON public.contacts;
DROP POLICY IF EXISTS "Users can insert contacts in their test mode" ON public.contacts;
DROP POLICY IF EXISTS "Authorized users can update contacts in their test mode" ON public.contacts;

-- Drop policies on activity_logs
DROP POLICY IF EXISTS "Users can view activity logs in their test mode" ON public.activity_logs;
DROP POLICY IF EXISTS "Users can insert activity logs in their test mode" ON public.activity_logs;

-- Now drop the function (no dependencies remain)
DROP FUNCTION IF EXISTS public.get_user_profile();

-- Recreate get_user_profile to include organization_id
CREATE FUNCTION public.get_user_profile()
RETURNS TABLE (
  user_id uuid,
  test_mode_enabled boolean,
  role text,
  organization_id uuid
) AS $$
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to check if current user is super administrator
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role::text = 'super_administrator'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Update is_admin to include super_administrator
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() 
    AND role::text IN ('admin', 'super_administrator')
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get current user's organization_id
CREATE OR REPLACE FUNCTION public.get_user_organization_id()
RETURNS uuid AS $$
DECLARE
  org_id uuid;
BEGIN
  SELECT organization_id INTO org_id
  FROM public.profiles
  WHERE id = auth.uid();
  RETURN org_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to check if user can access organization
-- Returns true if user is super_admin OR user's organization matches
CREATE OR REPLACE FUNCTION public.can_access_organization(check_org_id uuid)
RETURNS boolean AS $$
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- STEP 8: Enable RLS on organizations table
-- ============================================================================

ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;

-- All authenticated users can view organizations (needed for dropdowns, etc.)
-- But super admins can see all, regular users only see their own
CREATE POLICY "Users can view their organization"
ON public.organizations FOR SELECT
USING (
  public.is_super_admin() 
  OR id = public.get_user_organization_id()
);

-- Only super admins can create organizations
CREATE POLICY "Super admins can create organizations"
ON public.organizations FOR INSERT
WITH CHECK (public.is_super_admin());

-- Only super admins can update organizations
CREATE POLICY "Super admins can update organizations"
ON public.organizations FOR UPDATE
USING (public.is_super_admin())
WITH CHECK (public.is_super_admin());

-- Only super admins can delete organizations
CREATE POLICY "Super admins can delete organizations"
ON public.organizations FOR DELETE
USING (public.is_super_admin());

-- ============================================================================
-- STEP 9: Update RLS Policies for Profiles
-- ============================================================================

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admins can manage profiles" ON public.profiles;

-- Users can view their own profile
CREATE POLICY "Users can view their own profile"
ON public.profiles FOR SELECT
USING (id = auth.uid());

-- Super admins can view all profiles
-- Regular admins can view profiles in their organization
CREATE POLICY "Admins can view profiles"
ON public.profiles FOR SELECT
USING (
  public.is_super_admin()
  OR (
    public.is_admin() 
    AND organization_id = public.get_user_organization_id()
  )
);

-- Users can update their own profile (limited fields)
CREATE POLICY "Users can update their own profile"
ON public.profiles FOR UPDATE
USING (id = auth.uid())
WITH CHECK (id = auth.uid());

-- Super admins can manage all profiles
-- Regular admins can manage profiles in their organization
CREATE POLICY "Admins can manage profiles"
ON public.profiles FOR ALL
USING (
  public.is_super_admin()
  OR (
    public.is_admin() 
    AND organization_id = public.get_user_organization_id()
  )
)
WITH CHECK (
  public.is_super_admin()
  OR (
    public.is_admin() 
    AND organization_id = public.get_user_organization_id()
  )
);

-- ============================================================================
-- STEP 10: Update RLS Policies for app_settings
-- ============================================================================

-- Drop existing policies
DROP POLICY IF EXISTS "All authenticated users can view app settings" ON public.app_settings;
DROP POLICY IF EXISTS "Admins can manage app settings" ON public.app_settings;

-- Super admins can view all app settings
-- Regular users can view their organization's app settings
CREATE POLICY "Users can view their organization app settings"
ON public.app_settings FOR SELECT
USING (
  public.is_super_admin()
  OR organization_id = public.get_user_organization_id()
);

-- Super admins can manage all app settings
-- Regular admins can manage their organization's app settings
CREATE POLICY "Admins can manage app settings"
ON public.app_settings FOR ALL
USING (
  public.is_super_admin()
  OR (
    public.is_admin() 
    AND organization_id = public.get_user_organization_id()
  )
)
WITH CHECK (
  public.is_super_admin()
  OR (
    public.is_admin() 
    AND organization_id = public.get_user_organization_id()
  )
);

-- ============================================================================
-- STEP 11: Add organization_id to other tables that need tenant isolation
-- ============================================================================

-- Note: This is a comprehensive list. You may want to add organization_id
-- to other tables as needed. For now, we'll add it to key tables.

-- Companies table
ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS organization_id uuid;

ALTER TABLE public.companies
  ADD CONSTRAINT companies_organization_id_fkey 
  FOREIGN KEY (organization_id) REFERENCES public.organizations(id);

-- Update existing companies to use default organization
DO $$
DECLARE
  default_org_id uuid;
BEGIN
  SELECT id INTO default_org_id FROM public.organizations WHERE code = 'DEFAULT' LIMIT 1;
  UPDATE public.companies SET organization_id = default_org_id WHERE organization_id IS NULL;
END $$;

ALTER TABLE public.companies
  ALTER COLUMN organization_id SET NOT NULL;

-- Warehouses table
ALTER TABLE public.warehouses
  ADD COLUMN IF NOT EXISTS organization_id uuid;

ALTER TABLE public.warehouses
  ADD CONSTRAINT warehouses_organization_id_fkey 
  FOREIGN KEY (organization_id) REFERENCES public.organizations(id);

-- Update existing warehouses to use default organization
DO $$
DECLARE
  default_org_id uuid;
BEGIN
  SELECT id INTO default_org_id FROM public.organizations WHERE code = 'DEFAULT' LIMIT 1;
  UPDATE public.warehouses SET organization_id = default_org_id WHERE organization_id IS NULL;
END $$;

ALTER TABLE public.warehouses
  ALTER COLUMN organization_id SET NOT NULL;

-- SKUs table
ALTER TABLE public.skus
  ADD COLUMN IF NOT EXISTS organization_id uuid;

ALTER TABLE public.skus
  ADD CONSTRAINT skus_organization_id_fkey 
  FOREIGN KEY (organization_id) REFERENCES public.organizations(id);

-- Update existing SKUs to use default organization
DO $$
DECLARE
  default_org_id uuid;
BEGIN
  SELECT id INTO default_org_id FROM public.organizations WHERE code = 'DEFAULT' LIMIT 1;
  UPDATE public.skus SET organization_id = default_org_id WHERE organization_id IS NULL;
END $$;

ALTER TABLE public.skus
  ALTER COLUMN organization_id SET NOT NULL;

-- ============================================================================
-- STEP 12: Add organization_id to remaining tables that need tenant isolation
-- ============================================================================

-- Containers
ALTER TABLE public.containers
  ADD COLUMN IF NOT EXISTS organization_id uuid;

ALTER TABLE public.containers
  ADD CONSTRAINT containers_organization_id_fkey 
  FOREIGN KEY (organization_id) REFERENCES public.organizations(id);

-- Container SKU Lots
ALTER TABLE public.container_sku_lots
  ADD COLUMN IF NOT EXISTS organization_id uuid;

ALTER TABLE public.container_sku_lots
  ADD CONSTRAINT container_sku_lots_organization_id_fkey 
  FOREIGN KEY (organization_id) REFERENCES public.organizations(id);

-- Bales
ALTER TABLE public.bales
  ADD COLUMN IF NOT EXISTS organization_id uuid;

ALTER TABLE public.bales
  ADD CONSTRAINT bales_organization_id_fkey 
  FOREIGN KEY (organization_id) REFERENCES public.organizations(id);

-- Deals
ALTER TABLE public.deals
  ADD COLUMN IF NOT EXISTS organization_id uuid;

ALTER TABLE public.deals
  ADD CONSTRAINT deals_organization_id_fkey 
  FOREIGN KEY (organization_id) REFERENCES public.organizations(id);

-- Deal Lines
ALTER TABLE public.deal_lines
  ADD COLUMN IF NOT EXISTS organization_id uuid;

ALTER TABLE public.deal_lines
  ADD CONSTRAINT deal_lines_organization_id_fkey 
  FOREIGN KEY (organization_id) REFERENCES public.organizations(id);

-- Shipments
ALTER TABLE public.shipments
  ADD COLUMN IF NOT EXISTS organization_id uuid;

ALTER TABLE public.shipments
  ADD CONSTRAINT shipments_organization_id_fkey 
  FOREIGN KEY (organization_id) REFERENCES public.organizations(id);

-- Shipment Lines
ALTER TABLE public.shipment_lines
  ADD COLUMN IF NOT EXISTS organization_id uuid;

ALTER TABLE public.shipment_lines
  ADD CONSTRAINT shipment_lines_organization_id_fkey 
  FOREIGN KEY (organization_id) REFERENCES public.organizations(id);

-- Sales Orders
ALTER TABLE public.sales_orders
  ADD COLUMN IF NOT EXISTS organization_id uuid;

ALTER TABLE public.sales_orders
  ADD CONSTRAINT sales_orders_organization_id_fkey 
  FOREIGN KEY (organization_id) REFERENCES public.organizations(id);

-- Sales Order Lines
ALTER TABLE public.sales_order_lines
  ADD COLUMN IF NOT EXISTS organization_id uuid;

ALTER TABLE public.sales_order_lines
  ADD CONSTRAINT sales_order_lines_organization_id_fkey 
  FOREIGN KEY (organization_id) REFERENCES public.organizations(id);

-- Bills
ALTER TABLE public.bills
  ADD COLUMN IF NOT EXISTS organization_id uuid;

ALTER TABLE public.bills
  ADD CONSTRAINT bills_organization_id_fkey 
  FOREIGN KEY (organization_id) REFERENCES public.organizations(id);

-- Contacts
ALTER TABLE public.contacts
  ADD COLUMN IF NOT EXISTS organization_id uuid;

ALTER TABLE public.contacts
  ADD CONSTRAINT contacts_organization_id_fkey 
  FOREIGN KEY (organization_id) REFERENCES public.organizations(id);

-- Inventory Movements
ALTER TABLE public.inventory_movements
  ADD COLUMN IF NOT EXISTS organization_id uuid;

ALTER TABLE public.inventory_movements
  ADD CONSTRAINT inventory_movements_organization_id_fkey 
  FOREIGN KEY (organization_id) REFERENCES public.organizations(id);

-- SKU Price Reference
ALTER TABLE public.sku_price_reference
  ADD COLUMN IF NOT EXISTS organization_id uuid;

ALTER TABLE public.sku_price_reference
  ADD CONSTRAINT sku_price_reference_organization_id_fkey 
  FOREIGN KEY (organization_id) REFERENCES public.organizations(id);

-- Activity Logs
ALTER TABLE public.activity_logs
  ADD COLUMN IF NOT EXISTS organization_id uuid;

ALTER TABLE public.activity_logs
  ADD CONSTRAINT activity_logs_organization_id_fkey 
  FOREIGN KEY (organization_id) REFERENCES public.organizations(id);

-- Update all existing records to use default organization
DO $$
DECLARE
  default_org_id uuid;
BEGIN
  SELECT id INTO default_org_id FROM public.organizations WHERE code = 'DEFAULT' LIMIT 1;
  
  UPDATE public.containers SET organization_id = default_org_id WHERE organization_id IS NULL;
  UPDATE public.container_sku_lots SET organization_id = default_org_id WHERE organization_id IS NULL;
  UPDATE public.bales SET organization_id = default_org_id WHERE organization_id IS NULL;
  UPDATE public.deals SET organization_id = default_org_id WHERE organization_id IS NULL;
  UPDATE public.deal_lines SET organization_id = default_org_id WHERE organization_id IS NULL;
  UPDATE public.shipments SET organization_id = default_org_id WHERE organization_id IS NULL;
  UPDATE public.shipment_lines SET organization_id = default_org_id WHERE organization_id IS NULL;
  UPDATE public.sales_orders SET organization_id = default_org_id WHERE organization_id IS NULL;
  UPDATE public.sales_order_lines SET organization_id = default_org_id WHERE organization_id IS NULL;
  UPDATE public.bills SET organization_id = default_org_id WHERE organization_id IS NULL;
  UPDATE public.contacts SET organization_id = default_org_id WHERE organization_id IS NULL;
  UPDATE public.inventory_movements SET organization_id = default_org_id WHERE organization_id IS NULL;
  UPDATE public.sku_price_reference SET organization_id = default_org_id WHERE organization_id IS NULL;
  UPDATE public.activity_logs SET organization_id = default_org_id WHERE organization_id IS NULL;
END $$;

-- Make organization_id NOT NULL for all tables
ALTER TABLE public.containers ALTER COLUMN organization_id SET NOT NULL;
ALTER TABLE public.container_sku_lots ALTER COLUMN organization_id SET NOT NULL;
ALTER TABLE public.bales ALTER COLUMN organization_id SET NOT NULL;
ALTER TABLE public.deals ALTER COLUMN organization_id SET NOT NULL;
ALTER TABLE public.deal_lines ALTER COLUMN organization_id SET NOT NULL;
ALTER TABLE public.shipments ALTER COLUMN organization_id SET NOT NULL;
ALTER TABLE public.shipment_lines ALTER COLUMN organization_id SET NOT NULL;
ALTER TABLE public.sales_orders ALTER COLUMN organization_id SET NOT NULL;
ALTER TABLE public.sales_order_lines ALTER COLUMN organization_id SET NOT NULL;
ALTER TABLE public.bills ALTER COLUMN organization_id SET NOT NULL;
ALTER TABLE public.contacts ALTER COLUMN organization_id SET NOT NULL;
ALTER TABLE public.inventory_movements ALTER COLUMN organization_id SET NOT NULL;
ALTER TABLE public.sku_price_reference ALTER COLUMN organization_id SET NOT NULL;
ALTER TABLE public.activity_logs ALTER COLUMN organization_id SET NOT NULL;

-- ============================================================================
-- NOTES
-- ============================================================================
-- 
-- This migration adds multi-tenancy support:
-- 1. Organizations table for tenant management
-- 2. organization_id added to all tables that need tenant isolation
-- 3. super_administrator role added to user_role enum
-- 4. RLS policies updated to enforce organization isolation
-- 5. Super admins can see all organizations, regular users only their own
--
-- Next steps:
-- - Update backend routes to filter by organization_id
-- - Update frontend to handle organization context
-- - Add organization selection UI for super admins
-- - Update RLS policies for all tables to filter by organization_id
--   (This should be done in a follow-up migration or by updating 003_setup_rls_policies.sql)
--

