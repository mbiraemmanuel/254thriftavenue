import { Router, Request, Response } from 'express';
import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import path from 'path';
import { authenticateUser, authorizeRoles } from '../middleware/auth';
import { CreateFXRateRequest, DailyFXRate } from '../types/fx';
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

const router = Router();

// Get all FX rates (ordered by date, newest first)
// FX rates are global/shared data - same for test and live modes
router.get('/', authenticateUser, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    // Note: FX rates are global, but if schema has is_test, we can optionally filter
    // For now, we'll get all rates (they're the same anyway)

    const { data, error } = await supabase
      .from('daily_fx_rates')
      .select('*')
      .order('rate_date', { ascending: false });

    if (error) throw error;

    res.status(200).json({
      success: true,
      data: data || [],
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
// FX rates are global/shared data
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
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        // No rate found for this date
        return res.status(404).json({
          success: false,
          error: {
            message: `No FX rate found for date ${date}`,
          },
        });
      }
      throw error;
    }

    res.status(200).json({
      success: true,
      data,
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
// FX rates are global/shared data
router.get('/latest', authenticateUser, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();

    const { data, error } = await supabase
      .from('daily_fx_rates')
      .select('*')
      .order('rate_date', { ascending: false })
      .limit(1)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({
          success: false,
          error: {
            message: 'No FX rates found in database',
          },
        });
      }
      throw error;
    }

    res.status(200).json({
      success: true,
      data,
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
// FX rates are global/shared data
router.get('/today', authenticateUser, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD

    // First try to get today's rate
    let { data, error } = await supabase
      .from('daily_fx_rates')
      .select('*')
      .eq('rate_date', today)
      .single();

    // If today's rate doesn't exist, get the latest available
    if (error && error.code === 'PGRST116') {
      const latestResult = await supabase
        .from('daily_fx_rates')
        .select('*')
        .order('rate_date', { ascending: false })
        .limit(1)
        .single();

      if (latestResult.error) {
        if (latestResult.error.code === 'PGRST116') {
          return res.status(404).json({
            success: false,
            error: {
              message: 'No FX rates found in database',
            },
          });
        }
        throw latestResult.error;
      }

      data = latestResult.data;
      error = null;
    }

    if (error) throw error;

    res.status(200).json({
      success: true,
      data,
      is_today: data.rate_date === today,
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
router.post('/', authenticateUser, async (req: Request, res: Response) => {
  try {
    // Only admins and managers can create/update FX rates
    if (!['admin', 'manager'].includes(req.user?.profile?.role || '')) {
      return res.status(403).json({
        success: false,
        error: {
          message: 'Only admins and managers can create/update FX rates',
        },
      });
    }

    const supabase = getSupabaseClient();
    const userId = req.user!.id;
    // FX rates are global - if schema has is_test, we can set it to false or omit it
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

    // Validate at least one rate is provided
    if (!rateData.usd_to_kes && !rateData.usd_to_cny && !rateData.kes_to_cny) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'At least one exchange rate must be provided',
        },
      });
    }

    // Check if rate for this date already exists (FX rates are global)
    const { data: existing } = await supabase
      .from('daily_fx_rates')
      .select('id')
      .eq('rate_date', rateData.rate_date)
      .single();

    if (existing) {
      // Update existing rate
      const { data, error } = await supabase
        .from('daily_fx_rates')
        .update({
          usd_to_kes: rateData.usd_to_kes ?? null,
          usd_to_cny: rateData.usd_to_cny ?? null,
          kes_to_cny: rateData.kes_to_cny ?? null,
          updated_by: userId,
          updated_at: new Date().toISOString(),
        })
        .eq('id', existing.id)
        .select()
        .single();

      if (error) throw error;

      res.status(200).json({
        success: true,
        data,
        message: 'FX rate updated successfully',
      });
    } else {
      // Create new rate (FX rates are global/shared)
      const { data, error } = await supabase
        .from('daily_fx_rates')
        .insert({
          rate_date: rateData.rate_date,
          usd_to_kes: rateData.usd_to_kes ?? null,
          usd_to_cny: rateData.usd_to_cny ?? null,
          kes_to_cny: rateData.kes_to_cny ?? null,
          // Note: If schema has is_test column, omit it or set to false
          // FX rates should be shared across test and live modes
          created_by: userId,
          updated_by: userId,
        })
        .select()
        .single();

      if (error) throw error;

      res.status(201).json({
        success: true,
        data,
        message: 'FX rate created successfully',
      });
    }
  } catch (error: any) {
    console.error('Error creating/updating FX rate:', error);
    
    // Handle unique constraint violation
    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        error: {
          message: 'FX rate for this date already exists',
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

// Manually trigger FX rate fetch from API (Admin/Manager only)
// Useful for testing or manually refreshing rates
router.post('/fetch-from-api', authenticateUser, authorizeRoles(['admin', 'manager']), async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const userId = req.user!.id;
    const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD

    // Check if today's rate already exists (FX rates are global)
    const { data: existingRate } = await supabase
      .from('daily_fx_rates')
      .select('id')
      .eq('rate_date', today)
      .single();

    if (existingRate) {
      return res.status(409).json({
        success: false,
        error: {
          message: `FX rate for today (${today}) already exists. Delete it first if you want to refresh.`,
        },
      });
    }

    // Fetch rates from API
    const rates = await fetchExchangeRates();
    if (!rates) {
      return res.status(500).json({
        success: false,
        error: {
          message: 'Failed to fetch exchange rates from API. Check API configuration and try again.',
        },
      });
    }

    // At least one rate must be available
    if (!rates.usd_to_kes && !rates.usd_to_cny && !rates.kes_to_cny) {
      return res.status(500).json({
        success: false,
        error: {
          message: 'No exchange rates available from API.',
        },
      });
    }

    // Store in database (FX rates are global/shared)
    const { data, error } = await supabase
      .from('daily_fx_rates')
      .insert({
        rate_date: today,
        usd_to_kes: rates.usd_to_kes ? roundCurrency(rates.usd_to_kes, 6) : null,
        usd_to_cny: rates.usd_to_cny ? roundCurrency(rates.usd_to_cny, 6) : null,
        kes_to_cny: rates.kes_to_cny ? roundCurrency(rates.kes_to_cny, 6) : null,
        // Note: If schema has is_test column, omit it or set to false
        // FX rates should be shared across test and live modes
        created_by: userId,
        updated_by: userId,
      })
      .select()
      .single();

    if (error) throw error;

    res.status(201).json({
      success: true,
      data,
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

export default router;

