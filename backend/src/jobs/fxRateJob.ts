/**
 * FX Rate Daily Fetch Job
 * 
 * Scheduled job to automatically fetch and store daily FX rates from ExchangeRate API.
 * Runs once per day and only fetches if today's rate doesn't already exist.
 */

import * as cron from 'node-cron';
import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import path from 'path';
import { fetchExchangeRates } from '../services/exchangeRateService';
import { roundCurrency } from '../utils/currency';

// Load environment variables
const envPath = path.resolve(__dirname, '../../.env');
config({ path: envPath });

// Get Supabase client helper
const getSupabaseClient = () => {
  let supabaseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
  supabaseUrl = supabaseUrl.replace(/\/+$/, '');
  const supabaseServiceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  
  if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error('Supabase configuration missing');
  }
  
  return createClient(supabaseUrl, supabaseServiceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
};

/**
 * Fetch and store today's FX rates
 * FX rates are global/shared data - same rates for test and live modes
 * @returns true if successful, false otherwise
 */
async function fetchAndStoreTodayRates(): Promise<boolean> {
  try {
    const supabase = getSupabaseClient();
    const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD

    // Check if today's rate already exists (FX rates are global, no test mode separation)
    const { data: existingRate, error: checkError } = await supabase
      .from('daily_fx_rates')
      .select('id')
      .eq('rate_date', today)
      .single();

    if (checkError && checkError.code !== 'PGRST116') {
      // PGRST116 means no rows found, which is expected if rate doesn't exist
      console.error('Error checking for existing rate:', checkError);
      return false;
    }

    if (existingRate) {
      console.log(`FX rate for today (${today}) already exists. Skipping fetch.`);
      return true; // Rate already exists, consider this successful
    }

    // Fetch rates from API
    const rates = await fetchExchangeRates();
    if (!rates) {
      console.error('Failed to fetch exchange rates from API');
      return false;
    }

    // At least one rate must be available
    if (!rates.usd_to_kes && !rates.usd_to_cny && !rates.kes_to_cny) {
      console.error('No exchange rates available from API');
      return false;
    }

    // Store in database (FX rates are global, no is_test column needed)
    // Note: If your schema has is_test column, you can set it to false or null
    // but ideally FX rates should be shared across test and live modes
    const { data, error } = await supabase
      .from('daily_fx_rates')
      .insert({
        rate_date: today,
        usd_to_kes: rates.usd_to_kes ? roundCurrency(rates.usd_to_kes, 6) : null,
        usd_to_cny: rates.usd_to_cny ? roundCurrency(rates.usd_to_cny, 6) : null,
        kes_to_cny: rates.kes_to_cny ? roundCurrency(rates.kes_to_cny, 6) : null,
        created_by: null, // System-generated
        updated_by: null,
      })
      .select()
      .single();

    if (error) {
      console.error('Error storing FX rate:', error);
      return false;
    }

    console.log(`✅ Successfully fetched and stored FX rates for ${today}`);
    return true;
  } catch (error: any) {
    console.error('Error in fetchAndStoreTodayRates:', error);
    return false;
  }
}

/**
 * Main job function that fetches rates once per day (global/shared)
 */
async function runFXRateJob(): Promise<void> {
  console.log('🔄 Starting daily FX rate fetch job...');
  const startTime = Date.now();

  // Fetch once - FX rates are global/shared data
  const result = await fetchAndStoreTodayRates();

  const duration = Date.now() - startTime;
  
  if (result) {
    console.log(`✅ FX rate job completed successfully in ${duration}ms`);
  } else {
    console.warn(`⚠️ FX rate job completed with failures in ${duration}ms`);
  }
}

/**
 * Start the scheduled job
 * Runs daily at 2:00 AM UTC (configurable via cron expression)
 * 
 * Cron expression: '0 2 * * *' means:
 * - 0: minute 0
 * - 2: hour 2 (2 AM)
 * - *: every day of month
 * - *: every month
 * - *: every day of week
 * 
 * @returns The scheduled task, or undefined if API is not configured
 */
export function startFXRateJob(): cron.ScheduledTask | undefined {
  // Check if ExchangeRate API is configured
  const apiKey = process.env.EXCHANGE_RATE_API_KEY?.trim();
  const apiUrl = process.env.EXCHANGE_RATE_API_URL?.trim();

  if (!apiKey || !apiUrl) {
    console.warn('⚠️ ExchangeRate API not configured. FX rate auto-fetch job will not run.');
    console.warn('   Set EXCHANGE_RATE_API_KEY and EXCHANGE_RATE_API_URL in .env to enable automatic fetching.');
    return undefined;
  }

  // Run immediately on startup (in case server was down during scheduled time)
  console.log('🚀 Running initial FX rate fetch on startup...');
  runFXRateJob().catch((error) => {
    console.error('Error running initial FX rate fetch:', error);
  });

  // Schedule daily job at 2:00 AM UTC
  // You can change this to your preferred time, e.g., '0 6 * * *' for 6 AM UTC
  const cronExpression = '0 2 * * *'; // 2:00 AM UTC daily
  
  console.log(`📅 Scheduling daily FX rate fetch job (runs at 2:00 AM UTC daily)...`);
  
  const job = cron.schedule(cronExpression, async () => {
    await runFXRateJob();
  }, {
    scheduled: true,
    timezone: 'UTC',
  });

  console.log('✅ FX rate scheduled job started successfully');
  
  // Return the job so it can be stopped if needed
  return job;
}

/**
 * Stop the scheduled job (useful for graceful shutdown)
 */
export function stopFXRateJob(job: cron.ScheduledTask): void {
  if (job) {
    job.stop();
    console.log('🛑 FX rate scheduled job stopped');
  }
}

