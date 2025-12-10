-- RLS Policies for 254 Thrift Avenue (v2)
-- Derived from resources/rls_policies_254_thrift_avenue.txt (Sections 3.1�3.10)

-- 3.1 profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Profiles: users can read own profile" ON public.profiles
FOR SELECT
USING ( id = auth.uid() );

CREATE POLICY "Profiles: admins can read all" ON public.profiles
FOR SELECT
USING ( public.is_admin() );

CREATE POLICY "Profiles: admins can update all" ON public.profiles
FOR UPDATE
USING ( public.is_admin() )
WITH CHECK ( public.is_admin() );

CREATE POLICY "Profiles: user can update own basic fields" ON public.profiles
FOR UPDATE
USING ( id = auth.uid() )
WITH CHECK ( id = auth.uid() );

-- 3.2 companies
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Companies: select with test filter" ON public.companies
FOR SELECT
USING (
  current_user_id() IS NOT NULL
  AND (
    (current_is_test_mode() = true  AND is_test = true)
    OR
    (current_is_test_mode() = false AND is_test = false)
  )
);

CREATE POLICY "Companies: admin/manager can insert" ON public.companies
FOR INSERT
WITH CHECK (
  public.is_admin_or_manager()
  AND (
    (current_is_test_mode() = true  AND is_test = true)
    OR
    (current_is_test_mode() = false AND is_test = false)
  )
);

CREATE POLICY "Companies: admin/manager can update" ON public.companies
FOR UPDATE
USING ( public.is_admin_or_manager() )
WITH CHECK (
  public.is_admin_or_manager()
  AND (
    (current_is_test_mode() = true  AND is_test = true)
    OR
    (current_is_test_mode() = false AND is_test = false)
  )
);

CREATE POLICY "Companies: admin/manager can delete" ON public.companies
FOR DELETE
USING ( public.is_admin_or_manager() );

-- 3.3 contacts
ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Contacts: select with test filter" ON public.contacts
FOR SELECT
USING (
  current_user_id() IS NOT NULL
  AND (
    (current_is_test_mode() = true  AND is_test = true)
    OR
    (current_is_test_mode() = false AND is_test = false)
  )
);

CREATE POLICY "Contacts: admin/manager can insert" ON public.contacts
FOR INSERT
WITH CHECK (
  public.is_admin_or_manager()
  AND (
    (current_is_test_mode() = true  AND is_test = true)
    OR
    (current_is_test_mode() = false AND is_test = false)
  )
);

CREATE POLICY "Contacts: admin/manager can update" ON public.contacts
FOR UPDATE
USING ( public.is_admin_or_manager() )
WITH CHECK (
  public.is_admin_or_manager()
  AND (
    (current_is_test_mode() = true  AND is_test = true)
    OR
    (current_is_test_mode() = false AND is_test = false)
  )
);

CREATE POLICY "Contacts: admin/manager can delete" ON public.contacts
FOR DELETE
USING ( public.is_admin_or_manager() );

-- 3.4 skus & sku_price_reference
ALTER TABLE public.skus ENABLE ROW LEVEL SECURITY;

CREATE POLICY "SKUs: select all" ON public.skus
FOR SELECT
USING ( current_user_id() IS NOT NULL );

CREATE POLICY "SKUs: admin/manager insert" ON public.skus
FOR INSERT
WITH CHECK ( public.is_admin_or_manager() );

CREATE POLICY "SKUs: admin/manager update" ON public.skus
FOR UPDATE
USING ( public.is_admin_or_manager() )
WITH CHECK ( public.is_admin_or_manager() );

CREATE POLICY "SKUs: admin/manager delete" ON public.skus
FOR DELETE
USING ( public.is_admin_or_manager() );

ALTER TABLE public.sku_price_reference ENABLE ROW LEVEL SECURITY;

