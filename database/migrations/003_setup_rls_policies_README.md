# Row Level Security (RLS) Policies Migration

## Overview

This migration (`003_setup_rls_policies.sql`) implements comprehensive Row Level Security policies for all tables in the 254 Thrift Avenue database. These policies enforce:

1. **Test Mode Isolation**: Users can only see and create records matching their `test_mode_enabled` status
2. **Role-Based Access Control**: Different roles have different permissions
3. **Defense in Depth**: Database-level security in addition to application-level checks

## Important Notes

### Current Architecture

**The backend currently uses the Supabase Service Role Key**, which **bypasses RLS policies**. This means:

- ✅ Application-level security is enforced in backend routes (via middleware)
- ✅ RLS policies provide defense-in-depth for direct database access
- ✅ RLS policies will be active if the backend switches to user JWT tokens
- ✅ RLS policies protect against direct database queries (SQL injection, etc.)

### When RLS Policies Are Active

RLS policies are enforced when:
- Direct database connections use user JWT tokens (not service role key)
- Frontend makes direct Supabase client queries with user tokens
- Someone connects directly to the database with user credentials

RLS policies are **bypassed** when:
- Backend uses service role key (current implementation)
- Direct database access with service role credentials

## Helper Functions

The migration creates three helper functions:

1. **`get_user_profile()`**: Returns the current user's profile (test_mode_enabled, role)
2. **`is_admin()`**: Checks if the current user is an admin
3. **`has_role(allowed_roles[])`**: Checks if the current user has any of the specified roles

All functions use `SECURITY DEFINER` to ensure they can access the `profiles` table.

## Policy Structure

### Test Mode Tables

For tables with `is_test` column:
- **SELECT**: Users see records where `is_test` matches their `test_mode_enabled`
- **INSERT**: Users can only insert records with `is_test` matching their status
- **UPDATE**: Users can only update records matching their test mode (with role restrictions)
- **Admins**: Always have full access (bypass test mode restrictions)

### Global Tables

For tables without `is_test` (SKUs, warehouses, FX rates, etc.):
- **SELECT**: All authenticated users can view
- **INSERT/UPDATE**: Role-based restrictions (admin, manager, etc.)

## Role Permissions

| Role | Permissions |
|------|-------------|
| **admin** | Full access to everything, bypasses test mode restrictions |
| **manager** | Can manage most business data (containers, sales, deals, etc.) |
| **warehouse_staff** | Can manage inventory-related data (containers, bales, receiving, shipments) |
| **accountant** | Can manage financial data (sales, deals, bills) |
| **viewer** | Read-only access to most data |

## Tables with RLS Enabled

### Test Mode Tables (is_test column)
- `profiles`
- `containers`
- `container_sku_lots`
- `bales`
- `customers`
- `sales_orders`
- `sales_order_lines`
- `inventory_movements`
- `companies`
- `deals`
- `deal_lines`
- `shipments`
- `shipment_lines`
- `bills`
- `contacts`
- `activity_logs`

### Global Tables (no is_test)
- `skus`
- `warehouses`
- `daily_fx_rates`
- `app_settings`
- `sku_price_reference`
- `currencies`

## Testing RLS Policies

To test RLS policies:

1. **Connect as different users** with different roles
2. **Toggle `test_mode_enabled`** in the profiles table
3. **Verify isolation**: Users should only see records matching their test mode
4. **Verify role restrictions**: Users should only be able to perform actions allowed by their role

### Example Test Queries

```sql
-- Connect as a test mode user
SET LOCAL role TO authenticated;
SET LOCAL request.jwt.claim.sub TO '<test-user-id>';

-- Should only see test records
SELECT * FROM containers;  -- Should only return is_test = true records

-- Connect as a live mode user
SET LOCAL request.jwt.claim.sub TO '<live-user-id>';

-- Should only see live records
SELECT * FROM containers;  -- Should only return is_test = false records
```

## Migration Instructions

1. **Review the migration file** to ensure it matches your requirements
2. **Run the migration** in your Supabase SQL editor or via migration tool
3. **Test the policies** with different user roles and test mode settings
4. **Monitor for any issues** in application logs

## Future Considerations

### Switching to User JWT Tokens

If you want RLS policies to be actively enforced by the backend:

1. Modify backend to use user JWT tokens instead of service role key
2. Pass user tokens from frontend to backend
3. Use user tokens for Supabase client creation in backend routes
4. RLS policies will then be automatically enforced

**Trade-offs:**
- ✅ Stronger security (database-level enforcement)
- ✅ Defense against application bugs
- ❌ More complex token management
- ❌ Need to handle token refresh in backend
- ❌ Some operations may require service role (admin functions)

### Current Approach (Service Role)

**Benefits:**
- ✅ Simpler token management
- ✅ Full control in application logic
- ✅ Easy to implement complex business rules
- ✅ Better error messages and logging

**Considerations:**
- ⚠️ Must ensure application-level security is comprehensive
- ⚠️ RLS provides defense-in-depth but not primary enforcement
- ⚠️ Direct database access with service role bypasses RLS

## Troubleshooting

### Policies Not Working

1. **Check if RLS is enabled**: `SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public';`
2. **Verify user authentication**: Ensure `auth.uid()` returns the correct user ID
3. **Check helper functions**: Test `SELECT * FROM get_user_profile();`
4. **Review policy conditions**: Ensure policies match your requirements

### Performance Issues

RLS policies add overhead to queries. If you experience performance issues:

1. **Index `is_test` columns**: Already done in most migrations
2. **Index `profiles.id`**: Should already be indexed (primary key)
3. **Consider policy optimization**: Simplify complex policy conditions
4. **Monitor query performance**: Use `EXPLAIN ANALYZE` to identify bottlenecks

## Security Best Practices

1. **Never disable RLS** on production tables (except for system tables)
2. **Test policies thoroughly** before deploying to production
3. **Review policies regularly** as your application evolves
4. **Document any exceptions** to standard policies
5. **Monitor for policy violations** in application logs

## Related Files

- `backend/src/middleware/auth.ts` - Application-level authentication
- `backend/src/utils/testMode.ts` - Test mode utility functions
- `database/migrations/001_profile_bootstrap.sql` - Profile creation trigger

