# Migration Plan: Consolidate Customers into Companies

## Overview
This migration consolidates the `customers` table into the `companies` table. **ALL companies are legal entities**, and **ALL contacts are people** (children of companies). For individual customers, we create a company record with `is_buyer = true` and a single contact for that company.

## Current State
- **companies**: Legal entities with `company_type` enum ('supplier','buyer','both','logistics','internal','other')
- **customers**: Individual/retail customers with `name`, `company_name`, `phone`, `email`, `address`
- **contacts**: People associated with companies

## Proposed State
- **companies**: ALL legal entities (including individual customers) with boolean flags:
  - `is_supplier` boolean
  - `is_buyer` boolean  
  - `is_vendor` boolean
  - `is_logistics` boolean
  - `is_internal` boolean
  - **NO `is_retail_customer`** - individual customers are companies with `is_buyer = true` and a contact record
- **contacts**: People associated with companies (unchanged - always children of companies)

## Migration Steps

### Step 1: Add new boolean columns to companies table
```sql
ALTER TABLE public.companies 
  ADD COLUMN IF NOT EXISTS is_supplier boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_buyer boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_vendor boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_logistics boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_retail_customer boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_internal boolean NOT NULL DEFAULT false;
```

### Step 2: Migrate existing company_type to boolean flags
```sql
UPDATE public.companies 
SET 
  is_supplier = (company_type IN ('supplier', 'both')),
  is_buyer = (company_type IN ('buyer', 'both')),
  is_vendor = (company_type = 'supplier'),
  is_logistics = (company_type = 'logistics'),
  is_internal = (company_type = 'internal');
```

### Step 3: Migrate customers data to companies
```sql
-- Insert customers as companies with is_buyer = true
-- For customers with company_name, use that as company name
-- For individual customers (no company_name), use customer name as company name
INSERT INTO public.companies (
  id,
  name,
  phone,
  email,
  address,
  is_buyer,  -- All customers are buyers
  is_active,
  is_test,
  created_by,
  created_at,
  updated_by,
  updated_at
)
SELECT 
  id,
  COALESCE(NULLIF(TRIM(company_name), ''), name) as name,
  phone,
  email,
  address,
  true as is_buyer,
  is_active,
  is_test,
  created_by,
  created_at,
  updated_by,
  updated_at
FROM public.customers
WHERE NOT EXISTS (SELECT 1 FROM public.companies WHERE companies.id = customers.id)
ON CONFLICT (id) DO NOTHING;
```

### Step 4: Create contacts for individual customers
```sql
-- For customers that were individuals (no company_name or company_name = name),
-- create a contact record with their personal information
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
  (cust.company_name IS NULL OR TRIM(cust.company_name) = '' OR cust.company_name = cust.name)
  AND NOT EXISTS (
    SELECT 1 FROM public.contacts 
    WHERE contacts.company_id = c.id AND contacts.full_name = cust.name
  );
```

### Step 5: Update sales_orders to reference companies
```sql
-- Add temporary column
ALTER TABLE public.sales_orders 
  ADD COLUMN company_id_temp uuid REFERENCES public.companies(id);

-- Migrate customer_id to company_id
UPDATE public.sales_orders so
SET company_id_temp = so.customer_id
WHERE so.customer_id IS NOT NULL;

-- Drop old foreign key constraint
ALTER TABLE public.sales_orders 
  DROP CONSTRAINT IF EXISTS sales_orders_customer_id_fkey;

-- Rename column
ALTER TABLE public.sales_orders 
  RENAME COLUMN customer_id TO customer_id_old;

ALTER TABLE public.sales_orders 
  RENAME COLUMN company_id_temp TO company_id;

-- Add new foreign key constraint
ALTER TABLE public.sales_orders 
  ADD CONSTRAINT sales_orders_company_id_fkey 
  FOREIGN KEY (company_id) REFERENCES public.companies(id);

-- Update index
DROP INDEX IF EXISTS idx_sales_orders_customer_id;
CREATE INDEX IF NOT EXISTS idx_sales_orders_company_id ON public.sales_orders(company_id);

-- Drop old column after verification
-- ALTER TABLE public.sales_orders DROP COLUMN customer_id_old;
```

### Step 6: Drop customers table (after verification)
```sql
-- Only run after verifying all data is migrated correctly
DROP TABLE IF EXISTS public.customers CASCADE;
```

### Step 7: Remove company_type column (optional, after migration)
```sql
-- Only after verifying boolean flags work correctly
ALTER TABLE public.companies DROP COLUMN IF EXISTS company_type;
```

## Code Changes Required

### Backend Routes
1. **customers.ts**: Merge into `companies.ts` or update to query companies with `is_retail_customer = true`
2. **sales.ts**: Update to use `company_id` instead of `customer_id`
3. **reports.ts**: Update customer filtering to use `company_id` with `is_retail_customer = true`

### Frontend
1. Update all customer-related components to use companies API
2. Update TypeScript types to reflect new structure
3. Update forms to use company selection with retail customer flag

### TypeScript Types
```typescript
// Old
interface Customer {
  id: string;
  name: string;
  company_name?: string;
  phone?: string;
  email?: string;
  address?: string;
}

// New (extend Company)
interface Company {
  id: string;
  name: string;
  // ... existing fields
  is_supplier: boolean;
  is_buyer: boolean;
  is_vendor: boolean;
  is_logistics: boolean;
  is_retail_customer: boolean;
  is_internal: boolean;
}
```

## Rollback Plan
1. Keep `customer_id_old` column in `sales_orders` until verified
2. Don't drop `customers` table until after full verification
3. Keep `company_type` column until boolean flags are proven

## Verification Queries
```sql
-- Verify all customers migrated
SELECT COUNT(*) FROM customers;  -- Should be 0 after migration
SELECT COUNT(*) FROM companies WHERE is_retail_customer = true;

-- Verify sales_orders still work
SELECT COUNT(*) FROM sales_orders WHERE company_id IS NULL;

-- Verify no orphaned references
SELECT COUNT(*) FROM sales_orders so
LEFT JOIN companies c ON so.company_id = c.id
WHERE so.company_id IS NOT NULL AND c.id IS NULL;
```