CREATE POLICY "SKU Prices: select all" ON public.sku_price_reference
FOR SELECT
USING ( current_user_id() IS NOT NULL );

CREATE POLICY "SKU Prices: admin/manager write" ON public.sku_price_reference
FOR ALL
USING ( public.is_admin_or_manager() )
WITH CHECK ( public.is_admin_or_manager() );

-- 3.5 deals & deal_lines
ALTER TABLE public.deals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Deals: select with test filter" ON public.deals
FOR SELECT
USING (
  current_user_id() IS NOT NULL
  AND (
    (current_is_test_mode() = true  AND is_test = true)
    OR
    (current_is_test_mode() = false AND is_test = false)
  )
);

CREATE POLICY "Deals: admin/manager/warehouse_staff can insert" ON public.deals
FOR INSERT
WITH CHECK (
  (public.is_admin_or_manager() OR public.is_warehouse_staff())
  AND (
    (current_is_test_mode() = true  AND is_test = true)
    OR
    (current_is_test_mode() = false AND is_test = false)
  )
);

CREATE POLICY "Deals: admin/manager/warehouse_staff can update" ON public.deals
FOR UPDATE
USING ( public.is_admin_or_manager() OR public.is_warehouse_staff() )
WITH CHECK (
  (public.is_admin_or_manager() OR public.is_warehouse_staff())
  AND (
    (current_is_test_mode() = true  AND is_test = true)
    OR
    (current_is_test_mode() = false AND is_test = false)
  )
);

CREATE POLICY "Deals: admin/manager can delete" ON public.deals
FOR DELETE
USING ( public.is_admin_or_manager() );

ALTER TABLE public.deal_lines ENABLE ROW LEVEL SECURITY;

CREATE POLICY "DealLines: select with test filter" ON public.deal_lines
FOR SELECT
USING (
  current_user_id() IS NOT NULL
  AND (
    (current_is_test_mode() = true  AND is_test = true)
    OR
    (current_is_test_mode() = false AND is_test = false)
  )
);

CREATE POLICY "DealLines: admin/manager/warehouse_staff can write" ON public.deal_lines
FOR ALL
USING ( public.is_admin_or_manager() OR public.is_warehouse_staff() )
WITH CHECK (
  (public.is_admin_or_manager() OR public.is_warehouse_staff())
  AND (
    (current_is_test_mode() = true  AND is_test = true)
    OR
    (current_is_test_mode() = false AND is_test = false)
  )
);

-- 3.6 shipments & shipment_lines
ALTER TABLE public.shipments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Shipments: select with test filter" ON public.shipments
FOR SELECT
USING (
  current_user_id() IS NOT NULL
  AND (
    (current_is_test_mode() = true  AND is_test = true)
    OR
    (current_is_test_mode() = false AND is_test = false)
  )
);

CREATE POLICY "Shipments: admin/manager/warehouse_staff write" ON public.shipments
FOR ALL
USING ( public.is_admin_or_manager() OR public.is_warehouse_staff() )
WITH CHECK (
  (public.is_admin_or_manager() OR public.is_warehouse_staff())
  AND (
    (current_is_test_mode() = true  AND is_test = true)
    OR
    (current_is_test_mode() = false AND is_test = false)
  )
);

ALTER TABLE public.shipment_lines ENABLE ROW LEVEL SECURITY;

CREATE POLICY "ShipmentLines: select with test filter" ON public.shipment_lines
FOR SELECT
USING (
  current_user_id() IS NOT NULL
  AND (
    (current_is_test_mode() = true  AND is_test = true)
    OR
    (current_is_test_mode() = false AND is_test = false)
  )
);

CREATE POLICY "ShipmentLines: admin/manager/warehouse_staff write" ON public.shipment_lines
FOR ALL
USING ( public.is_admin_or_manager() OR public.is_warehouse_staff() )
WITH CHECK (
  (public.is_admin_or_manager() OR public.is_warehouse_staff())
  AND (
    (current_is_test_mode() = true  AND is_test = true)
    OR
    (current_is_test_mode() = false AND is_test = false)
  )
);

