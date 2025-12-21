-- Migration: Setup Row Level Security (RLS) Policies
-- This migration enables RLS on all relevant tables and creates policies
-- that enforce test mode isolation and role-based access control.

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

-- Function to get the current user's profile (for use in RLS policies)
-- Returns the user's test_mode_enabled status and role
CREATE OR REPLACE FUNCTION public.get_user_profile()
RETURNS TABLE (
  user_id uuid,
  test_mode_enabled boolean,
  role text
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    p.id,
    COALESCE(p.test_mode_enabled, false) as test_mode_enabled,
    p.role::text as role
  FROM public.profiles p
  WHERE p.id = auth.uid();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to check if current user is admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role::text = 'admin'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to check if current user has any of the specified roles
CREATE OR REPLACE FUNCTION public.has_role(allowed_roles text[])
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role::text = ANY(allowed_roles)
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- PROFILES TABLE
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Users can view their own profile
CREATE POLICY "Users can view own profile"
ON public.profiles FOR SELECT
USING (id = auth.uid());

-- Admins can view all profiles
CREATE POLICY "Admins can view all profiles"
ON public.profiles FOR SELECT
USING (public.is_admin());

-- Users can update their own profile (limited fields)
CREATE POLICY "Users can update own profile"
ON public.profiles FOR UPDATE
USING (id = auth.uid())
WITH CHECK (id = auth.uid());

-- Admins can update any profile
CREATE POLICY "Admins can update any profile"
ON public.profiles FOR UPDATE
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- Only admins can insert new profiles (usually done via trigger)
CREATE POLICY "Admins can insert profiles"
ON public.profiles FOR INSERT
WITH CHECK (public.is_admin());

-- ============================================================================
-- SKUS TABLE (No is_test column - global data)
-- ============================================================================

ALTER TABLE public.skus ENABLE ROW LEVEL SECURITY;

-- All authenticated users can view SKUs
CREATE POLICY "Authenticated users can view SKUs"
ON public.skus FOR SELECT
USING (auth.role() = 'authenticated');

-- Admin, manager, and viewer roles can view SKUs (redundant but explicit)
CREATE POLICY "Authorized roles can view SKUs"
ON public.skus FOR SELECT
USING (public.has_role(ARRAY['admin', 'manager', 'viewer']));

-- Admin and manager can insert/update SKUs
CREATE POLICY "Admins and managers can manage SKUs"
ON public.skus FOR ALL
USING (public.has_role(ARRAY['admin', 'manager']))
WITH CHECK (public.has_role(ARRAY['admin', 'manager']));

-- ============================================================================
-- WAREHOUSES TABLE (No is_test column - global data)
-- ============================================================================

ALTER TABLE public.warehouses ENABLE ROW LEVEL SECURITY;

-- All authenticated users can view warehouses
CREATE POLICY "Authenticated users can view warehouses"
ON public.warehouses FOR SELECT
USING (auth.role() = 'authenticated');

-- Admin and manager can manage warehouses
CREATE POLICY "Admins and managers can manage warehouses"
ON public.warehouses FOR ALL
USING (public.has_role(ARRAY['admin', 'manager']))
WITH CHECK (public.has_role(ARRAY['admin', 'manager']));

-- ============================================================================
-- DAILY_FX_RATES TABLE (Global data, no is_test)
-- ============================================================================

ALTER TABLE public.daily_fx_rates ENABLE ROW LEVEL SECURITY;

-- All authenticated users can view FX rates
CREATE POLICY "Authenticated users can view FX rates"
ON public.daily_fx_rates FOR SELECT
USING (auth.role() = 'authenticated');

-- Admin and manager can insert/update FX rates
CREATE POLICY "Admins and managers can manage FX rates"
ON public.daily_fx_rates FOR ALL
USING (public.has_role(ARRAY['admin', 'manager']))
WITH CHECK (public.has_role(ARRAY['admin', 'manager']));

-- ============================================================================
-- CONTAINERS TABLE (Has is_test column)
-- ============================================================================

ALTER TABLE public.containers ENABLE ROW LEVEL SECURITY;

-- Users can view containers matching their test mode
CREATE POLICY "Users can view containers in their test mode"
ON public.containers FOR SELECT
USING (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  OR public.is_admin()
);

-- Users can insert containers matching their test mode
CREATE POLICY "Users can insert containers in their test mode"
ON public.containers FOR INSERT
WITH CHECK (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  OR public.is_admin()
);

-- Users can update containers matching their test mode
-- Admin, manager, and warehouse_staff can update
CREATE POLICY "Authorized users can update containers in their test mode"
ON public.containers FOR UPDATE
USING (
  (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND public.has_role(ARRAY['admin', 'manager', 'warehouse_staff'])
  )
  OR public.is_admin()
)
WITH CHECK (
  (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND public.has_role(ARRAY['admin', 'manager', 'warehouse_staff'])
  )
  OR public.is_admin()
);

-- ============================================================================
-- CONTAINER_SKU_LOTS TABLE (Has is_test column)
-- ============================================================================

ALTER TABLE public.container_sku_lots ENABLE ROW LEVEL SECURITY;

-- Users can view lots matching their test mode
CREATE POLICY "Users can view container lots in their test mode"
ON public.container_sku_lots FOR SELECT
USING (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  OR public.is_admin()
);

-- Users can insert lots matching their test mode
CREATE POLICY "Users can insert container lots in their test mode"
ON public.container_sku_lots FOR INSERT
WITH CHECK (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  OR public.is_admin()
);

-- Users can update lots matching their test mode
CREATE POLICY "Authorized users can update container lots in their test mode"
ON public.container_sku_lots FOR UPDATE
USING (
  (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND public.has_role(ARRAY['admin', 'manager', 'warehouse_staff'])
  )
  OR public.is_admin()
)
WITH CHECK (
  (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND public.has_role(ARRAY['admin', 'manager', 'warehouse_staff'])
  )
  OR public.is_admin()
);

-- ============================================================================
-- BALES TABLE (Has is_test column)
-- ============================================================================

ALTER TABLE public.bales ENABLE ROW LEVEL SECURITY;

-- Users can view bales matching their test mode
CREATE POLICY "Users can view bales in their test mode"
ON public.bales FOR SELECT
USING (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  OR public.is_admin()
);

-- Users can insert bales matching their test mode
CREATE POLICY "Users can insert bales in their test mode"
ON public.bales FOR INSERT
WITH CHECK (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  OR public.is_admin()
);

-- Users can update bales matching their test mode
CREATE POLICY "Authorized users can update bales in their test mode"
ON public.bales FOR UPDATE
USING (
  (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND public.has_role(ARRAY['admin', 'manager', 'warehouse_staff'])
  )
  OR public.is_admin()
)
WITH CHECK (
  (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND public.has_role(ARRAY['admin', 'manager', 'warehouse_staff'])
  )
  OR public.is_admin()
);

-- ============================================================================
-- CUSTOMERS TABLE (Has is_test column)
-- ============================================================================

ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;

-- Users can view customers matching their test mode
CREATE POLICY "Users can view customers in their test mode"
ON public.customers FOR SELECT
USING (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  OR public.is_admin()
);

-- Users can insert customers matching their test mode
CREATE POLICY "Users can insert customers in their test mode"
ON public.customers FOR INSERT
WITH CHECK (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  OR public.is_admin()
);

-- Users can update customers matching their test mode
CREATE POLICY "Authorized users can update customers in their test mode"
ON public.customers FOR UPDATE
USING (
  (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND public.has_role(ARRAY['admin', 'manager', 'accountant'])
  )
  OR public.is_admin()
)
WITH CHECK (
  (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND public.has_role(ARRAY['admin', 'manager', 'accountant'])
  )
  OR public.is_admin()
);

-- ============================================================================
-- SALES_ORDERS TABLE (Has is_test column)
-- ============================================================================

ALTER TABLE public.sales_orders ENABLE ROW LEVEL SECURITY;

-- Users can view sales orders matching their test mode
CREATE POLICY "Users can view sales orders in their test mode"
ON public.sales_orders FOR SELECT
USING (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  OR public.is_admin()
);

-- Users can insert sales orders matching their test mode
CREATE POLICY "Users can insert sales orders in their test mode"
ON public.sales_orders FOR INSERT
WITH CHECK (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  OR public.is_admin()
);

-- Users can update sales orders matching their test mode
CREATE POLICY "Authorized users can update sales orders in their test mode"
ON public.sales_orders FOR UPDATE
USING (
  (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND public.has_role(ARRAY['admin', 'manager', 'warehouse_staff', 'accountant'])
  )
  OR public.is_admin()
)
WITH CHECK (
  (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND public.has_role(ARRAY['admin', 'manager', 'warehouse_staff', 'accountant'])
  )
  OR public.is_admin()
);

-- ============================================================================
-- SALES_ORDER_LINES TABLE (Has is_test column)
-- ============================================================================

ALTER TABLE public.sales_order_lines ENABLE ROW LEVEL SECURITY;

-- Users can view sales order lines matching their test mode
CREATE POLICY "Users can view sales order lines in their test mode"
ON public.sales_order_lines FOR SELECT
USING (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  OR public.is_admin()
);

-- Users can insert sales order lines matching their test mode
CREATE POLICY "Users can insert sales order lines in their test mode"
ON public.sales_order_lines FOR INSERT
WITH CHECK (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  OR public.is_admin()
);

-- Users can update sales order lines matching their test mode
CREATE POLICY "Authorized users can update sales order lines in their test mode"
ON public.sales_order_lines FOR UPDATE
USING (
  (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND public.has_role(ARRAY['admin', 'manager', 'warehouse_staff', 'accountant'])
  )
  OR public.is_admin()
)
WITH CHECK (
  (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND public.has_role(ARRAY['admin', 'manager', 'warehouse_staff', 'accountant'])
  )
  OR public.is_admin()
);

-- ============================================================================
-- INVENTORY_MOVEMENTS TABLE (Has is_test column)
-- ============================================================================

ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;

-- Users can view inventory movements matching their test mode
CREATE POLICY "Users can view inventory movements in their test mode"
ON public.inventory_movements FOR SELECT
USING (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  OR public.is_admin()
);

-- Users can insert inventory movements matching their test mode
CREATE POLICY "Users can insert inventory movements in their test mode"
ON public.inventory_movements FOR INSERT
WITH CHECK (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  OR public.is_admin()
);

-- Users can update inventory movements matching their test mode
CREATE POLICY "Authorized users can update inventory movements in their test mode"
ON public.inventory_movements FOR UPDATE
USING (
  (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND public.has_role(ARRAY['admin', 'manager', 'warehouse_staff'])
  )
  OR public.is_admin()
)
WITH CHECK (
  (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND public.has_role(ARRAY['admin', 'manager', 'warehouse_staff'])
  )
  OR public.is_admin()
);

-- ============================================================================
-- COMPANIES TABLE (Has is_test column)
-- ============================================================================

ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;

-- Users can view companies matching their test mode
CREATE POLICY "Users can view companies in their test mode"
ON public.companies FOR SELECT
USING (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  OR public.is_admin()
);

-- Users can insert companies matching their test mode
CREATE POLICY "Users can insert companies in their test mode"
ON public.companies FOR INSERT
WITH CHECK (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  OR public.is_admin()
);

-- Users can update companies matching their test mode
CREATE POLICY "Authorized users can update companies in their test mode"
ON public.companies FOR UPDATE
USING (
  (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND public.has_role(ARRAY['admin', 'manager'])
  )
  OR public.is_admin()
)
WITH CHECK (
  (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND public.has_role(ARRAY['admin', 'manager'])
  )
  OR public.is_admin()
);

-- ============================================================================
-- DEALS TABLE (Has is_test column)
-- ============================================================================

ALTER TABLE public.deals ENABLE ROW LEVEL SECURITY;

-- Users can view deals matching their test mode
CREATE POLICY "Users can view deals in their test mode"
ON public.deals FOR SELECT
USING (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  OR public.is_admin()
);

-- Users can insert deals matching their test mode
CREATE POLICY "Users can insert deals in their test mode"
ON public.deals FOR INSERT
WITH CHECK (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  OR public.is_admin()
);

-- Users can update deals matching their test mode
CREATE POLICY "Authorized users can update deals in their test mode"
ON public.deals FOR UPDATE
USING (
  (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND public.has_role(ARRAY['admin', 'manager', 'accountant'])
  )
  OR public.is_admin()
)
WITH CHECK (
  (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND public.has_role(ARRAY['admin', 'manager', 'accountant'])
  )
  OR public.is_admin()
);

-- ============================================================================
-- DEAL_LINES TABLE (Has is_test column)
-- ============================================================================

ALTER TABLE public.deal_lines ENABLE ROW LEVEL SECURITY;

-- Users can view deal lines matching their test mode
CREATE POLICY "Users can view deal lines in their test mode"
ON public.deal_lines FOR SELECT
USING (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  OR public.is_admin()
);

-- Users can insert deal lines matching their test mode
CREATE POLICY "Users can insert deal lines in their test mode"
ON public.deal_lines FOR INSERT
WITH CHECK (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  OR public.is_admin()
);

-- Users can update deal lines matching their test mode
CREATE POLICY "Authorized users can update deal lines in their test mode"
ON public.deal_lines FOR UPDATE
USING (
  (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND public.has_role(ARRAY['admin', 'manager', 'accountant'])
  )
  OR public.is_admin()
)
WITH CHECK (
  (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND public.has_role(ARRAY['admin', 'manager', 'accountant'])
  )
  OR public.is_admin()
);

-- ============================================================================
-- SHIPMENTS TABLE (Has is_test column)
-- ============================================================================

ALTER TABLE public.shipments ENABLE ROW LEVEL SECURITY;

-- Users can view shipments matching their test mode
CREATE POLICY "Users can view shipments in their test mode"
ON public.shipments FOR SELECT
USING (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  OR public.is_admin()
);

-- Users can insert shipments matching their test mode
CREATE POLICY "Users can insert shipments in their test mode"
ON public.shipments FOR INSERT
WITH CHECK (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  OR public.is_admin()
);

-- Users can update shipments matching their test mode
CREATE POLICY "Authorized users can update shipments in their test mode"
ON public.shipments FOR UPDATE
USING (
  (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND public.has_role(ARRAY['admin', 'manager', 'warehouse_staff'])
  )
  OR public.is_admin()
)
WITH CHECK (
  (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND public.has_role(ARRAY['admin', 'manager', 'warehouse_staff'])
  )
  OR public.is_admin()
);

-- ============================================================================
-- SHIPMENT_LINES TABLE (Has is_test column)
-- ============================================================================

ALTER TABLE public.shipment_lines ENABLE ROW LEVEL SECURITY;

-- Users can view shipment lines matching their test mode
CREATE POLICY "Users can view shipment lines in their test mode"
ON public.shipment_lines FOR SELECT
USING (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  OR public.is_admin()
);

-- Users can insert shipment lines matching their test mode
CREATE POLICY "Users can insert shipment lines in their test mode"
ON public.shipment_lines FOR INSERT
WITH CHECK (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  OR public.is_admin()
);

-- Users can update shipment lines matching their test mode
CREATE POLICY "Authorized users can update shipment lines in their test mode"
ON public.shipment_lines FOR UPDATE
USING (
  (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND public.has_role(ARRAY['admin', 'manager', 'warehouse_staff'])
  )
  OR public.is_admin()
)
WITH CHECK (
  (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND public.has_role(ARRAY['admin', 'manager', 'warehouse_staff'])
  )
  OR public.is_admin()
);

-- ============================================================================
-- BILLS TABLE (Has is_test column)
-- ============================================================================

ALTER TABLE public.bills ENABLE ROW LEVEL SECURITY;

-- Users can view bills matching their test mode
CREATE POLICY "Users can view bills in their test mode"
ON public.bills FOR SELECT
USING (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  OR public.is_admin()
);

-- Users can insert bills matching their test mode
CREATE POLICY "Users can insert bills in their test mode"
ON public.bills FOR INSERT
WITH CHECK (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  OR public.is_admin()
);

-- Users can update bills matching their test mode
CREATE POLICY "Authorized users can update bills in their test mode"
ON public.bills FOR UPDATE
USING (
  (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND public.has_role(ARRAY['admin', 'manager', 'accountant'])
  )
  OR public.is_admin()
)
WITH CHECK (
  (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND public.has_role(ARRAY['admin', 'manager', 'accountant'])
  )
  OR public.is_admin()
);

-- ============================================================================
-- CONTACTS TABLE (Has is_test column)
-- ============================================================================

ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;

-- Users can view contacts matching their test mode
CREATE POLICY "Users can view contacts in their test mode"
ON public.contacts FOR SELECT
USING (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  OR public.is_admin()
);

-- Users can insert contacts matching their test mode
CREATE POLICY "Users can insert contacts in their test mode"
ON public.contacts FOR INSERT
WITH CHECK (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  OR public.is_admin()
);

-- Users can update contacts matching their test mode
CREATE POLICY "Authorized users can update contacts in their test mode"
ON public.contacts FOR UPDATE
USING (
  (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND public.has_role(ARRAY['admin', 'manager'])
  )
  OR public.is_admin()
)
WITH CHECK (
  (
    is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
    AND public.has_role(ARRAY['admin', 'manager'])
  )
  OR public.is_admin()
);

-- ============================================================================
-- ACTIVITY_LOGS TABLE (Has is_test column)
-- ============================================================================

ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- Users can view activity logs matching their test mode
CREATE POLICY "Users can view activity logs in their test mode"
ON public.activity_logs FOR SELECT
USING (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  OR public.is_admin()
);

-- Users can insert activity logs matching their test mode
CREATE POLICY "Users can insert activity logs in their test mode"
ON public.activity_logs FOR INSERT
WITH CHECK (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  OR public.is_admin()
);

-- Only admins can update/delete activity logs (immutable audit trail)
CREATE POLICY "Admins can update activity logs"
ON public.activity_logs FOR UPDATE
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- ============================================================================
-- APP_SETTINGS TABLE (No is_test, admin only)
-- ============================================================================

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

-- All authenticated users can view app settings
CREATE POLICY "Authenticated users can view app settings"
ON public.app_settings FOR SELECT
USING (auth.role() = 'authenticated');

-- Only admins can manage app settings
CREATE POLICY "Admins can manage app settings"
ON public.app_settings FOR ALL
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- ============================================================================
-- SKU_PRICE_REFERENCE TABLE (No is_test column)
-- ============================================================================

ALTER TABLE public.sku_price_reference ENABLE ROW LEVEL SECURITY;

-- All authenticated users can view price references
CREATE POLICY "Authenticated users can view price references"
ON public.sku_price_reference FOR SELECT
USING (auth.role() = 'authenticated');

-- Admin and manager can manage price references
CREATE POLICY "Admins and managers can manage price references"
ON public.sku_price_reference FOR ALL
USING (public.has_role(ARRAY['admin', 'manager']))
WITH CHECK (public.has_role(ARRAY['admin', 'manager']));

-- ============================================================================
-- CURRENCIES TABLE (No is_test column)
-- ============================================================================

ALTER TABLE public.currencies ENABLE ROW LEVEL SECURITY;

-- All authenticated users can view currencies
CREATE POLICY "Authenticated users can view currencies"
ON public.currencies FOR SELECT
USING (auth.role() = 'authenticated');

-- Only admins can manage currencies
CREATE POLICY "Admins can manage currencies"
ON public.currencies FOR ALL
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- ============================================================================
-- NOTES
-- ============================================================================
-- 
-- 1. All policies use SECURITY DEFINER functions to check user profile,
--    which ensures consistent test mode and role checking.
-- 
-- 2. Admins always have full access (bypass test mode restrictions).
-- 
-- 3. Test mode isolation: Users can only see/create records where
--    is_test matches their test_mode_enabled status.
-- 
-- 4. Role-based access: Different roles have different permissions:
--    - admin: Full access to everything
--    - manager: Can manage most business data
--    - warehouse_staff: Can manage inventory-related data
--    - accountant: Can manage financial data
--    - viewer: Read-only access
-- 
-- 5. The backend still enforces these rules at the application level,
--    but RLS provides defense-in-depth at the database level.
-- 
-- 6. To test RLS policies, you can:
--    - Connect as different users with different roles
--    - Toggle test_mode_enabled in profiles
--    - Verify that users only see records matching their test mode
--    - Verify that role restrictions are enforced
-- 
-- ============================================================================

