-- Verification Script for 254 Thrift Avenue Supabase Setup
-- Run this in Supabase SQL Editor to verify all components are installed correctly

-- ============================================
-- 1. Verify Tables Exist
-- ============================================
SELECT 
  'Tables Check' as check_type,
  COUNT(*) as count,
  CASE 
    WHEN COUNT(*) = 17 THEN '✅ PASS - All 17 tables exist'
    ELSE '❌ FAIL - Expected 17 tables, found ' || COUNT(*)::text
  END as status
FROM information_schema.tables 
WHERE table_schema = 'public' 
  AND table_name IN (
    'profiles', 'currencies', 'daily_fx_rates', 'warehouses', 'app_settings',
    'companies', 'contacts', 'skus', 'sku_price_reference',
    'deals', 'deal_lines', 'shipments', 'shipment_lines',
    'bales', 'inventory_movements', 'bills', 'activity_logs'
  );

-- ============================================
-- 2. Verify Helper Functions Exist
-- ============================================
SELECT 
  'Helper Functions Check' as check_type,
  COUNT(*) as count,
  CASE 
    WHEN COUNT(*) = 10 THEN '✅ PASS - All 10 helper functions exist'
    ELSE '❌ FAIL - Expected 10 functions, found ' || COUNT(*)::text
  END as status
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE n.nspname = 'public'
  AND p.proname IN (
    'current_user_id', 'current_profile', 'current_user_role',
    'current_is_test_mode', 'is_admin', 'is_manager',
    'is_warehouse_staff', 'is_accountant', 'is_viewer', 'is_admin_or_manager'
  );

-- ============================================
-- 3. Verify RLS is Enabled on All Tables
-- ============================================
SELECT 
  'RLS Enabled Check' as check_type,
  COUNT(*) as count,
  CASE 
    WHEN COUNT(*) = 17 THEN '✅ PASS - RLS enabled on all 17 tables'
    ELSE '❌ FAIL - Expected 17 tables with RLS, found ' || COUNT(*)::text
  END as status
FROM pg_tables t
JOIN pg_class c ON c.relname = t.tablename
WHERE t.schemaname = 'public'
  AND t.tablename IN (
    'profiles', 'currencies', 'daily_fx_rates', 'warehouses', 'app_settings',
    'companies', 'contacts', 'skus', 'sku_price_reference',
    'deals', 'deal_lines', 'shipments', 'shipment_lines',
    'bales', 'inventory_movements', 'bills', 'activity_logs'
  )
  AND c.relrowsecurity = true;

-- ============================================
-- 4. Verify Policies Exist
-- ============================================
SELECT 
  'Policies Check' as check_type,
  COUNT(*) as count,
  CASE 
    WHEN COUNT(*) >= 40 THEN '✅ PASS - Policies created (' || COUNT(*)::text || ' found)'
    ELSE '❌ FAIL - Expected at least 40 policies, found ' || COUNT(*)::text
  END as status
FROM pg_policies
WHERE schemaname = 'public';

-- ============================================
-- 5. Verify Profile Bootstrap Trigger Exists
-- ============================================
SELECT 
  'Profile Bootstrap Trigger Check' as check_type,
  COUNT(*) as count,
  CASE 
    WHEN COUNT(*) = 1 THEN '✅ PASS - Profile bootstrap trigger exists'
    ELSE '❌ FAIL - Expected 1 trigger, found ' || COUNT(*)::text
  END as status
FROM pg_trigger
WHERE tgname = 'on_auth_user_created';

-- ============================================
-- 6. Verify Profile Bootstrap Function Exists
-- ============================================
SELECT 
  'Profile Bootstrap Function Check' as check_type,
  COUNT(*) as count,
  CASE 
    WHEN COUNT(*) = 1 THEN '✅ PASS - handle_new_user function exists'
    ELSE '❌ FAIL - Expected 1 function, found ' || COUNT(*)::text
  END as status
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE n.nspname = 'public'
  AND p.proname = 'handle_new_user';

-- ============================================
-- 7. Summary Report
-- ============================================
SELECT 
  '=== SETUP VERIFICATION SUMMARY ===' as summary,
  '' as details;

SELECT 
  'Tables' as component,
  COUNT(*) as count,
  '17 expected' as expected
FROM information_schema.tables 
WHERE table_schema = 'public' 
  AND table_name IN (
    'profiles', 'currencies', 'daily_fx_rates', 'warehouses', 'app_settings',
    'companies', 'contacts', 'skus', 'sku_price_reference',
    'deals', 'deal_lines', 'shipments', 'shipment_lines',
    'bales', 'inventory_movements', 'bills', 'activity_logs'
  );

SELECT 
  'Helper Functions' as component,
  COUNT(*) as count,
  '10 expected' as expected
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE n.nspname = 'public'
  AND p.proname IN (
    'current_user_id', 'current_profile', 'current_user_role',
    'current_is_test_mode', 'is_admin', 'is_manager',
    'is_warehouse_staff', 'is_accountant', 'is_viewer', 'is_admin_or_manager'
  );

SELECT 
  'RLS Enabled Tables' as component,
  COUNT(*) as count,
  '17 expected' as expected
FROM pg_tables t
JOIN pg_class c ON c.relname = t.tablename
WHERE t.schemaname = 'public'
  AND t.tablename IN (
    'profiles', 'currencies', 'daily_fx_rates', 'warehouses', 'app_settings',
    'companies', 'contacts', 'skus', 'sku_price_reference',
    'deals', 'deal_lines', 'shipments', 'shipment_lines',
    'bales', 'inventory_movements', 'bills', 'activity_logs'
  )
  AND c.relrowsecurity = true;

SELECT 
  'RLS Policies' as component,
  COUNT(*) as count,
  '40+ expected' as expected
FROM pg_policies
WHERE schemaname = 'public';

SELECT 
  'Profile Bootstrap' as component,
  CASE 
    WHEN EXISTS (
      SELECT 1 FROM pg_trigger WHERE tgname = 'on_auth_user_created'
    ) THEN '✅ Installed'
    ELSE '❌ Missing'
  END as status,
  'Trigger + Function' as expected;

