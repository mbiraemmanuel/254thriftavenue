# Manual Testing Guide for RLS Policies

## Overview

This guide helps you manually test the Row Level Security (RLS) policies to ensure they're working correctly.

## Important Note

**The backend currently uses the Supabase Service Role Key**, which bypasses RLS. This means:
- ✅ RLS policies are active for direct database access
- ✅ RLS policies protect against SQL injection and direct queries
- ⚠️ Backend API routes bypass RLS (they use service role key)
- ⚠️ To test RLS, you need to use user JWT tokens, not service role

## Prerequisites

Before testing, ensure you have:

1. **At least 2 test users**:
   - User A: `test_mode_enabled = true`
   - User B: `test_mode_enabled = false`

2. **Test data**:
   - Some records with `is_test = true`
   - Some records with `is_test = false`

3. **Different roles**:
   - At least one admin user
   - At least one non-admin user (manager, warehouse_staff, etc.)

## Testing Methods

### Method 1: Via Supabase Dashboard (API Tab)

1. **Get User JWT Token**:
   - Log in to your app as a test user
   - Open browser DevTools → Application → Local Storage
   - Find the Supabase auth token (key: `sb-<project-ref>-auth-token`)
   - Copy the `access_token` value

2. **Test in Supabase Dashboard**:
   - Go to Supabase Dashboard → API → REST
   - Set Authorization header: `Bearer <user-jwt-token>`
   - Make GET request to `/rest/v1/containers`
   - Verify you only see records matching the user's test mode

3. **Test Different Users**:
   - Repeat with different user tokens
   - Verify test-mode users only see `is_test = true` records
   - Verify live-mode users only see `is_test = false` records

### Method 2: Via Frontend (Direct Supabase Client)

If your frontend makes any direct Supabase client queries (not through backend API), you can test there:

1. **Log in as test user**:
   - User should have `test_mode_enabled = true`
   - Navigate to pages that query data directly

2. **Verify data isolation**:
   - User should only see records with `is_test = true`
   - Check browser DevTools → Network tab for API calls
   - Verify responses only contain test data

3. **Log in as live user**:
   - User should have `test_mode_enabled = false`
   - Verify they only see records with `is_test = false`

### Method 3: Via SQL Editor (Limited)

The SQL Editor runs as service role, so RLS is bypassed. However, you can:

1. **Verify policies exist**:
   ```sql
   SELECT tablename, policyname, cmd 
   FROM pg_policies 
   WHERE schemaname = 'public';
   ```

2. **Check RLS is enabled**:
   ```sql
   SELECT tablename, rowsecurity 
   FROM pg_tables 
   WHERE schemaname = 'public';
   ```

3. **Test helper functions**:
   ```sql
   SELECT * FROM public.get_user_profile();
   SELECT public.is_admin();
   ```

### Method 4: Create a Test Script (Recommended)

Create a simple Node.js script to test RLS with user tokens:

```javascript
// test-rls.js
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'YOUR_SUPABASE_URL';
const testUserToken = 'USER_JWT_TOKEN_HERE'; // Get from browser localStorage

// Create client with user token (not service role)
const supabase = createClient(supabaseUrl, {
  global: {
    headers: {
      Authorization: `Bearer ${testUserToken}`
    }
  }
});

// Test query
async function testRLS() {
  const { data, error } = await supabase
    .from('containers')
    .select('*');
  
  console.log('Containers:', data);
  console.log('Error:', error);
}

testRLS();
```

## Test Scenarios

### Scenario 1: Test Mode Isolation

**Setup**:
- User A: `test_mode_enabled = true`
- User B: `test_mode_enabled = false`
- Data: 5 containers with `is_test = true`, 3 containers with `is_test = false`

**Test**:
1. Query as User A → Should see 5 containers
2. Query as User B → Should see 3 containers
3. Query as Admin → Should see all 8 containers

### Scenario 2: Role-Based Access

**Setup**:
- User A: `role = 'viewer'`
- User B: `role = 'warehouse_staff'`
- User C: `role = 'admin'`

**Test**:
1. User A tries to INSERT container → Should fail (viewer is read-only)
2. User B tries to INSERT container → Should succeed (warehouse_staff can create)
3. User C tries to INSERT container → Should succeed (admin can do anything)

### Scenario 3: Admin Bypass

**Setup**:
- Admin user with `test_mode_enabled = false`
- Data: Mix of test and live records

**Test**:
1. Query as admin → Should see ALL records (both test and live)
2. Verify admin can insert records with any `is_test` value

### Scenario 4: Global Tables (No Test Mode)

**Setup**:
- Tables: `skus`, `warehouses`, `daily_fx_rates` (no `is_test` column)

**Test**:
1. Any authenticated user should be able to SELECT
2. Only authorized roles (admin, manager) can INSERT/UPDATE

## Expected Results

### Test Mode Tables

| User Test Mode | Record is_test | Should See? |
|----------------|----------------|-------------|
| true           | true           | ✅ Yes      |
| true           | false          | ❌ No       |
| false         | true           | ❌ No       |
| false          | false          | ✅ Yes      |
| admin          | true           | ✅ Yes      |
| admin          | false          | ✅ Yes      |

### Role Permissions

| Role           | SELECT | INSERT | UPDATE | DELETE |
|----------------|--------|--------|--------|--------|
| viewer         | ✅     | ❌     | ❌     | ❌     |
| warehouse_staff| ✅     | ✅*    | ✅*    | ❌     |
| accountant     | ✅     | ✅*    | ✅*    | ❌     |
| manager        | ✅     | ✅     | ✅     | ❌     |
| admin          | ✅     | ✅     | ✅     | ✅     |

*Only for tables relevant to their role

## Troubleshooting

### Issue: Users can see all records

**Possible causes**:
1. RLS not enabled on table
2. Policy not created correctly
3. Using service role key instead of user token

**Solution**:
```sql
-- Check if RLS is enabled
SELECT tablename, rowsecurity FROM pg_tables WHERE tablename = 'containers';

-- Check if policies exist
SELECT policyname FROM pg_policies WHERE tablename = 'containers';

-- Enable RLS if needed
ALTER TABLE containers ENABLE ROW LEVEL SECURITY;
```

### Issue: Helper functions return null

**Possible causes**:
1. User not authenticated (auth.uid() is null)
2. Profile doesn't exist for user

**Solution**:
```sql
-- Check if user has profile
SELECT * FROM profiles WHERE id = auth.uid();

-- Create profile if missing (should be automatic via trigger)
```

### Issue: Policies not working for specific table

**Possible causes**:
1. Policy condition is incorrect
2. Policy conflicts with another policy
3. Using wrong helper function

**Solution**:
```sql
-- View policy details
SELECT * FROM pg_policies WHERE tablename = 'containers';

-- Test policy condition manually
SELECT 
  is_test = (SELECT test_mode_enabled FROM get_user_profile() WHERE user_id = auth.uid())
FROM containers;
```

## Next Steps

After testing:

1. ✅ Document any issues found
2. ✅ Fix any policy problems
3. ✅ Update documentation if needed
4. ✅ Consider switching backend to user tokens for active RLS enforcement (optional)

## Related Files

- `003_setup_rls_policies.sql` - The RLS migration
- `003_setup_rls_policies_README.md` - RLS documentation
- `003_test_rls_policies.sql` - SQL test queries

