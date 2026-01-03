import { Router, Request, Response } from 'express';
import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import path from 'path';
import { authenticateUser, authorizeRoles } from '../middleware/auth';
import { CreateFXRateRequest, DailyFXRate } from '../types/fx';
import { fetchExchangeRates } from '../services/exchangeRateService';
import { roundCurrency } from '../utils/currency';

// Helper function to get available currencies (excluding USD)
async function getAvailableCurrencies(supabase: ReturnType<typeof getSupabaseClient>): Promise<string[]> {
  const { data, error } = await supabase
    .from('currencies')
    .select('code')
    .neq('code', 'USD')
    .order('code', { ascending: true });

  if (error) {
    console.error('Error fetching currencies:', error);
    return [];
  }

  return (data || []).map(c => c.code);
}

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

const router = Router();

// Get all FX rates (ordered by date, newest first)
// Returns rates grouped by date with currency rates as nested object
router.get('/', authenticateUser, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();

    const { data, error } = await supabase
      .from('daily_fx_rates')
      .select('*')
      .order('rate_date', { ascending: false })
      .order('currency_code', { ascending: true });

    if (error) throw error;

    // Group rates by date
    const ratesByDate: { [date: string]: any } = {};
    (data || []).forEach((rate: any) => {
      const date = rate.rate_date;
      if (!ratesByDate[date]) {
        ratesByDate[date] = {
          rate_date: date,
          rates: {} as { [currency: string]: number },
          created_at: rate.created_at,
          updated_at: rate.updated_at,
          created_by: rate.created_by,
          updated_by: rate.updated_by,
        };
      }
      ratesByDate[date].rates[rate.currency_code] = rate.value;
    });

    // Convert to array format for frontend
    const processedData = Object.values(ratesByDate);

    res.status(200).json({
      success: true,
      data: processedData,
    });
  } catch (error: any) {
    console.error('Error fetching FX rates:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to fetch FX rates',
      },
    });
  }
});

// Get FX rate for a specific date
// Returns all currency rates for that date as an object
router.get('/date/:date', authenticateUser, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const { date } = req.params;

    // Validate date format (YYYY-MM-DD)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Invalid date format. Use YYYY-MM-DD',
        },
      });
    }

    const { data, error } = await supabase
      .from('daily_fx_rates')
      .select('*')
      .eq('rate_date', date)
      .order('currency_code', { ascending: true });

    if (error) throw error;

    if (!data || data.length === 0) {
      return res.status(404).json({
        success: false,
        error: {
          message: `No FX rate found for date ${date}`,
        },
      });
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

    res.status(200).json({
      success: true,
      data: {
        rate_date: date,
        rates,
        created_at,
        updated_at,
        created_by,
        updated_by,
      },
    });
  } catch (error: any) {
    console.error('Error fetching FX rate by date:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to fetch FX rate',
      },
    });
  }
});

// Get latest FX rate (most recent date)
// Returns all currency rates for the latest date
router.get('/latest', authenticateUser, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();

    // Get the latest date
    const { data: latestDate, error: dateError } = await supabase
      .from('daily_fx_rates')
      .select('rate_date')
      .order('rate_date', { ascending: false })
      .limit(1)
      .single();

    if (dateError) {
      if (dateError.code === 'PGRST116') {
        return res.status(404).json({
          success: false,
          error: {
            message: 'No FX rates found in database',
          },
        });
      }
      throw dateError;
    }

    // Get all rates for that date
    const { data, error } = await supabase
      .from('daily_fx_rates')
      .select('*')
      .eq('rate_date', latestDate.rate_date)
      .order('currency_code', { ascending: true });

    if (error) throw error;

    // Group rates by currency
    const rates: { [currency: string]: number } = {};
    let created_at: string | null = null;
    let updated_at: string | null = null;
    let created_by: string | null = null;
    let updated_by: string | null = null;

    (data || []).forEach((rate: any) => {
      rates[rate.currency_code] = rate.value;
      if (!created_at) created_at = rate.created_at;
      if (!updated_at) updated_at = rate.updated_at;
      if (!created_by) created_by = rate.created_by;
      if (!updated_by) updated_by = rate.updated_by;
    });

    res.status(200).json({
      success: true,
      data: {
        rate_date: latestDate.rate_date,
        rates,
        created_at,
        updated_at,
        created_by,
        updated_by,
      },
    });
  } catch (error: any) {
    console.error('Error fetching latest FX rate:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to fetch latest FX rate',
      },
    });
  }
});

