import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import path from 'path';
import fs from 'fs';

// Load environment variables from root .env file
// When running via ts-node from root: process.cwd() = root, __dirname = backend/src/config
// When running via ts-node from backend: process.cwd() = backend, __dirname = backend/src/config
// When compiled: __dirname = backend/dist/config

console.log('🔍 Environment loading debug:');
console.log('   process.cwd():', process.cwd());
console.log('   __dirname:', __dirname);

// Try multiple possible paths to find the .env file
const possiblePaths = [
  path.resolve(__dirname, '../../.env'), // From backend/src/config -> root/.env
  path.resolve(process.cwd(), '.env'), // Current working directory
  path.resolve(process.cwd(), '../.env'), // Parent of current directory
  path.resolve(__dirname, '../../../.env'), // From backend/src/config -> root/.env (alternative)
];

console.log('   Trying paths:');
possiblePaths.forEach((p, i) => {
  console.log(`   ${i + 1}. ${p} - ${fs.existsSync(p) ? 'EXISTS' : 'NOT FOUND'}`);
});

let envPath = possiblePaths[0];
let envLoaded = false;

// Try each path until we find the .env file
for (const tryPath of possiblePaths) {
  if (fs.existsSync(tryPath)) {
    envPath = tryPath;
    const envResult = config({ path: tryPath });
    if (envResult.parsed && Object.keys(envResult.parsed).length > 0) {
      console.log('✅ Loaded .env from:', tryPath);
      console.log('   Loaded variables:', Object.keys(envResult.parsed).join(', '));
      envLoaded = true;
      break;
    } else {
      console.log('⚠️  .env file found but no variables parsed from:', tryPath);
    }
  }
}

// Also try loading from default locations as fallback
if (!envLoaded) {
  console.log('⚠️  Trying default dotenv.config()...');
  const defaultResult = config();
  if (defaultResult.parsed && Object.keys(defaultResult.parsed).length > 0) {
    console.log('✅ Loaded .env from default location');
    envLoaded = true;
  } else {
    config({ path: path.resolve(process.cwd(), '../.env') });
  }
}

// Try both SUPABASE_URL and NEXT_PUBLIC_SUPABASE_URL, remove trailing slash
let supabaseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
supabaseUrl = supabaseUrl.replace(/\/+$/, ''); // Remove all trailing slashes
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

// Log configuration status (without exposing keys)
console.log('📋 Backend Configuration:');
console.log('   .env file path:', envPath);
console.log('   SUPABASE_URL env var:', process.env.SUPABASE_URL ? '✓ Set' : '✗ Missing');
console.log('   NEXT_PUBLIC_SUPABASE_URL env var:', process.env.NEXT_PUBLIC_SUPABASE_URL ? '✓ Set' : '✗ Missing');
console.log('   Using Supabase URL:', supabaseUrl ? `✓ ${supabaseUrl.substring(0, 40)}...` : '✗ Missing');
console.log('   SUPABASE_SERVICE_ROLE_KEY:', supabaseServiceKey ? '✓ Set' : '✗ Missing');

if (!supabaseUrl || supabaseUrl === '' || supabaseServiceKey === '') {
  console.error('❌ ERROR: Supabase configuration missing!');
  console.error('   Please ensure your .env file contains:');
  console.error('   SUPABASE_URL=https://your-project.supabase.co');
  console.error('   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key');
  console.error('   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co');
  console.error('   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key');
}

// Only throw error in production
if (process.env.NODE_ENV === 'production' && (!supabaseUrl || !supabaseServiceKey)) {
  throw new Error('Missing Supabase configuration. Please check your environment variables.');
}

// Only create Supabase client if we have valid credentials
// Otherwise, create a dummy client that will fail gracefully
let supabaseClient: ReturnType<typeof createClient>;

if (supabaseUrl && supabaseServiceKey && supabaseUrl !== '' && supabaseServiceKey !== '') {
  supabaseClient = createClient(supabaseUrl, supabaseServiceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
  console.log('✅ Supabase client initialized');
} else {
  // Create a dummy client that will fail with a clear error
  console.warn('⚠️  Creating Supabase client with placeholder values (will fail on use)');
  supabaseClient = createClient('https://placeholder.supabase.co', 'placeholder_key', {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export const supabase = supabaseClient;

export const connectDatabase = async (): Promise<void> => {
  try {
    // Skip database connection in development if no real credentials
    if (process.env.NODE_ENV === 'development' && (!supabaseUrl || supabaseUrl === 'https://placeholder.supabase.co')) {
      console.log('⚠️  Development mode: Skipping database connection (no real Supabase credentials)');
      return;
    }
    
    // Test the connection with a simple query
    const { data, error } = await supabase.from('profiles').select('id').limit(1);
    
    if (error) {
      throw error;
    }
    
    console.log('✅ Connected to Supabase database successfully');
  } catch (error) {
    console.error('❌ Failed to connect to database:', error);
    if (process.env.NODE_ENV === 'production') {
      throw error;
    } else {
      console.log('⚠️  Development mode: Continuing without database connection');
    }
  }
};

