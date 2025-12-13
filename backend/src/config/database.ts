import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import path from 'path';

// Load environment variables from root .env file
config({ path: path.resolve(__dirname, '../../.env') });

const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || 'placeholder_key';

// Only throw error in production
if (process.env.NODE_ENV === 'production' && (!supabaseUrl || !supabaseServiceKey || supabaseUrl === 'https://placeholder.supabase.co')) {
  throw new Error('Missing Supabase configuration. Please check your environment variables.');
}

export const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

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