// Get FX rate for today (or latest if today not available)
// Returns all currency rates for today or latest available date
router.get('/today', authenticateUser, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD

    // First try to get today's rates
    let { data, error } = await supabase
      .from('daily_fx_rates')
      .select('*')
      .eq('rate_date', today)
      .order('currency_code', { ascending: true });

    let rateDate = today;
    let isToday = true;

    // If today's rates don't exist, get the latest available
    if (error || !data || data.length === 0) {
      const latestDateResult = await supabase
        .from('daily_fx_rates')
        .select('rate_date')
        .order('rate_date', { ascending: false })
        .limit(1)
        .single();

      if (latestDateResult.error) {
        if (latestDateResult.error.code === 'PGRST116') {
          return res.status(404).json({
            success: false,
            error: {
              message: 'No FX rates found in database',
            },
          });
        }
        throw latestDateResult.error;
      }

      rateDate = latestDateResult.data.rate_date;
      isToday = false;

      const latestRatesResult = await supabase
        .from('daily_fx_rates')
        .select('*')
        .eq('rate_date', rateDate)
        .order('currency_code', { ascending: true });

      if (latestRatesResult.error) throw latestRatesResult.error;
      data = latestRatesResult.data;
    }

    // Group rates by currency
    const rates: { [currency: string]: number } = {};
    let created_at: string | null = null;
    let updated_at: string | null = null;
    let created_by: string | null = null;
    let updated_by: string | null = null;

    (data || []).forEach((rate: any) => {
      rates[rate.currency_code] = rate.value;
      if (!created_at) created_at = rate.created_at;
      if (!updated_at) updated_at = rate.updated_at;
      if (!created_by) created_by = rate.created_by;
      if (!updated_by) updated_by = rate.updated_by;
    });

    res.status(200).json({
      success: true,
      data: {
        rate_date: rateDate,
        rates,
        created_at,
        updated_at,
        created_by,
        updated_by,
      },
      is_today: isToday,
    });
  } catch (error: any) {
    console.error('Error fetching today\'s FX rate:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to fetch FX rate',
      },
    });
  }
});

// Create or update FX rate for a specific date
// Accepts rates object and inserts one row per currency (including USD = 1.0)
router.post('/', authenticateUser, authorizeRoles(['Administrator', 'Manager', 'Super Administrator']), async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const userId = req.user!.id;
    const rateData: CreateFXRateRequest = req.body;

    // Validate required fields
    if (!rateData.rate_date) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'rate_date is required',
        },
      });
    }

    // Validate date format
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rateData.rate_date)) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Invalid date format. Use YYYY-MM-DD',
        },
      });
    }

    // Validate rates object
    const rates = rateData.rates || {};
    
    // Validate at least one rate is provided (excluding USD)
    const nonUsdRates = Object.keys(rates).filter(code => code !== 'USD');
    if (nonUsdRates.length === 0) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'At least one exchange rate must be provided',
        },
      });
    }

    // Validate that USD is not in rates (USD will be added automatically)
    if (rates.USD !== undefined) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'USD is the base currency; direct USD rates cannot be set.',
        },
      });
    }

    // Check if rates for this date already exist
    const { data: existingRates } = await supabase
      .from('daily_fx_rates')
      .select('currency_code')
      .eq('rate_date', rateData.rate_date);

    const hasExisting = existingRates && existingRates.length > 0;

    // Prepare rates to insert/update (including USD = 1.0)
    const ratesToInsert: Array<{
      rate_date: string;
      currency_code: string;
      value: number;
      created_by: string;
      updated_by: string;
    }> = [];

    // Add USD = 1.0
    ratesToInsert.push({
      rate_date: rateData.rate_date,
      currency_code: 'USD',
      value: 1.0,
      created_by: userId,
      updated_by: userId,
    });

    // Add other currencies
    for (const [code, value] of Object.entries(rates)) {
      if (code !== 'USD' && value !== null && value !== undefined) {
        ratesToInsert.push({
          rate_date: rateData.rate_date,
          currency_code: code,
          value: roundCurrency(value, 6),
          created_by: userId,
          updated_by: userId,
        });
      }
    }

    if (hasExisting) {
      // Delete existing rates for this date and insert new ones
      const { error: deleteError } = await supabase
        .from('daily_fx_rates')
        .delete()
        .eq('rate_date', rateData.rate_date);

      if (deleteError) throw deleteError;
    }

    // Insert all rates
    const { data: insertedData, error: insertError } = await supabase
      .from('daily_fx_rates')
      .insert(ratesToInsert)
      .select();

    if (insertError) throw insertError;

    // Group inserted rates by currency for response
    const responseRates: { [currency: string]: number } = {};
    insertedData.forEach((rate: any) => {
      responseRates[rate.currency_code] = rate.value;
    });

    res.status(hasExisting ? 200 : 201).json({
      success: true,
      data: {
        rate_date: rateData.rate_date,
        rates: responseRates,
        created_at: insertedData[0]?.created_at,
        updated_at: insertedData[0]?.updated_at,
        created_by: insertedData[0]?.created_by,
        updated_by: insertedData[0]?.updated_by,
      },
      message: hasExisting ? 'FX rate updated successfully' : 'FX rate created successfully',
    });
  } catch (error: any) {
    console.error('Error creating/updating FX rate:', error);
    
    // Handle unique constraint violation
    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        error: {
          message: 'FX rate for this date and currency already exists',
        },
      });
    }

    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to create/update FX rate',
      },
    });
  }
});

