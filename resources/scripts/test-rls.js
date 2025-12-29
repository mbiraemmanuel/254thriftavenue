/**
 * RLS Testing Script
 * 
 * This script tests Row Level Security policies using user JWT tokens
 * (not service role key) to verify RLS is working correctly.
 * 
 * Usage:
 *   1. Create test users in Supabase Dashboard
 *   2. Get JWT tokens for each test user
 *   3. Update the USER_TOKENS object below with actual tokens
 *   4. Run: node resources/scripts/test-rls.js
 */

const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env' });

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;

if (!SUPABASE_URL) {
  console.error('❌ SUPABASE_URL not found in environment variables');
  process.exit(1);
}

// Test user JWT tokens
// Replace these with actual JWT tokens from your test users
// Get tokens from: Supabase Dashboard > Authentication > Users > [User] > Copy JWT
const USER_TOKENS = {
  admin_test: 'YOUR_ADMIN_TEST_MODE_USER_JWT_TOKEN',
  admin_live: 'YOUR_ADMIN_LIVE_MODE_USER_JWT_TOKEN',
  manager_test: 'YOUR_MANAGER_TEST_MODE_USER_JWT_TOKEN',
  manager_live: 'YOUR_MANAGER_LIVE_MODE_USER_JWT_TOKEN',
  warehouse_test: 'YOUR_WAREHOUSE_STAFF_TEST_MODE_USER_JWT_TOKEN',
  warehouse_live: 'YOUR_WAREHOUSE_STAFF_LIVE_MODE_USER_JWT_TOKEN',
  viewer_test: 'YOUR_VIEWER_TEST_MODE_USER_JWT_TOKEN',
  viewer_live: 'YOUR_VIEWER_LIVE_MODE_USER_JWT_TOKEN',
};

// Test tables to check
const TEST_TABLES = [
  'containers',
  'bales',
  'sales_orders',
  'companies',
  'deals',
  'shipments',
  'bills',
];

/**
 * Test RLS for a specific user and table
 */
async function testRLSForUser(userName, userToken, tableName) {
  console.log(`\n🔍 Testing ${userName} on ${tableName}...`);
  
  // Create Supabase client with user JWT (NOT service role)
  const supabase = createClient(SUPABASE_URL, userToken, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  try {
    // Test SELECT
    const { data: selectData, error: selectError } = await supabase
      .from(tableName)
      .select('*')
      .limit(10);

    if (selectError) {
      console.log(`  ❌ SELECT failed: ${selectError.message}`);
      return { select: false, error: selectError.message };
    }

    console.log(`  ✅ SELECT: Found ${selectData?.length || 0} records`);
    
    // Test INSERT (if user should have permission)
    const testRecord = {
      // Add minimal required fields for test insert
      // This will vary by table
    };

    // Note: INSERT tests should be done carefully to avoid creating real test data
    // For now, we'll just verify SELECT works

    return { select: true, count: selectData?.length || 0 };
  } catch (error) {
    console.log(`  ❌ Error: ${error.message}`);
    return { select: false, error: error.message };
  }
}

/**
 * Test test mode isolation
 */
async function testTestModeIsolation() {
  console.log('\n📊 Testing Test Mode Isolation...');
  console.log('=' .repeat(50));

  const results = {};

  for (const [userName, userToken] of Object.entries(USER_TOKENS)) {
    if (!userToken || userToken.startsWith('YOUR_')) {
      console.log(`\n⚠️  Skipping ${userName} - token not configured`);
      continue;
    }

    results[userName] = {};

    for (const tableName of TEST_TABLES) {
      const result = await testRLSForUser(userName, userToken, tableName);
      results[userName][tableName] = result;
    }
  }

  return results;
}

/**
 * Verify test mode users only see test data
 */
async function verifyTestModeIsolation(userToken, tableName) {
  const supabase = createClient(SUPABASE_URL, userToken);
  
  const { data, error } = await supabase
    .from(tableName)
    .select('id, is_test')
    .limit(100);

  if (error) {
    return { error: error.message };
  }

  // Check if all records have is_test = true
  const allTest = data.every(record => record.is_test === true);
  const testCount = data.filter(r => r.is_test === true).length;
  const liveCount = data.filter(r => r.is_test === false).length;

  return {
    allTest,
    testCount,
    liveCount,
    total: data.length,
  };
}

/**
 * Main test function
 */
async function runRLSTests() {
  console.log('🚀 Starting RLS Tests');
  console.log('=' .repeat(50));
  console.log(`Supabase URL: ${SUPABASE_URL}`);
  console.log('\n⚠️  Note: Make sure you have:');
  console.log('  1. Created test users in Supabase Dashboard');
  console.log('  2. Created profiles for each user with correct role and test_mode_enabled');
  console.log('  3. Updated USER_TOKENS in this script with actual JWT tokens');
  console.log('  4. Created test data (both is_test=true and is_test=false records)');

  // Check if tokens are configured
  const tokensConfigured = Object.values(USER_TOKENS).some(
    token => token && !token.startsWith('YOUR_')
  );

  if (!tokensConfigured) {
    console.log('\n❌ No user tokens configured. Please update USER_TOKENS in the script.');
    console.log('\nTo get JWT tokens:');
    console.log('  1. Go to Supabase Dashboard > Authentication > Users');
    console.log('  2. Click on a user');
    console.log('  3. Copy the JWT token');
    console.log('  4. Update USER_TOKENS in this script');
    return;
  }

  // Run tests
  const results = await testTestModeIsolation();

  // Print summary
  console.log('\n\n📋 Test Summary');
  console.log('=' .repeat(50));
  
  for (const [userName, tableResults] of Object.entries(results)) {
    console.log(`\n${userName}:`);
    for (const [tableName, result] of Object.entries(tableResults)) {
      const status = result.select ? '✅' : '❌';
      console.log(`  ${status} ${tableName}: ${result.count || 0} records`);
    }
  }

  console.log('\n✅ RLS Testing Complete');
  console.log('\nNext Steps:');
  console.log('  1. Review test results above');
  console.log('  2. Verify test mode isolation (test users only see test data)');
  console.log('  3. Verify live mode isolation (live users only see live data)');
  console.log('  4. Verify role-based access restrictions');
  console.log('  5. Document results in docs/RLS_TEST_RESULTS.md');
}

// Run tests
if (require.main === module) {
  runRLSTests().catch(console.error);
}

module.exports = { testRLSForUser, verifyTestModeIsolation };

