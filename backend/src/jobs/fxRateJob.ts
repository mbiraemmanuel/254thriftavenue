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

    // Check if today's rates already exist
    const { data: existingRates, error: checkError } = await supabase
      .from('daily_fx_rates')
      .select('currency_code')
      .eq('rate_date', today);

    if (checkError && checkError.code !== 'PGRST116') {
      // PGRST116 means no rows found, which is expected if rate doesn't exist
      console.error('Error checking for existing rates:', checkError);
      return false;
    }

    if (existingRates && existingRates.length > 0) {
      console.log(`FX rates for today (${today}) already exist. Skipping fetch.`);
      return true; // Rates already exist, consider this successful
    }

    // Get available currencies (excluding USD)
    const { data: currencies, error: currenciesError } = await supabase
      .from('currencies')
      .select('code')
      .neq('code', 'USD')
      .order('code', { ascending: true });

    if (currenciesError) {
      console.error('Error fetching currencies:', currenciesError);
      return false;
    }

    if (!currencies || currencies.length === 0) {
      console.warn('No currencies configured. Skipping FX rate fetch.');
      return false;
    }

    const currencyCodes = currencies.map(c => c.code);

    // Fetch rates from API for all available currencies
    const rates = await fetchExchangeRates(currencyCodes);
    if (!rates || Object.keys(rates).length === 0) {
      console.error('Failed to fetch exchange rates from API or no rates returned');
      return false;
    }

    // Prepare rates to insert (including USD = 1.0)
    const ratesToInsert: Array<{
      rate_date: string;
      currency_code: string;
      value: number;
      created_by: null;
      updated_by: null;
    }> = [];

    // Add USD = 1.0
    ratesToInsert.push({
      rate_date: today,
      currency_code: 'USD',
      value: 1.0,
      created_by: null,
      updated_by: null,
    });

    // Add other currencies from API (rounded to 6 decimal places)
    for (const [code, rate] of Object.entries(rates)) {
      if (code !== 'USD' && rate !== null && rate !== undefined) {
        ratesToInsert.push({
          rate_date: today,
          currency_code: code,
          value: roundCurrency(rate, 6),
          created_by: null,
          updated_by: null,
        });
      }
    }

    // Insert all rates
    const { data, error } = await supabase
      .from('daily_fx_rates')
      .insert(ratesToInsert)
      .select();

    if (error) {
      console.error('Error storing FX rates:', error);
      return false;
    }

    console.log(`✅ Successfully fetched and stored ${ratesToInsert.length} FX rates for ${today}`);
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