// Manually trigger FX rate fetch from API (Admin/Manager/Super Admin only)
// Fetches rates for all currencies in currencies table and inserts one row per currency
router.post('/fetch-from-api', authenticateUser, authorizeRoles(['Administrator', 'Manager', 'Super Administrator']), async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const userId = req.user!.id;
    const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD

    // Check if today's rates already exist
    const { data: existingRates } = await supabase
      .from('daily_fx_rates')
      .select('currency_code')
      .eq('rate_date', today);

    if (existingRates && existingRates.length > 0) {
      // Get local date for better user understanding
      const localDate = new Date().toLocaleDateString('en-US', { 
        year: 'numeric', 
        month: '2-digit', 
        day: '2-digit' 
      });
      return res.status(409).json({
        success: false,
        error: {
          message: `FX rate for ${today} (${localDate} local time) already exists. Delete it first if you want to refresh.`,
        },
      });
    }

    // Get available currencies (excluding USD)
    const availableCurrencies = await getAvailableCurrencies(supabase);
    
    if (availableCurrencies.length === 0) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'No currencies configured. Please add currencies in Global Settings first.',
        },
      });
    }

    // Fetch rates from API for all available currencies
    const rates = await fetchExchangeRates(availableCurrencies);
    if (!rates || Object.keys(rates).length === 0) {
      return res.status(500).json({
        success: false,
        error: {
          message: 'Failed to fetch exchange rates from API. Check API configuration and try again.',
        },
      });
    }

    // Prepare rates to insert (including USD = 1.0)
    const ratesToInsert: Array<{
      rate_date: string;
      currency_code: string;
      value: number;
      created_by: string;
      updated_by: string;
    }> = [];

    // Add USD = 1.0
    ratesToInsert.push({
      rate_date: today,
      currency_code: 'USD',
      value: 1.0,
      created_by: userId,
      updated_by: userId,
    });

    // Add other currencies from API
    for (const [code, rate] of Object.entries(rates)) {
      if (code !== 'USD' && rate !== null && rate !== undefined) {
        ratesToInsert.push({
          rate_date: today,
          currency_code: code,
          value: roundCurrency(rate, 6),
          created_by: userId,
          updated_by: userId,
        });
      }
    }

    // Insert all rates
    const { data: insertedData, error: insertError } = await supabase
      .from('daily_fx_rates')
      .insert(ratesToInsert)
      .select();

    if (insertError) throw insertError;

    // Group inserted rates by currency for response
    const responseRates: { [currency: string]: number } = {};
    insertedData.forEach((rate: any) => {
      responseRates[rate.currency_code] = rate.value;
    });

    res.status(201).json({
      success: true,
      data: {
        rate_date: today,
        rates: responseRates,
        created_at: insertedData[0]?.created_at,
        updated_at: insertedData[0]?.updated_at,
        created_by: insertedData[0]?.created_by,
        updated_by: insertedData[0]?.updated_by,
      },
      message: 'FX rates fetched from API and stored successfully',
    });
  } catch (error: any) {
    console.error('Error fetching FX rates from API:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to fetch FX rates from API',
      },
    });
  }
});

// Delete FX rate for a specific date (deletes all currency rates for that date)
// Only Administrator and Super Administrator can delete
router.delete('/:date', authenticateUser, authorizeRoles(['Administrator', 'Super Administrator']), async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const { date } = req.params;

    // Validate date format
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Invalid date format. Use YYYY-MM-DD',
        },
      });
    }

    const { error } = await supabase
      .from('daily_fx_rates')
      .delete()
      .eq('rate_date', date);

    if (error) throw error;

    res.status(200).json({
      success: true,
      message: 'FX rate deleted successfully',
    });
  } catch (error: any) {
    console.error('Error deleting FX rate:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to delete FX rate',
      },
    });
  }
});

export default router;

