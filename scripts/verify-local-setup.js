// Local Setup Verification Script
// Run with: node scripts/verify-local-setup.js

const fs = require('fs');
const path = require('path');

console.log('🔍 Verifying Local Setup for 254 Thrift Avenue...\n');

let allPassed = true;

// Check .env.local exists
const envLocalPath = path.join(process.cwd(), '.env.local');
if (fs.existsSync(envLocalPath)) {
  console.log('✅ .env.local file exists');
  
  const envContent = fs.readFileSync(envLocalPath, 'utf8');
  const requiredVars = [
    'NEXT_PUBLIC_SUPABASE_URL',
    'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    'SUPABASE_SERVICE_ROLE_KEY',
    'EXCHANGE_RATE_API_KEY',
    'NEXT_PUBLIC_APP_URL'
  ];
  
  const missingVars = requiredVars.filter(varName => {
    const regex = new RegExp(`^${varName}=`, 'm');
    return !regex.test(envContent);
  });
  
  if (missingVars.length === 0) {
    console.log('✅ All required environment variables are present');
    
    // Check values are not empty
    const emptyVars = requiredVars.filter(varName => {
      const regex = new RegExp(`^${varName}=(.+)$`, 'm');
      const match = envContent.match(regex);
      return !match || !match[1] || match[1].trim() === '';
    });
    
    if (emptyVars.length === 0) {
      console.log('✅ All environment variables have values');
    } else {
      console.log(`❌ Empty environment variables: ${emptyVars.join(', ')}`);
      allPassed = false;
    }
  } else {
    console.log(`❌ Missing environment variables: ${missingVars.join(', ')}`);
    allPassed = false;
  }
} else {
  console.log('❌ .env.local file not found');
  allPassed = false;
}

// Check package.json exists
const packageJsonPath = path.join(process.cwd(), 'package.json');
if (fs.existsSync(packageJsonPath)) {
  console.log('✅ package.json exists');
  
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  const requiredDeps = [
    'next',
    '@supabase/supabase-js',
    '@supabase/auth-helpers-nextjs'
  ];
  
  const missingDeps = requiredDeps.filter(dep => {
    return !packageJson.dependencies || !packageJson.dependencies[dep];
  });
  
  if (missingDeps.length === 0) {
    console.log('✅ All required dependencies are present');
  } else {
    console.log(`❌ Missing dependencies: ${missingDeps.join(', ')}`);
    console.log('   Run: npm install');
    allPassed = false;
  }
} else {
  console.log('❌ package.json not found');
  allPassed = false;
}

// Check key directories exist
const requiredDirs = ['app', 'lib', 'components', 'supabase'];
requiredDirs.forEach(dir => {
  const dirPath = path.join(process.cwd(), dir);
  if (fs.existsSync(dirPath)) {
    console.log(`✅ ${dir}/ directory exists`);
  } else {
    console.log(`❌ ${dir}/ directory not found`);
    allPassed = false;
  }
});

// Check key files exist
const requiredFiles = [
  'app/layout.tsx',
  'app/globals.css',
  'lib/supabaseClient.ts',
  'lib/supabaseServer.ts',
  'lib/supabaseAdmin.ts',
  'supabase/schema.sql'
];

requiredFiles.forEach(file => {
  const filePath = path.join(process.cwd(), file);
  if (fs.existsSync(filePath)) {
    console.log(`✅ ${file} exists`);
  } else {
    console.log(`❌ ${file} not found`);
    allPassed = false;
  }
});

console.log('\n' + '='.repeat(50));
if (allPassed) {
  console.log('✅ All local setup checks passed!');
  console.log('\nNext steps:');
  console.log('1. Run: npm install (if not done)');
  console.log('2. Run: npm run dev');
  console.log('3. Open: http://localhost:3000');
  console.log('4. Test signup/login to verify profile bootstrap');
} else {
  console.log('❌ Some checks failed. Please fix the issues above.');
  process.exit(1);
}

