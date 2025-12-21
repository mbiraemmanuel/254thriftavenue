-- Test Script for RLS Policies
-- Run these queries in Supabase SQL Editor to verify RLS is working
-- 
-- IMPORTANT: These tests assume you have:
-- 1. At least one user with test_mode_enabled = true
-- 2. At least one user with test_mode_enabled = false
-- 3. Some test data in your tables

-- ============================================================================
-- TEST 1: Verify RLS is enabled on tables
-- ============================================================================

SELECT 
  schemaname,
  tablename,
  rowsecurity as rls_enabled
FROM pg_tables 
WHERE schemaname = 'public' 
  AND tablename IN (
    'profiles', 'containers', 'bales', 'customers', 
    'sales_orders', 'skus', 'warehouses', 'daily_fx_rates'
  )
ORDER BY tablename;

-- Expected: All tables should show rls_enabled = true

-- ============================================================================
-- TEST 2: Verify helper functions exist
-- ============================================================================

-- Test get_user_profile function
SELECT * FROM public.get_user_profile();

-- Test is_admin function
SELECT public.is_admin();

-- Test has_role function
SELECT public.has_role(ARRAY['admin', 'manager']);

-- ============================================================================
-- TEST 3: Test as authenticated user (using auth.uid())
-- ============================================================================
-- Note: In Supabase SQL Editor, you're running as the service role
-- To test as a specific user, you'd need to use the Supabase client with user tokens
-- or use SET LOCAL role and SET LOCAL request.jwt.claim.sub

-- Check current user context
SELECT auth.uid() as current_user_id;

-- ============================================================================
-- TEST 4: Verify policies exist
-- ============================================================================

SELECT 
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies 
WHERE schemaname = 'public'
  AND tablename IN (
    'profiles', 'containers', 'bales', 'customers', 
    'sales_orders', 'skus', 'warehouses', 'daily_fx_rates'
  )
ORDER BY tablename, policyname;

-- Expected: Should see multiple policies per table (SELECT, INSERT, UPDATE, etc.)

-- ============================================================================
-- TEST 5: Count policies per table
-- ============================================================================

SELECT 
  tablename,
  COUNT(*) as policy_count
FROM pg_policies 
WHERE schemaname = 'public'
GROUP BY tablename
ORDER BY tablename;

-- Expected: Each table should have at least 1 policy (usually 2-4)

-- ============================================================================
-- TEST 6: Verify test mode isolation logic
-- ============================================================================
-- This query simulates what a test-mode user should see
-- (Note: This won't actually enforce RLS since we're using service role)

-- Count containers by test mode
SELECT 
  is_test,
  COUNT(*) as count
FROM public.containers
GROUP BY is_test;

-- Count bales by test mode
SELECT 
  is_test,
  COUNT(*) as count
FROM public.bales
GROUP BY is_test;

-- Count customers by test mode
SELECT 
  is_test,
  COUNT(*) as count
FROM public.customers
GROUP BY is_test;

-- ============================================================================
-- TEST 7: Check user profiles and their test mode settings
-- ============================================================================

SELECT 
  id,
  full_name,
  role,
  test_mode_enabled,
  created_at
FROM public.profiles
ORDER BY created_at DESC
LIMIT 10;

-- ============================================================================
-- NOTES FOR MANUAL TESTING
-- ============================================================================
--
-- To properly test RLS policies, you need to:
--
-- 1. **Via Supabase Client (Frontend)**:
--    - Create a test user with test_mode_enabled = true
--    - Create a live user with test_mode_enabled = false
--    - Log in as test user and verify they only see is_test = true records
--    - Log in as live user and verify they only see is_test = false records
--
-- 2. **Via Supabase Dashboard (PostgREST)**:
--    - Use the API tab with user JWT tokens (not service role)
--    - Make GET requests to tables and verify filtering
--
-- 3. **Via Direct Database Connection**:
--    - Connect with user credentials (not service role)
--    - Run SELECT queries and verify RLS enforcement
--
-- 4. **Test Role-Based Access**:
--    - Create users with different roles (viewer, warehouse_staff, accountant, manager, admin)
--    - Verify that each role can only perform allowed operations
--    - Verify that admins can see all records regardless of test mode
--
-- ============================================================================

