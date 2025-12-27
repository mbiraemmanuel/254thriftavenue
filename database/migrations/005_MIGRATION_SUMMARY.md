# Migration 005: Consolidate Customers into Companies - Summary

## What This Migration Does

This migration consolidates the `customers` table into the `companies` table, establishing a consistent data model where:

1. **ALL companies are legal entities** - No distinction between "companies" and "individual customers"
2. **ALL contacts are people** - Contacts are always children of companies
3. **Individual customers become companies** - When dealing with an individual customer, we create:
   - A company record with `is_buyer = true`
   - A contact record for that person

## Key Changes

### Database Structure
- ✅ Adds boolean role flags to `companies` table: `is_supplier`, `is_buyer`, `is_vendor`, `is_logistics`, `is_internal`
- ✅ Migrates all customers to companies with `is_buyer = true`
- ✅ Creates contacts for individual customers (those without a separate company_name)
- ✅ Updates `sales_orders` to use `company_id` instead of `customer_id`
- ✅ Drops the `customers` table

### Data Migration Logic

**For customers with a company_name:**
- Company name = `company_name`
- No contact created (company represents the entity)

**For individual customers (no company_name or company_name = name):**
- Company name = customer's `name` (creates a "light" company record)
- Contact created with customer's personal info (name, phone, email)
- Contact marked as `is_primary = true`

### Example Scenarios

**Scenario 1: Business Customer**
- Before: Customer record with `name = "John Doe"`, `company_name = "ABC Corp"`
- After: 
  - Company: `name = "ABC Corp"`, `is_buyer = true`
  - Contact: `full_name = "John Doe"`, `company_id = [ABC Corp id]`, `is_primary = true`

**Scenario 2: Individual Customer**
- Before: Customer record with `name = "Jane Smith"`, `company_name = null`
- After:
  - Company: `name = "Jane Smith"`, `is_buyer = true` (light company record)
  - Contact: `full_name = "Jane Smith"`, `company_id = [Jane Smith company id]`, `is_primary = true`

## Benefits

1. **Consistency**: All entities are companies, all people are contacts
2. **Simplicity**: One table for all legal entities instead of two
3. **Flexibility**: Boolean flags allow multiple roles (e.g., `is_supplier = true` AND `is_buyer = true`)
4. **Scalability**: Easy to add new role flags without schema changes
5. **Data Integrity**: Single source of truth for all business relationships

## Code Changes Required

After running this migration, update:

1. **Backend Routes**:
   - `backend/src/routes/customers.ts` → Merge into `companies.ts` or update to query companies with `is_buyer = true`
   - `backend/src/routes/sales.ts` → Update to use `company_id` instead of `customer_id`
   - `backend/src/routes/reports.ts` → Update customer filtering

2. **Frontend Components**:
   - Update customer selection to use companies API
   - Update TypeScript types
   - Update forms and displays

3. **TypeScript Types**:
   - Remove `Customer` interface
   - Extend `Company` interface with boolean flags
   - Update `SalesOrder` to use `company_id`

## Verification

After migration, run these queries to verify:

```sql
-- All customers migrated
SELECT COUNT(*) as migrated_customers 
FROM companies WHERE is_buyer = true;

-- Contacts created for individuals
SELECT COUNT(*) as individual_contacts 
FROM contacts WHERE is_primary = true;

-- Sales orders updated
SELECT COUNT(*) as orders_with_company 
FROM sales_orders WHERE company_id IS NOT NULL;

-- No orphaned references
SELECT COUNT(*) as orphaned_orders
FROM sales_orders so
LEFT JOIN companies c ON so.company_id = c.id
WHERE so.company_id IS NOT NULL AND c.id IS NULL;
```

## Rollback

The migration keeps `customer_id_old` column in `sales_orders` for safety. To rollback:

1. Restore `customers` table from backup
2. Restore `customer_id` column in `sales_orders`
3. Revert boolean flags in `companies` (keep `company_type`)

However, **rollback is not recommended** as this migration improves data consistency.

