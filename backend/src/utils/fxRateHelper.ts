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
 * @returns FX rate object (grouped by date) or null if no rates available
 */
export async function getFXRateForDate(date: string | null = null): Promise<DailyFXRate | null> {
  const supabase = getSupabaseClient();
  const targetDate = date || new Date().toISOString().split('T')[0]; // YYYY-MM-DD

  // First try to get rates for the specified date
  let { data, error } = await supabase
    .from('daily_fx_rates')
    .select('*')
    .eq('rate_date', targetDate)
    .order('currency_code', { ascending: true });

  let rateDate = targetDate;

  // If not found, get the latest available date's rates
  if (error || !data || data.length === 0) {
    const latestDateResult = await supabase
      .from('daily_fx_rates')
      .select('rate_date')
      .order('rate_date', { ascending: false })
      .limit(1)
      .single();

    if (latestDateResult.error) {
      if (latestDateResult.error.code === 'PGRST116') {
        // No rates in database
        console.warn('No FX rates found in database');
        return null;
      }
      throw latestDateResult.error;
    }

    rateDate = latestDateResult.data.rate_date;

    const latestRatesResult = await supabase
      .from('daily_fx_rates')
      .select('*')
      .eq('rate_date', rateDate)
      .order('currency_code', { ascending: true });

    if (latestRatesResult.error) throw latestRatesResult.error;
    data = latestRatesResult.data;
  }

  if (!data || data.length === 0) {
    return null;
  }

  // Group rates by currency
  const rates: { [currency: string]: number } = {};
  let created_at: string | null = null;
  let updated_at: string | null = null;
  let created_by: string | null = null;
  let updated_by: string | null = null;

  data.forEach((rate: any) => {
    rates[rate.currency_code] = rate.value;
    if (!created_at) created_at = rate.created_at;
    if (!updated_at) updated_at = rate.updated_at;
    if (!created_by) created_by = rate.created_by;
    if (!updated_by) updated_by = rate.updated_by;
  });

  return {
    rate_date: rateDate,
    rates,
    created_at: created_at || undefined,
    updated_at: updated_at || undefined,
    created_by: created_by || undefined,
    updated_by: updated_by || undefined,
  };
}

/**
 * Get FX rate ID for a specific date, or latest available if date not found
 * Returns the USD rate's ID for that date (used as primary ID for foreign key references)
 * @param date ISO date string (YYYY-MM-DD) or null for today
 * @returns FX rate ID (USD rate's ID) or null if no rates available
 */
export async function getFXRateIdForDate(date: string | null = null): Promise<string | null> {
  const supabase = getSupabaseClient();
  const targetDate = date || new Date().toISOString().split('T')[0]; // YYYY-MM-DD

  // Try to get USD rate for the specified date
  let { data, error } = await supabase
    .from('daily_fx_rates')
    .select('id')
    .eq('rate_date', targetDate)
    .eq('currency_code', 'USD')
    .single();

  // If not found, get the latest available USD rate
  if (error && error.code === 'PGRST116') {
    const latestDateResult = await supabase
      .from('daily_fx_rates')
      .select('rate_date')
      .order('rate_date', { ascending: false })
      .limit(1)
      .single();

    if (latestDateResult.error) {
      if (latestDateResult.error.code === 'PGRST116') {
        return null;
      }
      throw latestDateResult.error;
    }

    const latestUsdResult = await supabase
      .from('daily_fx_rates')
      .select('id')
      .eq('rate_date', latestDateResult.data.rate_date)
      .eq('currency_code', 'USD')
      .single();

    if (latestUsdResult.error) {
      if (latestUsdResult.error.code === 'PGRST116') {
        return null;
      }
      throw latestUsdResult.error;
    }

    data = latestUsdResult.data;
  } else if (error) {
    throw error;
  }

  return data?.id || null;
}

