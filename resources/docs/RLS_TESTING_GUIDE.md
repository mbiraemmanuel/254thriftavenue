# RLS Testing Guide

This guide explains how to test Row Level Security (RLS) policies for the 254 Thrift Avenue application.

## Overview

RLS policies ensure that:
1. **Test Mode Isolation**: Users with `test_mode_enabled = true` only see records where `is_test = true`
2. **Live Mode Isolation**: Users with `test_mode_enabled = false` only see records where `is_test = false`
3. **Role-Based Access**: Users can only perform operations allowed by their role (viewer = read-only, admin = full access, etc.)

## Important Note

**The backend currently uses the Supabase Service Role Key**, which bypasses RLS. This means:
- ✅ RLS policies are active for direct database access
- ✅ RLS policies protect against SQL injection and direct queries
- ⚠️ Backend API routes bypass RLS (they use service role key)
- ⚠️ To test RLS, you need to use user JWT tokens, not service role

## Prerequisites

1. Supabase project set up
2. RLS policies migrated (run `003_setup_rls_policies.sql`)
3. Test data created (both `is_test = true` and `is_test = false` records)
4. Node.js installed (for automated testing script)

## Step 1: Create Test Users

### Option A: Via Supabase Dashboard

1. Go to **Supabase Dashboard** > **Authentication** > **Users**
2. Click **Add User** > **Create New User**
3. Create users with these configurations:

| Email | Password | Role | Test Mode |
|-------|----------|------|-----------|
| test-admin-test@example.com | [password] | admin | true |
| test-admin-live@example.com | [password] | admin | false |
| test-manager-test@example.com | [password] | manager | true |
| test-manager-live@example.com | [password] | manager | false |
| test-warehouse-test@example.com | [password] | warehouse_staff | true |
| test-warehouse-live@example.com | [password] | warehouse_staff | false |
| test-accountant-test@example.com | [password] | accountant | true |
| test-accountant-live@example.com | [password] | accountant | false |
| test-viewer-test@example.com | [password] | viewer | true |
| test-viewer-live@example.com | [password] | viewer | false |

### Option B: Via SQL (After Creating Auth Users)

After creating users via Dashboard, create their profiles using SQL:

```sql
-- Run in Supabase SQL Editor
-- Replace USER_ID with actual user IDs from auth.users

SELECT create_test_user_profile(
  'USER_ID_HERE'::uuid,
  'Test Admin (Test Mode)',
  'admin',
  true
);

-- Repeat for all test users
```

Or use the helper script in `database/migrations/005_rls_testing_script.sql`

## Step 2: Get User JWT Tokens

### Method 1: From Supabase Dashboard

