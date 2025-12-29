-- Migration: Update RLS Policies for Multi-Tenancy
-- This migration updates existing RLS policies to include organization filtering
-- Super admins can see all organizations, regular users only their own

-- ============================================================================
-- HELPER: Function to check organization access in RLS policies
-- ============================================================================

-- This function is already created in 006_add_multitenancy.sql
-- It returns true if user is super_admin OR user's organization matches

-- ============================================================================
-- UPDATE POLICIES FOR TABLES WITH organization_id
-- ============================================================================

-- ============================================================================
-- COMPANIES TABLE
-- ============================================================================

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view companies in their test mode" ON public.companies;
DROP POLICY IF EXISTS "Admins and managers can manage companies" ON public.companies;

-- Users can view companies in their test mode AND organization
CREATE POLICY "Users can view companies in their test mode and organization"
ON public.companies FOR SELECT
USING (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- Users can insert companies in their test mode AND organization
CREATE POLICY "Users can insert companies in their test mode and organization"
ON public.companies FOR INSERT
WITH CHECK (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- Admins and managers can update/delete companies in their organization
CREATE POLICY "Authorized users can manage companies"
ON public.companies FOR UPDATE
USING (
  public.has_role(ARRAY['admin', 'manager'])
  AND (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND (
      public.is_super_admin()
      OR organization_id = public.get_user_organization_id()
    )
  )
)
WITH CHECK (
  public.has_role(ARRAY['admin', 'manager'])
  AND (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND (
      public.is_super_admin()
      OR organization_id = public.get_user_organization_id()
    )
  )
);

CREATE POLICY "Admins can delete companies"
ON public.companies FOR DELETE
USING (
  public.has_role(ARRAY['admin', 'manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- ============================================================================
-- CONTACTS TABLE
-- ============================================================================

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view contacts in their test mode" ON public.contacts;
DROP POLICY IF EXISTS "Admins and managers can manage contacts" ON public.contacts;

-- Users can view contacts in their test mode AND organization
CREATE POLICY "Users can view contacts in their test mode and organization"
ON public.contacts FOR SELECT
USING (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- Users can insert contacts in their test mode AND organization
CREATE POLICY "Users can insert contacts in their test mode and organization"
ON public.contacts FOR INSERT
WITH CHECK (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- Admins and managers can update/delete contacts in their organization
CREATE POLICY "Authorized users can manage contacts"
ON public.contacts FOR UPDATE
USING (
  public.has_role(ARRAY['admin', 'manager'])
  AND (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND (
      public.is_super_admin()
      OR organization_id = public.get_user_organization_id()
    )
  )
)
WITH CHECK (
  public.has_role(ARRAY['admin', 'manager'])
  AND (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND (
      public.is_super_admin()
      OR organization_id = public.get_user_organization_id()
    )
  )
);

CREATE POLICY "Admins can delete contacts"
ON public.contacts FOR DELETE
USING (
  public.has_role(ARRAY['admin', 'manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- ============================================================================
-- WAREHOUSES TABLE
-- ============================================================================

-- Drop existing policies
DROP POLICY IF EXISTS "Authenticated users can view warehouses" ON public.warehouses;
DROP POLICY IF EXISTS "Admins and managers can manage warehouses" ON public.warehouses;

-- Users can view warehouses in their organization
CREATE POLICY "Users can view warehouses in their organization"
ON public.warehouses FOR SELECT
USING (
  public.is_super_admin()
  OR organization_id = public.get_user_organization_id()
);

-- Admins and managers can manage warehouses in their organization
CREATE POLICY "Admins and managers can manage warehouses"
ON public.warehouses FOR ALL
USING (
  public.has_role(ARRAY['admin', 'manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
)
WITH CHECK (
  public.has_role(ARRAY['admin', 'manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- ============================================================================
-- SKUS TABLE
-- ============================================================================

-- Drop existing policies
DROP POLICY IF EXISTS "Authenticated users can view SKUs" ON public.skus;
DROP POLICY IF EXISTS "Authorized roles can view SKUs" ON public.skus;
DROP POLICY IF EXISTS "Admins and managers can manage SKUs" ON public.skus;

-- Users can view SKUs in their organization
CREATE POLICY "Users can view SKUs in their organization"
ON public.skus FOR SELECT
USING (
  public.is_super_admin()
  OR organization_id = public.get_user_organization_id()
);

-- Admins and managers can manage SKUs in their organization
CREATE POLICY "Admins and managers can manage SKUs"
ON public.skus FOR ALL
USING (
  public.has_role(ARRAY['admin', 'manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
)
WITH CHECK (
  public.has_role(ARRAY['admin', 'manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- ============================================================================
-- CONTAINERS TABLE
-- ============================================================================

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view containers in their test mode" ON public.containers;
DROP POLICY IF EXISTS "Admins and managers can manage containers" ON public.containers;

-- Users can view containers in their test mode AND organization
CREATE POLICY "Users can view containers in their test mode and organization"
ON public.containers FOR SELECT
USING (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- Users can insert containers in their test mode AND organization
CREATE POLICY "Users can insert containers in their test mode and organization"
ON public.containers FOR INSERT
WITH CHECK (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- Admins, managers, and warehouse_staff can update/delete containers in their organization
CREATE POLICY "Authorized users can manage containers"
ON public.containers FOR UPDATE
USING (
  public.has_role(ARRAY['admin', 'manager', 'warehouse_staff'])
  AND (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND (
      public.is_super_admin()
      OR organization_id = public.get_user_organization_id()
    )
  )
)
WITH CHECK (
  public.has_role(ARRAY['admin', 'manager', 'warehouse_staff'])
  AND (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND (
      public.is_super_admin()
      OR organization_id = public.get_user_organization_id()
    )
  )
);

CREATE POLICY "Admins can delete containers"
ON public.containers FOR DELETE
USING (
  public.has_role(ARRAY['admin', 'manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- ============================================================================
-- CONTAINER SKU LOTS TABLE
-- ============================================================================

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view container lots in their test mode" ON public.container_sku_lots;
DROP POLICY IF EXISTS "Admins and managers can manage container lots" ON public.container_sku_lots;

-- Users can view container lots in their test mode AND organization
CREATE POLICY "Users can view container lots in their test mode and organization"
ON public.container_sku_lots FOR SELECT
USING (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- Users can insert container lots in their test mode AND organization
CREATE POLICY "Users can insert container lots in their test mode and organization"
ON public.container_sku_lots FOR INSERT
WITH CHECK (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- Admins, managers, and warehouse_staff can update/delete container lots in their organization
CREATE POLICY "Authorized users can manage container lots"
ON public.container_sku_lots FOR UPDATE
USING (
  public.has_role(ARRAY['admin', 'manager', 'warehouse_staff'])
  AND (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND (
      public.is_super_admin()
      OR organization_id = public.get_user_organization_id()
    )
  )
)
WITH CHECK (
  public.has_role(ARRAY['admin', 'manager', 'warehouse_staff'])
  AND (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND (
      public.is_super_admin()
      OR organization_id = public.get_user_organization_id()
    )
  )
);

CREATE POLICY "Admins can delete container lots"
ON public.container_sku_lots FOR DELETE
USING (
  public.has_role(ARRAY['admin', 'manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- ============================================================================
-- BALES TABLE
-- ============================================================================

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view bales in their test mode" ON public.bales;
DROP POLICY IF EXISTS "Admins and managers can manage bales" ON public.bales;

-- Users can view bales in their test mode AND organization
CREATE POLICY "Users can view bales in their test mode and organization"
ON public.bales FOR SELECT
USING (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- Users can insert bales in their test mode AND organization
CREATE POLICY "Users can insert bales in their test mode and organization"
ON public.bales FOR INSERT
WITH CHECK (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- Admins, managers, and warehouse_staff can update/delete bales in their organization
CREATE POLICY "Authorized users can manage bales"
ON public.bales FOR UPDATE
USING (
  public.has_role(ARRAY['admin', 'manager', 'warehouse_staff'])
  AND (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND (
      public.is_super_admin()
      OR organization_id = public.get_user_organization_id()
    )
  )
)
WITH CHECK (
  public.has_role(ARRAY['admin', 'manager', 'warehouse_staff'])
  AND (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND (
      public.is_super_admin()
      OR organization_id = public.get_user_organization_id()
    )
  )
);

CREATE POLICY "Admins can delete bales"
ON public.bales FOR DELETE
USING (
  public.has_role(ARRAY['admin', 'manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- ============================================================================
-- DEALS TABLE
-- ============================================================================

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view deals in their test mode" ON public.deals;
DROP POLICY IF EXISTS "Admins and managers can manage deals" ON public.deals;

-- Users can view deals in their test mode AND organization
CREATE POLICY "Users can view deals in their test mode and organization"
ON public.deals FOR SELECT
USING (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- Users can insert deals in their test mode AND organization
CREATE POLICY "Users can insert deals in their test mode and organization"
ON public.deals FOR INSERT
WITH CHECK (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- Admins, managers, and accountants can update/delete deals in their organization
CREATE POLICY "Authorized users can manage deals"
ON public.deals FOR UPDATE
USING (
  public.has_role(ARRAY['admin', 'manager', 'accountant'])
  AND (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND (
      public.is_super_admin()
      OR organization_id = public.get_user_organization_id()
    )
  )
)
WITH CHECK (
  public.has_role(ARRAY['admin', 'manager', 'accountant'])
  AND (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND (
      public.is_super_admin()
      OR organization_id = public.get_user_organization_id()
    )
  )
);

CREATE POLICY "Admins can delete deals"
ON public.deals FOR DELETE
USING (
  public.has_role(ARRAY['admin', 'manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- ============================================================================
-- DEAL LINES TABLE
-- ============================================================================

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view deal lines in their test mode" ON public.deal_lines;
DROP POLICY IF EXISTS "Admins and managers can manage deal lines" ON public.deal_lines;

-- Users can view deal lines in their test mode AND organization
CREATE POLICY "Users can view deal lines in their test mode and organization"
ON public.deal_lines FOR SELECT
USING (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- Users can insert deal lines in their test mode AND organization
CREATE POLICY "Users can insert deal lines in their test mode and organization"
ON public.deal_lines FOR INSERT
WITH CHECK (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- Admins, managers, and accountants can update/delete deal lines in their organization
CREATE POLICY "Authorized users can manage deal lines"
ON public.deal_lines FOR UPDATE
USING (
  public.has_role(ARRAY['admin', 'manager', 'accountant'])
  AND (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND (
      public.is_super_admin()
      OR organization_id = public.get_user_organization_id()
    )
  )
)
WITH CHECK (
  public.has_role(ARRAY['admin', 'manager', 'accountant'])
  AND (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND (
      public.is_super_admin()
      OR organization_id = public.get_user_organization_id()
    )
  )
);

CREATE POLICY "Admins can delete deal lines"
ON public.deal_lines FOR DELETE
USING (
  public.has_role(ARRAY['admin', 'manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- ============================================================================
-- SHIPMENTS TABLE
-- ============================================================================

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view shipments in their test mode" ON public.shipments;
DROP POLICY IF EXISTS "Admins and managers can manage shipments" ON public.shipments;

-- Users can view shipments in their test mode AND organization
CREATE POLICY "Users can view shipments in their test mode and organization"
ON public.shipments FOR SELECT
USING (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- Users can insert shipments in their test mode AND organization
CREATE POLICY "Users can insert shipments in their test mode and organization"
ON public.shipments FOR INSERT
WITH CHECK (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- Admins, managers, and warehouse_staff can update/delete shipments in their organization
CREATE POLICY "Authorized users can manage shipments"
ON public.shipments FOR UPDATE
USING (
  public.has_role(ARRAY['admin', 'manager', 'warehouse_staff'])
  AND (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND (
      public.is_super_admin()
      OR organization_id = public.get_user_organization_id()
    )
  )
)
WITH CHECK (
  public.has_role(ARRAY['admin', 'manager', 'warehouse_staff'])
  AND (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND (
      public.is_super_admin()
      OR organization_id = public.get_user_organization_id()
    )
  )
);

CREATE POLICY "Admins can delete shipments"
ON public.shipments FOR DELETE
USING (
  public.has_role(ARRAY['admin', 'manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- ============================================================================
-- SHIPMENT LINES TABLE
-- ============================================================================

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view shipment lines in their test mode" ON public.shipment_lines;
DROP POLICY IF EXISTS "Admins and managers can manage shipment lines" ON public.shipment_lines;

-- Users can view shipment lines in their test mode AND organization
CREATE POLICY "Users can view shipment lines in their test mode and organization"
ON public.shipment_lines FOR SELECT
USING (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- Users can insert shipment lines in their test mode AND organization
CREATE POLICY "Users can insert shipment lines in their test mode and organization"
ON public.shipment_lines FOR INSERT
WITH CHECK (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- Admins, managers, and warehouse_staff can update/delete shipment lines in their organization
CREATE POLICY "Authorized users can manage shipment lines"
ON public.shipment_lines FOR UPDATE
USING (
  public.has_role(ARRAY['admin', 'manager', 'warehouse_staff'])
  AND (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND (
      public.is_super_admin()
      OR organization_id = public.get_user_organization_id()
    )
  )
)
WITH CHECK (
  public.has_role(ARRAY['admin', 'manager', 'warehouse_staff'])
  AND (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND (
      public.is_super_admin()
      OR organization_id = public.get_user_organization_id()
    )
  )
);

CREATE POLICY "Admins can delete shipment lines"
ON public.shipment_lines FOR DELETE
USING (
  public.has_role(ARRAY['admin', 'manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- ============================================================================
-- SALES ORDERS TABLE
-- ============================================================================

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view sales orders in their test mode" ON public.sales_orders;
DROP POLICY IF EXISTS "Admins and managers can manage sales orders" ON public.sales_orders;

-- Users can view sales orders in their test mode AND organization
CREATE POLICY "Users can view sales orders in their test mode and organization"
ON public.sales_orders FOR SELECT
USING (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- Users can insert sales orders in their test mode AND organization
CREATE POLICY "Users can insert sales orders in their test mode and organization"
ON public.sales_orders FOR INSERT
WITH CHECK (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- Admins, managers, warehouse_staff, and accountants can update/delete sales orders in their organization
CREATE POLICY "Authorized users can manage sales orders"
ON public.sales_orders FOR UPDATE
USING (
  public.has_role(ARRAY['admin', 'manager', 'warehouse_staff', 'accountant'])
  AND (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND (
      public.is_super_admin()
      OR organization_id = public.get_user_organization_id()
    )
  )
)
WITH CHECK (
  public.has_role(ARRAY['admin', 'manager', 'warehouse_staff', 'accountant'])
  AND (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND (
      public.is_super_admin()
      OR organization_id = public.get_user_organization_id()
    )
  )
);

CREATE POLICY "Admins can delete sales orders"
ON public.sales_orders FOR DELETE
USING (
  public.has_role(ARRAY['admin', 'manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- ============================================================================
-- SALES ORDER LINES TABLE
-- ============================================================================

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view sales order lines in their test mode" ON public.sales_order_lines;
DROP POLICY IF EXISTS "Admins and managers can manage sales order lines" ON public.sales_order_lines;

-- Users can view sales order lines in their test mode AND organization
CREATE POLICY "Users can view sales order lines in their test mode and organization"
ON public.sales_order_lines FOR SELECT
USING (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- Users can insert sales order lines in their test mode AND organization
CREATE POLICY "Users can insert sales order lines in their test mode and organization"
ON public.sales_order_lines FOR INSERT
WITH CHECK (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- Admins, managers, warehouse_staff, and accountants can update/delete sales order lines in their organization
CREATE POLICY "Authorized users can manage sales order lines"
ON public.sales_order_lines FOR UPDATE
USING (
  public.has_role(ARRAY['admin', 'manager', 'warehouse_staff', 'accountant'])
  AND (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND (
      public.is_super_admin()
      OR organization_id = public.get_user_organization_id()
    )
  )
)
WITH CHECK (
  public.has_role(ARRAY['admin', 'manager', 'warehouse_staff', 'accountant'])
  AND (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND (
      public.is_super_admin()
      OR organization_id = public.get_user_organization_id()
    )
  )
);

CREATE POLICY "Admins can delete sales order lines"
ON public.sales_order_lines FOR DELETE
USING (
  public.has_role(ARRAY['admin', 'manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- ============================================================================
-- BILLS TABLE
-- ============================================================================

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view bills in their test mode" ON public.bills;
DROP POLICY IF EXISTS "Admins and managers can manage bills" ON public.bills;

-- Users can view bills in their test mode AND organization
CREATE POLICY "Users can view bills in their test mode and organization"
ON public.bills FOR SELECT
USING (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- Users can insert bills in their test mode AND organization
CREATE POLICY "Users can insert bills in their test mode and organization"
ON public.bills FOR INSERT
WITH CHECK (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- Admins, managers, and accountants can update/delete bills in their organization
CREATE POLICY "Authorized users can manage bills"
ON public.bills FOR UPDATE
USING (
  public.has_role(ARRAY['admin', 'manager', 'accountant'])
  AND (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND (
      public.is_super_admin()
      OR organization_id = public.get_user_organization_id()
    )
  )
)
WITH CHECK (
  public.has_role(ARRAY['admin', 'manager', 'accountant'])
  AND (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND (
      public.is_super_admin()
      OR organization_id = public.get_user_organization_id()
    )
  )
);

CREATE POLICY "Admins can delete bills"
ON public.bills FOR DELETE
USING (
  public.has_role(ARRAY['admin', 'manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- ============================================================================
-- INVENTORY MOVEMENTS TABLE
-- ============================================================================

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view inventory movements in their test mode" ON public.inventory_movements;
DROP POLICY IF EXISTS "Admins and managers can manage inventory movements" ON public.inventory_movements;

-- Users can view inventory movements in their test mode AND organization
CREATE POLICY "Users can view inventory movements in their test mode and organization"
ON public.inventory_movements FOR SELECT
USING (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- Users can insert inventory movements in their test mode AND organization
CREATE POLICY "Users can insert inventory movements in their test mode and organization"
ON public.inventory_movements FOR INSERT
WITH CHECK (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- Admins, managers, and warehouse_staff can update/delete inventory movements in their organization
CREATE POLICY "Authorized users can manage inventory movements"
ON public.inventory_movements FOR UPDATE
USING (
  public.has_role(ARRAY['admin', 'manager', 'warehouse_staff'])
  AND (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND (
      public.is_super_admin()
      OR organization_id = public.get_user_organization_id()
    )
  )
)
WITH CHECK (
  public.has_role(ARRAY['admin', 'manager', 'warehouse_staff'])
  AND (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND (
      public.is_super_admin()
      OR organization_id = public.get_user_organization_id()
    )
  )
);

CREATE POLICY "Admins can delete inventory movements"
ON public.inventory_movements FOR DELETE
USING (
  public.has_role(ARRAY['admin', 'manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- ============================================================================
-- SKU PRICE REFERENCE TABLE
-- ============================================================================

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view SKU price reference in their test mode" ON public.sku_price_reference;
DROP POLICY IF EXISTS "Admins and managers can manage SKU price reference" ON public.sku_price_reference;

-- Users can view SKU price reference in their organization
CREATE POLICY "Users can view SKU price reference in their organization"
ON public.sku_price_reference FOR SELECT
USING (
  public.is_super_admin()
  OR organization_id = public.get_user_organization_id()
);

-- Admins and managers can manage SKU price reference in their organization
CREATE POLICY "Admins and managers can manage SKU price reference"
ON public.sku_price_reference FOR ALL
USING (
  public.has_role(ARRAY['admin', 'manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
)
WITH CHECK (
  public.has_role(ARRAY['admin', 'manager'])
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- ============================================================================
-- ACTIVITY LOGS TABLE
-- ============================================================================

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view activity logs in their test mode" ON public.activity_logs;
DROP POLICY IF EXISTS "Admins can view all activity logs" ON public.activity_logs;

-- Users can view activity logs in their test mode AND organization
CREATE POLICY "Users can view activity logs in their test mode and organization"
ON public.activity_logs FOR SELECT
USING (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
);

-- ============================================================================
-- NOTES
-- ============================================================================
-- 
-- This migration updates all RLS policies to include organization filtering:
-- - Super admins can see all organizations
-- - Regular users can only see their own organization's data
-- - Test mode isolation is still enforced alongside organization isolation
--
-- Note: daily_fx_rates and currencies tables remain global (no organization_id)
-- as they are reference data shared across all organizations
--

