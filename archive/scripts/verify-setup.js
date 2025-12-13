//Quick verification script to check environment setup
//Run with: node scripts/verify-setup.js

const requiredEnvVars = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
];

console.log("🔍 Verifying environment setup...\n");

let allPresent = true;

requiredEnvVars.forEach((varName) => {
  const value = process.env[varName];
  if (value) {
    const displayValue =
      varName.includes("KEY") || varName.includes("SECRET")
        ? `${value.substring(0, 10)}...`
        : value;
    console.log(`✅ ${varName}: ${displayValue}`);
  } else {
    console.log(`❌ ${varName}: MISSING`);
    allPresent = false;
  }
});

console.log("\n");

if (allPresent) {
  console.log("✅ All required environment variables are set!");
  console.log("\nNext steps:");
  console.log("1. Verify Supabase project is active");
  console.log("2. Run: npm run dev");
  console.log("3. Test login at http://localhost:3000");
} else {
  console.log("❌ Some environment variables are missing!");
  console.log("\nPlease:");
  console.log("1. Copy .env.local.example to .env.local");
  console.log("2. Fill in your Supabase credentials");
  console.log("3. Run this script again");
  process.exit(1);
}