1. Go to **Authentication** > **Users**
2. Click on a user
3. Scroll down to find the **JWT Token** section
4. Copy the token (it's a long string starting with `eyJ...`)

### Method 2: Via API (Programmatic)

```javascript
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const { data, error } = await supabase.auth.signInWithPassword({
  email: 'test-admin-test@example.com',
  password: 'your-password'
});

const userToken = data.session.access_token;
console.log('JWT Token:', userToken);
```

## Step 3: Create Test Data

You need test data in both test and live modes:

```sql
-- Run in Supabase SQL Editor (as service role)

-- Create test mode container
INSERT INTO public.containers (
  container_code, supplier_id, warehouse_id, status, is_test, created_by, updated_by
) VALUES (
  'TEST-CONTAINER-001',
  (SELECT id FROM companies LIMIT 1),
  (SELECT id FROM warehouses LIMIT 1),
  'planned',
  true,  -- Test mode
  (SELECT id FROM profiles WHERE role = 'admin' LIMIT 1),
  (SELECT id FROM profiles WHERE role = 'admin' LIMIT 1)
);

-- Create live mode container
INSERT INTO public.containers (
  container_code, supplier_id, warehouse_id, status, is_test, created_by, updated_by
) VALUES (
  'LIVE-CONTAINER-001',
  (SELECT id FROM companies LIMIT 1),
  (SELECT id FROM warehouses LIMIT 1),
  'planned',
  false,  -- Live mode
  (SELECT id FROM profiles WHERE role = 'admin' LIMIT 1),
  (SELECT id FROM profiles WHERE role = 'admin' LIMIT 1)
);

-- Repeat for other tables (bales, sales_orders, companies, deals, shipments, bills)
```

## Step 4: Run RLS Tests

### Option A: Automated Testing (Recommended)

1. Update `scripts/test-rls.js` with your user JWT tokens:

```javascript
const USER_TOKENS = {
  admin_test: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...', // Actual token
  admin_live: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  // ... etc
};
```

2. Run the test script:

```bash
cd 254thriftavenue
node scripts/test-rls.js
```

3. Review the output and document results in `docs/RLS_TEST_RESULTS.md`

### Option B: Manual Testing via Supabase Client

Create a test script:

```javascript
const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'your-supabase-url';
const USER_JWT_TOKEN = 'your-user-jwt-token'; // NOT service role!

// Create client with user JWT (this enforces RLS)
const supabase = createClient(SUPABASE_URL, USER_JWT_TOKEN);

// Test: User should only see records matching their test_mode_enabled
const { data, error } = await supabase
  .from('containers')
  .select('*');

console.log('Records visible to user:', data?.length);
console.log('All records are test mode:', data?.every(r => r.is_test === true));
```

### Option C: Manual Testing via Supabase Dashboard

**Note:** Supabase SQL Editor runs as service role, so RLS is bypassed. To test RLS, you need to use the REST API or a client library with user JWT tokens.

However, you can verify policies exist:

```sql
-- Check RLS is enabled
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public' 
  AND tablename IN ('containers', 'bales', 'sales_orders');

-- List policies
SELECT tablename, policyname, cmd 
FROM pg_policies 
WHERE schemaname = 'public'
ORDER BY tablename, policyname;
```

## Step 5: Test Scenarios

### Scenario 1: Test Mode Isolation

**Test:** User with `test_mode_enabled = true` should only see test data

1. Get JWT token for test mode user
2. Query containers: `SELECT * FROM containers`
3. **Expected:** Only containers where `is_test = true`
4. **Verify:** All returned records have `is_test = true`

### Scenario 2: Live Mode Isolation

**Test:** User with `test_mode_enabled = false` should only see live data

1. Get JWT token for live mode user
2. Query containers: `SELECT * FROM containers`
3. **Expected:** Only containers where `is_test = false`
4. **Verify:** All returned records have `is_test = false`

### Scenario 3: Role-Based Access - Viewer

**Test:** Viewer role should only be able to SELECT, not INSERT/UPDATE/DELETE

1. Get JWT token for viewer user
2. Try SELECT: Should succeed
3. Try INSERT: Should fail with permission denied
4. Try UPDATE: Should fail with permission denied
5. Try DELETE: Should fail with permission denied

### Scenario 4: Role-Based Access - Warehouse Staff

**Test:** Warehouse staff can INSERT/UPDATE bales and sales_orders, but not containers

1. Get JWT token for warehouse_staff user
2. Try INSERT bale: Should succeed
3. Try UPDATE bale: Should succeed
4. Try INSERT container: Should fail
5. Try UPDATE container: Should fail

### Scenario 5: Cross-Mode Prevention

**Test:** Test mode user cannot insert records with `is_test = false`

1. Get JWT token for test mode user
2. Try INSERT container with `is_test = false`
3. **Expected:** Should fail (RLS policy should prevent this)

## Step 6: Document Results

Fill out `docs/RLS_TEST_RESULTS.md` with:
- Test users created
- Test data created
- Test results for each scenario
- Issues found
- Fixes applied

## Troubleshooting

### Issue: User sees no records

**Possible causes:**
1. User's profile doesn't exist
2. User's `test_mode_enabled` doesn't match any data
3. RLS policy condition is incorrect

**Fix:**
```sql
-- Check user profile
SELECT * FROM profiles WHERE id = 'USER_ID';

-- Check if data exists for user's test mode
SELECT COUNT(*) FROM containers 
WHERE is_test = (SELECT test_mode_enabled FROM profiles WHERE id = 'USER_ID');
```

### Issue: User can see records from wrong test mode

**Possible causes:**
1. RLS policy not enforcing test mode correctly
2. Policy condition has bug

**Fix:**
```sql
-- Check policy condition
SELECT tablename, policyname, qual 
FROM pg_policies 
WHERE tablename = 'containers';

-- Verify policy includes test mode check
```

### Issue: User can perform unauthorized operations

**Possible causes:**
1. Policy allows operation for this role
2. Policy condition is too permissive

**Fix:**
```sql
-- Check policies for the table
SELECT tablename, policyname, cmd, roles, qual
FROM pg_policies 
WHERE tablename = 'containers'
ORDER BY cmd;
```

## Next Steps

After completing RLS testing:

1. ✅ Document all test results
2. ✅ Fix any policy issues found
3. ✅ Re-test after fixes
4. ✅ Update RLS_TEST_RESULTS.md with final status
5. ✅ Consider whether backend should use user tokens (optional - currently uses service role)

## Resources

- RLS Policies: `database/migrations/003_setup_rls_policies.sql`
- Testing Script: `database/migrations/005_rls_testing_script.sql`
- Test Results Template: `docs/RLS_TEST_RESULTS.md`
- Automated Test Script: `scripts/test-rls.js`

