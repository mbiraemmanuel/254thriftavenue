import { Router, Request, Response } from 'express';
import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import path from 'path';
import { authenticateUser, authorizeRoles } from '../middleware/auth';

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

// Get app settings (single record - there should only be one)
router.get('/', authenticateUser, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();

    // Get the first (and should be only) app settings record
    const { data, error } = await supabase
      .from('app_settings')
      .select('*')
      .limit(1)
      .single();

    if (error) {
      // If no record exists, return default values
      if (error.code === 'PGRST116') {
        return res.status(200).json({
          success: true,
          data: {
            id: null,
            brand_name: '254 Thrift Avenue',
            primary_color: '#000000',
            secondary_color: '#FFFFFF',
            logo_url: null,
            default_reporting_currency: 'USD',
            default_supply_currency: 'USD',
            default_sales_currency: 'KES',
            invoice_footer_text: null,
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
    console.error('Error fetching app settings:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to fetch app settings',
      },
    });
  }
});

// Update app settings (admin/manager only)
router.put('/', authenticateUser, authorizeRoles(['Administrator', 'Manager', 'Super Administrator']), async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const userId = req.user!.id;
    const {
      brand_name,
      primary_color,
      secondary_color,
      logo_url,
      default_reporting_currency,
      default_supply_currency,
      default_sales_currency,
      invoice_footer_text,
    } = req.body;

    // Validate currency codes
    const validCurrencies = ['USD', 'KES', 'CNY'];
    if (default_reporting_currency && !validCurrencies.includes(default_reporting_currency)) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'default_reporting_currency must be one of: USD, KES, CNY',
        },
      });
    }
    if (default_supply_currency && !validCurrencies.includes(default_supply_currency)) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'default_supply_currency must be one of: USD, KES, CNY',
        },
      });
    }
    if (default_sales_currency && !validCurrencies.includes(default_sales_currency)) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'default_sales_currency must be one of: USD, KES, CNY',
        },
      });
    }

    // Check if settings exist
    const { data: existing, error: fetchError } = await supabase
      .from('app_settings')
      .select('id')
      .limit(1)
      .single();

    const updateData: any = {
      updated_by: userId,
      updated_at: new Date().toISOString(),
    };

    // Only include fields that are provided
    if (brand_name !== undefined) updateData.brand_name = brand_name;
    if (primary_color !== undefined) updateData.primary_color = primary_color;
    if (secondary_color !== undefined) updateData.secondary_color = secondary_color;
    if (logo_url !== undefined) updateData.logo_url = logo_url || null;
    if (default_reporting_currency !== undefined) updateData.default_reporting_currency = default_reporting_currency;
    if (default_supply_currency !== undefined) updateData.default_supply_currency = default_supply_currency;
    if (default_sales_currency !== undefined) updateData.default_sales_currency = default_sales_currency;
    if (invoice_footer_text !== undefined) updateData.invoice_footer_text = invoice_footer_text || null;

    let result;
    if (fetchError && fetchError.code === 'PGRST116') {
      // No record exists, create one
      updateData.created_by = userId;
      const { data, error } = await supabase
        .from('app_settings')
        .insert(updateData)
        .select()
        .single();
      
      if (error) throw error;
      result = data;
    } else {
      // Update existing record
      if (fetchError) throw fetchError;
      
      const { data, error } = await supabase
        .from('app_settings')
        .update(updateData)
        .eq('id', existing.id)
        .select()
        .single();
      
      if (error) throw error;
      result = data;
    }

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error('Error updating app settings:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to update app settings',
      },
    });
  }
});

export default router;

