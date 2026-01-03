-- Migration: Add display_number columns and generate_display_number function
-- 
-- Requirements:
-- - Add display_number column to: deals, shipments, sales_orders, invoices, bills, bales, companies, warehouses, skus
-- - Pattern: [TEST-]PREFIX-ORGCODE[-SKU_CODE]-[YEAR-]00001
-- - Org code: First 6 characters of organization code, uppercase
-- - Sequences: Per organization + year (independent sequences)
-- - Uniqueness: Per organization (same number can exist in different orgs)
-- - Length: 5 digits (00001-99999)

-- ============================================================================
-- STEP 1: Add display_number columns to all relevant tables
-- ============================================================================

-- Year-based entities
ALTER TABLE public.deals ADD COLUMN IF NOT EXISTS display_number text;
ALTER TABLE public.shipments ADD COLUMN IF NOT EXISTS display_number text;
ALTER TABLE public.sales_orders ADD COLUMN IF NOT EXISTS display_number text;
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS display_number text;
ALTER TABLE public.bills ADD COLUMN IF NOT EXISTS display_number text;
ALTER TABLE public.bales ADD COLUMN IF NOT EXISTS display_number text;

-- Non-year-based entities
ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS display_number text;
ALTER TABLE public.warehouses ADD COLUMN IF NOT EXISTS display_number text;
ALTER TABLE public.skus ADD COLUMN IF NOT EXISTS display_number text;

-- ============================================================================
-- STEP 2: Create generate_display_number function
-- ============================================================================

