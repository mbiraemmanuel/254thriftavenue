/**
 * FX Rate Helper Functions
 * 
 * Provides utilities for fetching and using FX rates from the database
 */

import { createClient } from '@supabase/supabase-js';
import { DailyFXRate } from '../types/fx';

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
 * Get FX rate for a specific date, or latest available if date not found
 * @param date ISO date string (YYYY-MM-DD) or null for today
 * @returns FX rate object or null if no rates available
 */
export async function getFXRateForDate(date: string | null = null): Promise<DailyFXRate | null> {
  const supabase = getSupabaseClient();
  const targetDate = date || new Date().toISOString().split('T')[0]; // YYYY-MM-DD

  // First try to get rate for the specified date
  let { data, error } = await supabase
    .from('daily_fx_rates')
    .select('*')
    .eq('rate_date', targetDate)
    .single();

  // If not found, get the latest available rate
  if (error && error.code === 'PGRST116') {
    const latestResult = await supabase
      .from('daily_fx_rates')
      .select('*')
      .order('rate_date', { ascending: false })
      .limit(1)
      .single();

    if (latestResult.error) {
      if (latestResult.error.code === 'PGRST116') {
        // No rates in database
        console.warn('No FX rates found in database');
        return null;
      }
      throw latestResult.error;
    }

    data = latestResult.data;
  } else if (error) {
    throw error;
  }

  return data;
}

/**
 * Get FX rate ID for a specific date, or latest available if date not found
 * @param date ISO date string (YYYY-MM-DD) or null for today
 * @returns FX rate ID or null if no rates available
 */
export async function getFXRateIdForDate(date: string | null = null): Promise<string | null> {
  const rate = await getFXRateForDate(date);
  return rate?.id || null;
}