-- 3.7 bales & inventory_movements
ALTER TABLE public.bales ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Bales: select with test filter" ON public.bales
FOR SELECT
USING (
  current_user_id() IS NOT NULL
  AND (
    (current_is_test_mode() = true  AND is_test = true)
    OR
    (current_is_test_mode() = false AND is_test = false)
  )
);

CREATE POLICY "Bales: admin/manager/warehouse_staff write" ON public.bales
FOR ALL
USING ( public.is_admin_or_manager() OR public.is_warehouse_staff() )
WITH CHECK (
  (public.is_admin_or_manager() OR public.is_warehouse_staff())
  AND (
    (current_is_test_mode() = true  AND is_test = true)
    OR
    (current_is_test_mode() = false AND is_test = false)
  )
);

ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "InventoryMovements: select with test filter" ON public.inventory_movements
FOR SELECT
USING (
  current_user_id() IS NOT NULL
  AND (
    (current_is_test_mode() = true  AND is_test = true)
    OR
    (current_is_test_mode() = false AND is_test = false)
  )
);

CREATE POLICY "InventoryMovements: admin/manager/warehouse_staff write" ON public.inventory_movements
FOR ALL
USING ( public.is_admin_or_manager() OR public.is_warehouse_staff() )
WITH CHECK (
  (public.is_admin_or_manager() OR public.is_warehouse_staff())
  AND (
    (current_is_test_mode() = true  AND is_test = true)
    OR
    (current_is_test_mode() = false AND is_test = false)
  )
);

-- 3.8 bills
ALTER TABLE public.bills ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Bills: select with test filter" ON public.bills
FOR SELECT
USING (
  current_user_id() IS NOT NULL
  AND (
    (current_is_test_mode() = true  AND is_test = true)
    OR
    (current_is_test_mode() = false AND is_test = false)
  )
);

CREATE POLICY "Bills: admin/manager write" ON public.bills
FOR ALL
USING ( public.is_admin_or_manager() )
WITH CHECK (
  public.is_admin_or_manager()
  AND (
    (current_is_test_mode() = true  AND is_test = true)
    OR
    (current_is_test_mode() = false AND is_test = false)
  )
);

-- 3.9 activity_logs
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "ActivityLogs: admin/manager/accountant select" ON public.activity_logs
FOR SELECT
USING (
  (public.is_admin_or_manager() OR public.is_accountant())
  AND (
    (current_is_test_mode() = true  AND is_test = true)
    OR
    (current_is_test_mode() = false AND is_test = false)
  )
);

-- 3.10 app_settings, currencies, daily_fx_rates, warehouses
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "AppSettings: select all" ON public.app_settings
FOR SELECT
USING ( current_user_id() IS NOT NULL );

CREATE POLICY "AppSettings: admin write" ON public.app_settings
FOR ALL
USING ( public.is_admin() )
WITH CHECK ( public.is_admin() );

ALTER TABLE public.currencies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Currencies: select all" ON public.currencies
FOR SELECT
USING ( current_user_id() IS NOT NULL );

ALTER TABLE public.daily_fx_rates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "FX: select all" ON public.daily_fx_rates
FOR SELECT
USING ( current_user_id() IS NOT NULL );

CREATE POLICY "FX: admin/manager write" ON public.daily_fx_rates
FOR ALL
USING ( public.is_admin_or_manager() )
WITH CHECK ( public.is_admin_or_manager() );

ALTER TABLE public.warehouses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Warehouses: select all" ON public.warehouses
FOR SELECT
USING ( current_user_id() IS NOT NULL );

CREATE POLICY "Warehouses: admin write" ON public.warehouses
FOR ALL
USING ( public.is_admin() )
WITH CHECK ( public.is_admin() );