CREATE OR REPLACE FUNCTION public.generate_display_number(
  entity_type_param text,
  organization_id_param uuid,
  is_test_param boolean DEFAULT false,
  sku_code_param text DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  org_code text;
  org_code_prefix text;
  prefix text;
  year_part text;
  sequence_num int;
  display_num text;
  table_name text;
  number_column text;
  year_based boolean;
  search_pattern text;
BEGIN
  -- Get organization code (first 6 chars, uppercase)
  SELECT UPPER(SUBSTRING(code FROM 1 FOR 6))
  INTO org_code_prefix
  FROM public.organizations
  WHERE id = organization_id_param;
  
  IF org_code_prefix IS NULL THEN
    RAISE EXCEPTION 'Organization not found: %', organization_id_param;
  END IF;
  
  -- Determine prefix, table, and year-based flag based on entity type
  CASE entity_type_param
    WHEN 'DEAL' THEN
      prefix := 'DEAL';
      table_name := 'deals';
      number_column := 'display_number';
      year_based := true;
    WHEN 'SHIP' THEN
      prefix := 'SHIP';
      table_name := 'shipments';
      number_column := 'display_number';
      year_based := true;
    WHEN 'SO' THEN
      prefix := 'SO';
      table_name := 'sales_orders';
      number_column := 'display_number';
      year_based := true;
    WHEN 'INV' THEN
      prefix := 'INV';
      table_name := 'invoices';
      number_column := 'display_number';
      year_based := true;
    WHEN 'BILL' THEN
      prefix := 'BILL';
      table_name := 'bills';
      number_column := 'display_number';
      year_based := true;
    WHEN 'BALE' THEN
      prefix := 'BALE';
      table_name := 'bales';
      number_column := 'display_number';
      year_based := true;
    WHEN 'COMP' THEN
      prefix := 'COMP';
      table_name := 'companies';
      number_column := 'display_number';
      year_based := false;
    WHEN 'WH' THEN
      prefix := 'WH';
      table_name := 'warehouses';
      number_column := 'display_number';
      year_based := false;
    WHEN 'SKU' THEN
      prefix := 'SKU';
      table_name := 'skus';
      number_column := 'display_number';
      year_based := false;
      IF sku_code_param IS NULL OR sku_code_param = '' THEN
        RAISE EXCEPTION 'SKU code is required for SKU display numbers';
      END IF;
    ELSE
      RAISE EXCEPTION 'Unknown entity type: %. Valid types: DEAL, SHIP, SO, INV, BILL, BALE, COMP, WH, SKU', entity_type_param;
  END CASE;
  
  -- Build year part if year-based
  IF year_based THEN
    year_part := to_char(now(), 'YYYY');
  ELSE
    year_part := '';
  END IF;
  
  -- Build prefix with TEST- if needed
  IF is_test_param THEN
    prefix := 'TEST-' || prefix;
  END IF;
  
  -- Build search pattern
  IF sku_code_param IS NOT NULL AND sku_code_param != '' THEN
    -- SKU pattern: SKU-ORGCODE-SKU_CODE-00001
    search_pattern := prefix || '-' || org_code_prefix || '-' || sku_code_param || '-';
  ELSIF year_based THEN
    -- Year-based pattern: PREFIX-ORGCODE-YEAR-
    search_pattern := prefix || '-' || org_code_prefix || '-' || year_part || '-';
  ELSE
    -- Non-year-based pattern: PREFIX-ORGCODE-
    search_pattern := prefix || '-' || org_code_prefix || '-';
  END IF;
  
  -- Find next sequence number using dynamic SQL
  -- Note: warehouses and skus don't have is_test column, so we conditionally filter
  IF table_name IN ('warehouses', 'skus') THEN
    -- Tables without is_test column
    EXECUTE format(
      'SELECT COALESCE(MAX(CAST(SUBSTRING(%I FROM LENGTH(%L) + 1) AS int)), 0) + 1
       FROM public.%I
       WHERE organization_id = %L
         AND %I LIKE %L || ''%%''',
      number_column, search_pattern, table_name, organization_id_param,
      number_column, search_pattern
    ) INTO sequence_num;
  ELSE
    -- Tables with is_test column
    EXECUTE format(
      'SELECT COALESCE(MAX(CAST(SUBSTRING(%I FROM LENGTH(%L) + 1) AS int)), 0) + 1
       FROM public.%I
       WHERE organization_id = %L
         AND %I LIKE %L || ''%%''
         AND is_test = %L',
      number_column, search_pattern, table_name, organization_id_param,
      number_column, search_pattern, is_test_param
    ) INTO sequence_num;
  END IF;
  
  -- Build final display number
  display_num := search_pattern || LPAD(sequence_num::text, 5, '0');
  
  RETURN display_num;
END;
$$;

-- ============================================================================
-- STEP 3: Backfill display_number for existing records
-- ============================================================================
-- This will generate display numbers for all existing records based on their
-- creation date and organization

DO $$
DECLARE
  rec record;
  new_display_number text;
  rec_year text;
  org_code_prefix text;
  prefix text;
  sequence_num int;
  search_pattern text;
BEGIN
  -- Backfill DEALS
  FOR rec IN 
    SELECT d.id, d.organization_id, d.is_test, d.created_at
    FROM public.deals d
    WHERE d.display_number IS NULL
    ORDER BY d.created_at
  LOOP
    -- Get org code prefix
    SELECT UPPER(SUBSTRING(code FROM 1 FOR 6))
    INTO org_code_prefix
    FROM public.organizations
    WHERE id = rec.organization_id;
    
    -- Skip if organization not found (shouldn't happen, but be defensive)
    IF org_code_prefix IS NULL THEN
      RAISE WARNING 'Skipping deal %: organization % not found', rec.id, rec.organization_id;
      CONTINUE;
    END IF;
    
    -- Get year from created_at
    rec_year := to_char(rec.created_at, 'YYYY');
    
    -- Build prefix
    prefix := CASE WHEN rec.is_test THEN 'TEST-DEAL' ELSE 'DEAL' END;
    search_pattern := prefix || '-' || org_code_prefix || '-' || rec_year || '-';
    
    -- Get next sequence
    SELECT COALESCE(MAX(CAST(SUBSTRING(display_number FROM LENGTH(search_pattern) + 1) AS int)), 0) + 1
    INTO sequence_num
    FROM public.deals
    WHERE organization_id = rec.organization_id
      AND display_number LIKE search_pattern || '%'
      AND is_test = rec.is_test;
    
    -- Generate display number
    new_display_number := search_pattern || LPAD(sequence_num::text, 5, '0');
    
    -- Update record
    UPDATE public.deals
    SET display_number = new_display_number
    WHERE id = rec.id;
  END LOOP;
  
  -- Backfill SHIPMENTS
  FOR rec IN 
    SELECT s.id, s.organization_id, s.is_test, s.created_at
    FROM public.shipments s
    WHERE s.display_number IS NULL
    ORDER BY s.created_at
  LOOP
    SELECT UPPER(SUBSTRING(code FROM 1 FOR 6))
    INTO org_code_prefix
    FROM public.organizations
    WHERE id = rec.organization_id;
    
    IF org_code_prefix IS NULL THEN
      RAISE WARNING 'Skipping shipment %: organization % not found', rec.id, rec.organization_id;
      CONTINUE;
    END IF;
    
    rec_year := to_char(rec.created_at, 'YYYY');
    prefix := CASE WHEN rec.is_test THEN 'TEST-SHIP' ELSE 'SHIP' END;
    search_pattern := prefix || '-' || org_code_prefix || '-' || rec_year || '-';
    
    SELECT COALESCE(MAX(CAST(SUBSTRING(display_number FROM LENGTH(search_pattern) + 1) AS int)), 0) + 1
    INTO sequence_num
    FROM public.shipments
    WHERE organization_id = rec.organization_id
      AND display_number LIKE search_pattern || '%'
      AND is_test = rec.is_test;
    
    new_display_number := search_pattern || LPAD(sequence_num::text, 5, '0');
    
    UPDATE public.shipments
    SET display_number = new_display_number
    WHERE id = rec.id;
  END LOOP;
  
  -- Backfill SALES_ORDERS
  FOR rec IN 
    SELECT so.id, so.organization_id, so.is_test, so.created_at
    FROM public.sales_orders so
    WHERE so.display_number IS NULL
    ORDER BY so.created_at
  LOOP
    SELECT UPPER(SUBSTRING(code FROM 1 FOR 6))
    INTO org_code_prefix
    FROM public.organizations
    WHERE id = rec.organization_id;
    
    IF org_code_prefix IS NULL THEN
      RAISE WARNING 'Skipping sales_order %: organization % not found', rec.id, rec.organization_id;
      CONTINUE;
    END IF;
    
    rec_year := to_char(rec.created_at, 'YYYY');
    prefix := CASE WHEN rec.is_test THEN 'TEST-SO' ELSE 'SO' END;
    search_pattern := prefix || '-' || org_code_prefix || '-' || rec_year || '-';
    
    SELECT COALESCE(MAX(CAST(SUBSTRING(display_number FROM LENGTH(search_pattern) + 1) AS int)), 0) + 1
    INTO sequence_num
    FROM public.sales_orders
    WHERE organization_id = rec.organization_id
      AND display_number LIKE search_pattern || '%'
      AND is_test = rec.is_test;
    
    new_display_number := search_pattern || LPAD(sequence_num::text, 5, '0');
    
    UPDATE public.sales_orders
    SET display_number = new_display_number
    WHERE id = rec.id;
  END LOOP;
  
  -- Backfill BILLS
  FOR rec IN 
    SELECT b.id, b.organization_id, b.is_test, b.created_at
    FROM public.bills b
    WHERE b.display_number IS NULL
    ORDER BY b.created_at
  LOOP
    SELECT UPPER(SUBSTRING(code FROM 1 FOR 6))
    INTO org_code_prefix
    FROM public.organizations
    WHERE id = rec.organization_id;
    
    IF org_code_prefix IS NULL THEN
      RAISE WARNING 'Skipping bill %: organization % not found', rec.id, rec.organization_id;
      CONTINUE;
    END IF;
    
    rec_year := to_char(rec.created_at, 'YYYY');
    prefix := CASE WHEN rec.is_test THEN 'TEST-BILL' ELSE 'BILL' END;
    search_pattern := prefix || '-' || org_code_prefix || '-' || rec_year || '-';
    
    SELECT COALESCE(MAX(CAST(SUBSTRING(display_number FROM LENGTH(search_pattern) + 1) AS int)), 0) + 1
    INTO sequence_num
    FROM public.bills
    WHERE organization_id = rec.organization_id
      AND display_number LIKE search_pattern || '%'
      AND is_test = rec.is_test;
    
    new_display_number := search_pattern || LPAD(sequence_num::text, 5, '0');
    
    UPDATE public.bills
    SET display_number = new_display_number
    WHERE id = rec.id;
  END LOOP;
  
  -- Backfill BALES
  FOR rec IN 
    SELECT ba.id, ba.organization_id, ba.is_test, ba.created_at
    FROM public.bales ba
    WHERE ba.display_number IS NULL
    ORDER BY ba.created_at
  LOOP
    SELECT UPPER(SUBSTRING(code FROM 1 FOR 6))
    INTO org_code_prefix
    FROM public.organizations
    WHERE id = rec.organization_id;
    
    IF org_code_prefix IS NULL THEN
      RAISE WARNING 'Skipping bale %: organization % not found', rec.id, rec.organization_id;
      CONTINUE;
    END IF;
    
    rec_year := to_char(rec.created_at, 'YYYY');
    prefix := CASE WHEN rec.is_test THEN 'TEST-BALE' ELSE 'BALE' END;
    search_pattern := prefix || '-' || org_code_prefix || '-' || rec_year || '-';
    
    SELECT COALESCE(MAX(CAST(SUBSTRING(display_number FROM LENGTH(search_pattern) + 1) AS int)), 0) + 1
    INTO sequence_num
    FROM public.bales
    WHERE organization_id = rec.organization_id
      AND display_number LIKE search_pattern || '%'
      AND is_test = rec.is_test;
    
    new_display_number := search_pattern || LPAD(sequence_num::text, 5, '0');
    
    UPDATE public.bales
    SET display_number = new_display_number
    WHERE id = rec.id;
  END LOOP;
  
  -- Backfill COMPANIES (non-year-based)
  FOR rec IN 
    SELECT c.id, c.organization_id, c.is_test
    FROM public.companies c
    WHERE c.display_number IS NULL
    ORDER BY c.created_at
  LOOP
    SELECT UPPER(SUBSTRING(code FROM 1 FOR 6))
    INTO org_code_prefix
    FROM public.organizations
    WHERE id = rec.organization_id;
    
    IF org_code_prefix IS NULL THEN
      RAISE WARNING 'Skipping company %: organization % not found', rec.id, rec.organization_id;
      CONTINUE;
    END IF;
    
    prefix := CASE WHEN rec.is_test THEN 'TEST-COMP' ELSE 'COMP' END;
    search_pattern := prefix || '-' || org_code_prefix || '-';
    
    SELECT COALESCE(MAX(CAST(SUBSTRING(display_number FROM LENGTH(search_pattern) + 1) AS int)), 0) + 1
    INTO sequence_num
    FROM public.companies
    WHERE organization_id = rec.organization_id
      AND display_number LIKE search_pattern || '%'
      AND is_test = rec.is_test;
    
    new_display_number := search_pattern || LPAD(sequence_num::text, 5, '0');
    
    UPDATE public.companies
    SET display_number = new_display_number
    WHERE id = rec.id;
  END LOOP;
  
  -- Backfill WAREHOUSES (non-year-based, no is_test column)
  FOR rec IN 
    SELECT w.id, w.organization_id
    FROM public.warehouses w
    WHERE w.display_number IS NULL
    ORDER BY w.created_at
  LOOP
    SELECT UPPER(SUBSTRING(code FROM 1 FOR 6))
    INTO org_code_prefix
    FROM public.organizations
    WHERE id = rec.organization_id;
    
    IF org_code_prefix IS NULL THEN
      RAISE WARNING 'Skipping warehouse %: organization % not found', rec.id, rec.organization_id;
      CONTINUE;
    END IF;
    
    -- Warehouses don't have is_test column, so always use non-test prefix
    prefix := 'WH';
    search_pattern := prefix || '-' || org_code_prefix || '-';
    
    SELECT COALESCE(MAX(CAST(SUBSTRING(display_number FROM LENGTH(search_pattern) + 1) AS int)), 0) + 1
    INTO sequence_num
    FROM public.warehouses
    WHERE organization_id = rec.organization_id
      AND display_number LIKE search_pattern || '%';
    
    new_display_number := search_pattern || LPAD(sequence_num::text, 5, '0');
    
    UPDATE public.warehouses
    SET display_number = new_display_number
    WHERE id = rec.id;
  END LOOP;
  
  -- Backfill SKUS (non-year-based, includes sku_code, no is_test column)
  FOR rec IN 
    SELECT s.id, s.organization_id, s.sku_code
    FROM public.skus s
    WHERE s.display_number IS NULL
    ORDER BY s.created_at
  LOOP
    SELECT UPPER(SUBSTRING(code FROM 1 FOR 6))
    INTO org_code_prefix
    FROM public.organizations
    WHERE id = rec.organization_id;
    
    IF org_code_prefix IS NULL THEN
      RAISE WARNING 'Skipping SKU %: organization % not found', rec.id, rec.organization_id;
      CONTINUE;
    END IF;
    
    IF rec.sku_code IS NULL OR rec.sku_code = '' THEN
      RAISE WARNING 'Skipping SKU %: sku_code is null or empty', rec.id;
      CONTINUE;
    END IF;
    
    -- SKUs don't have is_test column, so always use non-test prefix
    prefix := 'SKU';
    search_pattern := prefix || '-' || org_code_prefix || '-' || rec.sku_code || '-';
    
    SELECT COALESCE(MAX(CAST(SUBSTRING(display_number FROM LENGTH(search_pattern) + 1) AS int)), 0) + 1
    INTO sequence_num
    FROM public.skus
    WHERE organization_id = rec.organization_id
      AND display_number LIKE search_pattern || '%';
    
    new_display_number := search_pattern || LPAD(sequence_num::text, 5, '0');
    
    UPDATE public.skus
    SET display_number = new_display_number
    WHERE id = rec.id;
  END LOOP;
END $$;

-- ============================================================================
-- STEP 4: Make display_number NOT NULL and add unique constraints
-- ============================================================================

-- Year-based entities
ALTER TABLE public.deals 
  ALTER COLUMN display_number SET NOT NULL,
  ADD CONSTRAINT deals_display_number_org_unique UNIQUE(organization_id, display_number);

ALTER TABLE public.shipments 
  ALTER COLUMN display_number SET NOT NULL,
  ADD CONSTRAINT shipments_display_number_org_unique UNIQUE(organization_id, display_number);

ALTER TABLE public.sales_orders 
  ALTER COLUMN display_number SET NOT NULL,
  ADD CONSTRAINT sales_orders_display_number_org_unique UNIQUE(organization_id, display_number);

ALTER TABLE public.invoices 
  ALTER COLUMN display_number SET NOT NULL;
-- Note: invoices already has unique constraint from migration 017

ALTER TABLE public.bills 
  ALTER COLUMN display_number SET NOT NULL,
  ADD CONSTRAINT bills_display_number_org_unique UNIQUE(organization_id, display_number);

ALTER TABLE public.bales 
  ALTER COLUMN display_number SET NOT NULL,
  ADD CONSTRAINT bales_display_number_org_unique UNIQUE(organization_id, display_number);

-- Non-year-based entities
ALTER TABLE public.companies 
  ALTER COLUMN display_number SET NOT NULL,
  ADD CONSTRAINT companies_display_number_org_unique UNIQUE(organization_id, display_number);

ALTER TABLE public.warehouses 
  ALTER COLUMN display_number SET NOT NULL,
  ADD CONSTRAINT warehouses_display_number_org_unique UNIQUE(organization_id, display_number);

ALTER TABLE public.skus 
  ALTER COLUMN display_number SET NOT NULL,
  ADD CONSTRAINT skus_display_number_org_unique UNIQUE(organization_id, display_number);

-- ============================================================================
-- STEP 5: Create indexes for performance
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_deals_display_number ON public.deals(organization_id, display_number);
CREATE INDEX IF NOT EXISTS idx_shipments_display_number ON public.shipments(organization_id, display_number);
CREATE INDEX IF NOT EXISTS idx_sales_orders_display_number ON public.sales_orders(organization_id, display_number);
CREATE INDEX IF NOT EXISTS idx_bills_display_number ON public.bills(organization_id, display_number);
CREATE INDEX IF NOT EXISTS idx_bales_display_number ON public.bales(organization_id, display_number);
CREATE INDEX IF NOT EXISTS idx_companies_display_number ON public.companies(organization_id, display_number);
CREATE INDEX IF NOT EXISTS idx_warehouses_display_number ON public.warehouses(organization_id, display_number);
CREATE INDEX IF NOT EXISTS idx_skus_display_number ON public.skus(organization_id, display_number);

-- ============================================================================
-- STEP 6: Drop old unique constraints on old number columns (optional, after verification)
-- ============================================================================
-- Note: These are commented out for safety. Uncomment after verifying display_number works correctly.
-- 
-- ALTER TABLE public.deals DROP CONSTRAINT IF EXISTS deals_deal_number_key;
-- ALTER TABLE public.shipments DROP CONSTRAINT IF EXISTS shipments_shipment_number_key;
-- ALTER TABLE public.sales_orders DROP CONSTRAINT IF EXISTS sales_orders_order_number_key;
-- ALTER TABLE public.bills DROP CONSTRAINT IF EXISTS bills_bill_number_key;
-- ALTER TABLE public.bales DROP CONSTRAINT IF EXISTS bales_bale_code_key;

-- ============================================================================
-- STEP 7: Create helper function to get display number by entity type and id
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_display_number(
  entity_type_param text,
  entity_id_param uuid
)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  display_num text;
  table_name text;
BEGIN
  CASE entity_type_param
    WHEN 'DEAL' THEN table_name := 'deals';
    WHEN 'SHIP' THEN table_name := 'shipments';
    WHEN 'SO' THEN table_name := 'sales_orders';
    WHEN 'INV' THEN table_name := 'invoices';
    WHEN 'BILL' THEN table_name := 'bills';
    WHEN 'BALE' THEN table_name := 'bales';
    WHEN 'COMP' THEN table_name := 'companies';
    WHEN 'WH' THEN table_name := 'warehouses';
    WHEN 'SKU' THEN table_name := 'skus';
    ELSE
      RAISE EXCEPTION 'Unknown entity type: %', entity_type_param;
  END CASE;
  
  EXECUTE format(
    'SELECT display_number FROM public.%I WHERE id = %L',
    table_name, entity_id_param
  ) INTO display_num;
  
  RETURN display_num;
END;
$$;

