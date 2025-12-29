# Multi-Tenancy Migration Summary

## Overview
This migration adds comprehensive multi-tenancy support to the 254 Thrift Avenue application, allowing multiple organizations (tenants) to use the same database while maintaining complete data isolation.

## Migration Files

### 006_add_multitenancy.sql
- Creates `organizations` table
- Adds `organization_id` to all tables that need tenant isolation
- Adds `super_administrator` role to `user_role` enum
- Creates helper functions for organization access control
- Updates RLS policies for profiles and app_settings
- Migrates existing data to default organization

### 007_update_rls_for_multitenancy.sql
- Updates all RLS policies to include organization filtering
- Ensures super admins can see all organizations
- Regular users can only see their own organization's data

## Key Changes

### 1. Organizations Table
```sql
CREATE TABLE public.organizations (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  code text NOT NULL UNIQUE,
  is_active boolean DEFAULT true,
  -- audit fields
);
```

### 2. New Role: super_administrator
- Can see and manage all organizations
- Can view all data across all tenants
- Only role that can create/manage organizations

### 3. Organization ID Added To:
- `profiles` - Each user belongs to an organization
- `app_settings` - One settings record per organization
- `companies` - Companies are organization-specific
- `contacts` - Contacts inherit organization from company
- `warehouses` - Warehouses are organization-specific
- `skus` - SKUs are organization-specific
- `containers` - Containers are organization-specific
- `container_sku_lots` - Container lots are organization-specific
- `bales` - Bales are organization-specific
- `deals` - Deals are organization-specific
- `deal_lines` - Deal lines are organization-specific
- `shipments` - Shipments are organization-specific
- `shipment_lines` - Shipment lines are organization-specific
- `sales_orders` - Sales orders are organization-specific
- `sales_order_lines` - Sales order lines are organization-specific
- `bills` - Bills are organization-specific
- `inventory_movements` - Inventory movements are organization-specific
- `sku_price_reference` - Price references are organization-specific
- `activity_logs` - Activity logs are organization-specific

### 4. Tables NOT Getting organization_id:
- `currencies` - Global reference data
- `daily_fx_rates` - Global reference data (same rates for all)

## RLS Policy Pattern

### For Regular Users:
```sql
USING (
  is_test = (SELECT test_mode_enabled FROM public.get_user_profile() WHERE user_id = auth.uid())
  AND (
    public.is_super_admin()
    OR organization_id = public.get_user_organization_id()
  )
)
```

### For Super Admins:
- Can see all organizations
- Can see all data regardless of organization_id
- Can create/manage organizations

## Helper Functions

### `is_super_admin()`
Returns true if current user has `super_administrator` role.

### `get_user_organization_id()`
Returns the organization_id of the current user.

### `can_access_organization(check_org_id uuid)`
Returns true if user is super_admin OR user's organization matches.

### Updated `is_admin()`
Now includes `super_administrator` in admin checks.

## Data Migration

All existing data is migrated to a default organization:
- Code: `DEFAULT`
- Name: `Default Organization`
- All existing records get `organization_id` set to this default org

## Next Steps

### Backend Updates Required:
1. Update all routes to filter by `organization_id` from user's profile
2. Add organization context to API requests
3. Update authentication middleware to include organization_id
4. Add organization management routes (super admin only)

### Frontend Updates Required:
1. Add organization_id to user profile type
2. Update API calls to include organization context
3. Add organization selector for super admins
4. Update all forms to set organization_id on create
5. Filter dropdowns by organization

### Testing:
1. Test that regular users can only see their organization's data
2. Test that super admins can see all organizations
3. Test that RLS policies prevent cross-organization access
4. Test that new records get correct organization_id

## Breaking Changes

⚠️ **Important**: This is a breaking change that requires:
1. Running migrations 006 and 007
2. Updating all backend routes
3. Updating all frontend components
4. Migrating existing data to default organization

## Rollback

If needed, rollback would require:
1. Removing organization_id columns from all tables
2. Dropping organizations table
3. Removing super_administrator from enum
4. Reverting RLS policies
5. This is complex and should be avoided if possible

