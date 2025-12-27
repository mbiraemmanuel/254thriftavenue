-- RLS Testing Script
-- This script helps create test users and verify RLS policies are working correctly
-- Run this in Supabase SQL Editor (as service role) to set up test users

-- ============================================
-- STEP 1: Create Test Users with Different Roles
-- ============================================

-- Note: In Supabase, users are created via Auth API, not SQL
-- This script assumes users already exist in auth.users
-- You'll need to create users via Supabase Dashboard or Auth API first

-- Helper function to create test user profiles
-- Usage: Call this after creating users via Auth API
CREATE OR REPLACE FUNCTION create_test_user_profile(
  user_id uuid,
  user_full_name text,
  user_role text,
  test_mode boolean
) RETURNS void AS $$
BEGIN
  INSERT INTO public.profiles (
    id,
    full_name,
    role,
    test_mode_enabled,
    created_by,
    updated_by
  ) VALUES (
    user_id,
    user_full_name,
    user_role::public.user_role,
    test_mode,
    user_id,
    user_id
  )
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    role = EXCLUDED.role,
    test_mode_enabled = EXCLUDED.test_mode_enabled,
    updated_by = EXCLUDED.updated_by,
    updated_at = now();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- STEP 2: Create Test Data for RLS Testing
-- ============================================

-- Create test containers (is_test = true)
-- Note: Replace 'YOUR_ADMIN_USER_ID' with actual admin user ID
DO $$
DECLARE
  admin_user_id uuid;
BEGIN
  -- Get an admin user (or use a specific one)
  SELECT id INTO admin_user_id FROM public.profiles WHERE role = 'admin' LIMIT 1;
  
  IF admin_user_id IS NULL THEN
    RAISE NOTICE 'No admin user found. Please create an admin user first.';
    RETURN;
  END IF;

  -- Create test warehouse if it doesn't exist
  INSERT INTO public.warehouses (id, name, code, is_active, created_by, updated_by)
  VALUES (
    gen_random_uuid(),
    'Test Warehouse',
    'TEST-WH-001',
    true,
    admin_user_id,
    admin_user_id
  )
  ON CONFLICT (code) DO NOTHING;

  RAISE NOTICE 'Test data setup complete. Admin user ID: %', admin_user_id;
END $$;

-- ============================================
-- STEP 3: Verification Queries
-- ============================================

-- Check if RLS is enabled on all tables
SELECT 
  schemaname,
  tablename,
  rowsecurity as rls_enabled
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename NOT LIKE 'pg_%'
ORDER BY tablename;

-- List all RLS policies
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
ORDER BY tablename, policyname;

-- Count policies per table
SELECT 
  tablename,
  COUNT(*) as policy_count
FROM pg_policies
WHERE schemaname = 'public'
GROUP BY tablename
ORDER BY tablename;

-- Check helper function exists
SELECT 
  proname as function_name,
  pg_get_functiondef(oid) as definition
FROM pg_proc
WHERE proname LIKE '%test_mode%' OR proname LIKE '%user_role%'
ORDER BY proname;

-- ============================================
-- STEP 4: Test Mode Isolation Verification
-- ============================================

-- This query shows test vs live data counts
-- Run as service role to see all data
SELECT 
  'containers' as table_name,
  is_test,
  COUNT(*) as record_count
FROM public.containers
GROUP BY is_test
UNION ALL
SELECT 
  'bales' as table_name,
  is_test,
  COUNT(*) as record_count
FROM public.bales
GROUP BY is_test
UNION ALL
SELECT 
  'sales_orders' as table_name,
  is_test,
  COUNT(*) as record_count
FROM public.sales_orders
GROUP BY is_test
UNION ALL
SELECT 
  'companies' as table_name,
  is_test,
  COUNT(*) as record_count
FROM public.companies
GROUP BY is_test
UNION ALL
SELECT 
  'deals' as table_name,
  is_test,
  COUNT(*) as record_count
FROM public.deals
GROUP BY is_test
UNION ALL
SELECT 
  'shipments' as table_name,
  is_test,
  COUNT(*) as record_count
FROM public.shipments
GROUP BY is_test
UNION ALL
SELECT 
  'bills' as table_name,
  is_test,
  COUNT(*) as record_count
FROM public.bills
GROUP BY is_test
ORDER BY table_name, is_test;

-- ============================================
-- STEP 5: Role-Based Access Verification
-- ============================================

-- Check user roles distribution
SELECT 
  role,
  test_mode_enabled,
  COUNT(*) as user_count
FROM public.profiles
GROUP BY role, test_mode_enabled
ORDER BY role, test_mode_enabled;

-- ============================================
-- NOTES FOR MANUAL TESTING
-- ============================================

-- To properly test RLS with user JWT tokens:
-- 1. Create users via Supabase Auth API or Dashboard
-- 2. Create profiles using create_test_user_profile() function
-- 3. Get JWT tokens for each test user
-- 4. Use Supabase client with user JWT (not service role) to test queries
-- 5. Verify test_mode users only see is_test = true records
-- 6. Verify live_mode users only see is_test = false records
-- 7. Verify role-based restrictions (viewers can only SELECT, etc.)

-- Example Node.js test script structure:
-- const { createClient } = require('@supabase/supabase-js');
-- const supabase = createClient(SUPABASE_URL, userJWT); // Use user JWT, not service role
-- const { data, error } = await supabase.from('containers').select('*');
-- // Should only return records matching user's test_mode_enabled flag

