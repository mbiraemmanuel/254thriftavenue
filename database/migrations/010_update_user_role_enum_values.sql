-- Migration: Update RLS Policies and Functions for New User Role Enum Values
-- This migration updates all RLS policies and helper functions to use the new enum values:
-- 'admin' -> 'Administrator'
-- 'manager' -> 'Manager'
-- 'warehouse_staff' -> 'Warehouse Staff'
-- 'accountant' -> 'Accountant'
-- 'viewer' -> 'Viewer'
-- 'super_administrator' -> 'Super Administrator'

-- ============================================================================
-- STEP 1: Update Helper Functions
-- ============================================================================

-- Update is_admin function to use new enum value
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role::text = 'Administrator'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Update is_super_admin function to use new enum value
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role::text = 'Super Administrator'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Note: has_role function doesn't need updating as it accepts text[] parameter
-- The policies that call it need to be updated with new values

-- ============================================================================
-- STEP 2: Update RLS Policies - Companies
-- ============================================================================

-- Drop and recreate company policies with new role values
DROP POLICY IF EXISTS "Authorized users can manage companies" ON public.companies;
CREATE POLICY "Authorized users can manage companies"
ON public.companies FOR UPDATE
USING (
  public.has_role(ARRAY['Administrator', 'Manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

DROP POLICY IF EXISTS "Authorized users can delete companies" ON public.companies;
CREATE POLICY "Authorized users can delete companies"
ON public.companies FOR DELETE
USING (
  public.has_role(ARRAY['Administrator', 'Manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- ============================================================================
-- STEP 3: Update RLS Policies - Containers
-- ============================================================================

DROP POLICY IF EXISTS "Authorized users can manage containers" ON public.containers;
CREATE POLICY "Authorized users can manage containers"
ON public.containers FOR UPDATE
USING (
  public.has_role(ARRAY['Administrator', 'Manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

DROP POLICY IF EXISTS "Authorized users can delete containers" ON public.containers;
CREATE POLICY "Authorized users can delete containers"
ON public.containers FOR DELETE
USING (
  public.has_role(ARRAY['Administrator', 'Manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- ============================================================================
-- STEP 4: Update RLS Policies - Container SKU Lots
-- ============================================================================

DROP POLICY IF EXISTS "Authorized users can manage container lots" ON public.container_sku_lots;
CREATE POLICY "Authorized users can manage container lots"
ON public.container_sku_lots FOR UPDATE
USING (
  public.has_role(ARRAY['Administrator', 'Manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

DROP POLICY IF EXISTS "Authorized users can delete container lots" ON public.container_sku_lots;
CREATE POLICY "Authorized users can delete container lots"
ON public.container_sku_lots FOR DELETE
USING (
  public.has_role(ARRAY['Administrator', 'Manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- ============================================================================
-- STEP 5: Update RLS Policies - Bales
-- ============================================================================

DROP POLICY IF EXISTS "Authorized users can manage bales" ON public.bales;
CREATE POLICY "Authorized users can manage bales"
ON public.bales FOR UPDATE
USING (
  public.has_role(ARRAY['Administrator', 'Manager', 'Warehouse Staff'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

DROP POLICY IF EXISTS "Authorized users can delete bales" ON public.bales;
CREATE POLICY "Authorized users can delete bales"
ON public.bales FOR DELETE
USING (
  public.has_role(ARRAY['Administrator', 'Manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- ============================================================================
-- STEP 6: Update RLS Policies - Sales Orders
-- ============================================================================

DROP POLICY IF EXISTS "Authorized users can manage sales orders" ON public.sales_orders;
CREATE POLICY "Authorized users can manage sales orders"
ON public.sales_orders FOR UPDATE
USING (
  public.has_role(ARRAY['Administrator', 'Manager', 'Warehouse Staff'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

DROP POLICY IF EXISTS "Authorized users can delete sales orders" ON public.sales_orders;
CREATE POLICY "Authorized users can delete sales orders"
ON public.sales_orders FOR DELETE
USING (
  public.has_role(ARRAY['Administrator', 'Manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- ============================================================================
-- STEP 7: Update RLS Policies - Sales Order Lines
-- ============================================================================

DROP POLICY IF EXISTS "Authorized users can manage sales order lines" ON public.sales_order_lines;
CREATE POLICY "Authorized users can manage sales order lines"
ON public.sales_order_lines FOR UPDATE
USING (
  public.has_role(ARRAY['Administrator', 'Manager', 'Warehouse Staff', 'Accountant'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

DROP POLICY IF EXISTS "Authorized users can delete sales order lines" ON public.sales_order_lines;
CREATE POLICY "Authorized users can delete sales order lines"
ON public.sales_order_lines FOR DELETE
USING (
  public.has_role(ARRAY['Administrator', 'Manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- ============================================================================
-- STEP 8: Update RLS Policies - Bills
-- ============================================================================

DROP POLICY IF EXISTS "Authorized users can manage bills" ON public.bills;
CREATE POLICY "Authorized users can manage bills"
ON public.bills FOR UPDATE
USING (
  public.has_role(ARRAY['Administrator', 'Manager', 'Accountant'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

DROP POLICY IF EXISTS "Authorized users can delete bills" ON public.bills;
CREATE POLICY "Authorized users can delete bills"
ON public.bills FOR DELETE
USING (
  public.has_role(ARRAY['Administrator', 'Manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- ============================================================================
-- STEP 9: Update RLS Policies - Shipments
-- ============================================================================

DROP POLICY IF EXISTS "Authorized users can manage shipments" ON public.shipments;
CREATE POLICY "Authorized users can manage shipments"
ON public.shipments FOR UPDATE
USING (
  public.has_role(ARRAY['Administrator', 'Manager', 'Warehouse Staff'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

DROP POLICY IF EXISTS "Authorized users can delete shipments" ON public.shipments;
CREATE POLICY "Authorized users can delete shipments"
ON public.shipments FOR DELETE
USING (
  public.has_role(ARRAY['Administrator', 'Manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- ============================================================================
-- STEP 10: Update RLS Policies - Shipment Lines
-- ============================================================================

DROP POLICY IF EXISTS "Authorized users can manage shipment lines" ON public.shipment_lines;
CREATE POLICY "Authorized users can manage shipment lines"
ON public.shipment_lines FOR UPDATE
USING (
  public.has_role(ARRAY['Administrator', 'Manager', 'Warehouse Staff'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

DROP POLICY IF EXISTS "Authorized users can delete shipment lines" ON public.shipment_lines;
CREATE POLICY "Authorized users can delete shipment lines"
ON public.shipment_lines FOR DELETE
USING (
  public.has_role(ARRAY['Administrator', 'Manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- ============================================================================
-- STEP 11: Update RLS Policies - Deals
-- ============================================================================

DROP POLICY IF EXISTS "Authorized users can manage deals" ON public.deals;
CREATE POLICY "Authorized users can manage deals"
ON public.deals FOR UPDATE
USING (
  public.has_role(ARRAY['Administrator', 'Manager', 'Accountant'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

DROP POLICY IF EXISTS "Authorized users can delete deals" ON public.deals;
CREATE POLICY "Authorized users can delete deals"
ON public.deals FOR DELETE
USING (
  public.has_role(ARRAY['Administrator', 'Manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- ============================================================================
-- STEP 12: Update RLS Policies - Deal Lines
-- ============================================================================

DROP POLICY IF EXISTS "Authorized users can manage deal lines" ON public.deal_lines;
CREATE POLICY "Authorized users can manage deal lines"
ON public.deal_lines FOR UPDATE
USING (
  public.has_role(ARRAY['Administrator', 'Manager', 'Warehouse Staff', 'Accountant'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

DROP POLICY IF EXISTS "Authorized users can delete deal lines" ON public.deal_lines;
CREATE POLICY "Authorized users can delete deal lines"
ON public.deal_lines FOR DELETE
USING (
  public.has_role(ARRAY['Administrator', 'Manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- ============================================================================
-- STEP 13: Update RLS Policies - Warehouses
-- ============================================================================

DROP POLICY IF EXISTS "Authorized users can manage warehouses" ON public.warehouses;
CREATE POLICY "Authorized users can manage warehouses"
ON public.warehouses FOR UPDATE
USING (
  public.has_role(ARRAY['Administrator', 'Manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

DROP POLICY IF EXISTS "Authorized users can delete warehouses" ON public.warehouses;
CREATE POLICY "Authorized users can delete warehouses"
ON public.warehouses FOR DELETE
USING (
  public.has_role(ARRAY['Administrator', 'Manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- ============================================================================
-- STEP 14: Update RLS Policies - SKUs
-- ============================================================================

DROP POLICY IF EXISTS "Authorized users can manage skus" ON public.skus;
CREATE POLICY "Authorized users can manage skus"
ON public.skus FOR UPDATE
USING (
  public.has_role(ARRAY['Administrator', 'Manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

DROP POLICY IF EXISTS "Authorized users can delete skus" ON public.skus;
CREATE POLICY "Authorized users can delete skus"
ON public.skus FOR DELETE
USING (
  public.has_role(ARRAY['Administrator', 'Manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

