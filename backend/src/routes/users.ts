import { Router, Request, Response } from 'express';
import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import path from 'path';
import { authenticateUser } from '../middleware/auth';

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

// Get all users with profiles (admin only)
router.get('/', authenticateUser, async (req: Request, res: Response) => {
  try {
    // Only admins can view all users
    if (req.user?.profile?.role !== 'admin') {
      return res.status(403).json({
        success: false,
        error: {
          message: 'Only admins can view all users',
        },
      });
    }

    const supabase = getSupabaseClient();

    // Get all profiles
    const { data: profiles, error } = await supabase
      .from('profiles')
      .select('*')
      .order('full_name', { ascending: true });

    if (error) throw error;

    res.status(200).json({
      success: true,
      data: profiles || [],
    });
  } catch (error: any) {
    console.error('Error fetching users:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to fetch users',
      },
    });
  }
});

// Update user profile (admin only)
router.patch('/:id', authenticateUser, async (req: Request, res: Response) => {
  try {
    // Only admins can update user profiles
    if (req.user?.profile?.role !== 'admin') {
      return res.status(403).json({
        success: false,
        error: {
          message: 'Only admins can update user profiles',
        },
      });
    }

    const supabase = getSupabaseClient();
    const userId = req.user!.id;
    const { id } = req.params;
    const updateData = req.body;

    // Allowed fields for update
    const allowedFields = [
      'full_name',
      'role',
      'default_warehouse_id',
      'preferred_supply_currency',
      'preferred_sales_currency',
      'preferred_reporting_currency',
      'test_mode_enabled',
    ];

    // Filter to only allowed fields
    const filteredData: any = {};
    for (const field of allowedFields) {
      if (updateData[field] !== undefined) {
        filteredData[field] = updateData[field];
      }
    }

    // Add update metadata
    filteredData.updated_by = userId;
    filteredData.updated_at = new Date().toISOString();

    const { data, error } = await supabase
      .from('profiles')
      .update(filteredData)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    res.status(200).json({
      success: true,
      data,
    });
  } catch (error: any) {
    console.error('Error updating user profile:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to update user profile',
      },
    });
  }
});

// Update current user's own profile (self-service)
router.patch('/me', authenticateUser, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const userId = req.user!.id;
    const updateData = req.body;

    // Users can only update these fields on their own profile
    const allowedFields = [
      'full_name',
      'default_warehouse_id',
      'preferred_supply_currency',
      'preferred_sales_currency',
      'preferred_reporting_currency',
    ];

    // Filter to only allowed fields
    const filteredData: any = {};
    for (const field of allowedFields) {
      if (updateData[field] !== undefined) {
        filteredData[field] = updateData[field];
      }
    }

    // Validate currency codes if provided
    const validCurrencies = ['USD', 'KES', 'CNY'];
    if (filteredData.preferred_supply_currency && !validCurrencies.includes(filteredData.preferred_supply_currency)) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'preferred_supply_currency must be one of: USD, KES, CNY',
        },
      });
    }
    if (filteredData.preferred_sales_currency && !validCurrencies.includes(filteredData.preferred_sales_currency)) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'preferred_sales_currency must be one of: USD, KES, CNY',
        },
      });
    }
    if (filteredData.preferred_reporting_currency && !validCurrencies.includes(filteredData.preferred_reporting_currency)) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'preferred_reporting_currency must be one of: USD, KES, CNY',
        },
      });
    }

    // Add update metadata
    filteredData.updated_by = userId;
    filteredData.updated_at = new Date().toISOString();

    const { data, error } = await supabase
      .from('profiles')
      .update(filteredData)
      .eq('id', userId)
      .select()
      .single();

    if (error) throw error;

    res.status(200).json({
      success: true,
      data,
    });
  } catch (error: any) {
    console.error('Error updating user profile:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to update user profile',
      },
    });
  }
});

// Toggle test mode for a user (admin only)
router.patch('/:id/test-mode', authenticateUser, async (req: Request, res: Response) => {
  try {
    // Only admins can toggle test mode
    if (req.user?.profile?.role !== 'admin') {
      return res.status(403).json({
        success: false,
        error: {
          message: 'Only admins can toggle test mode',
        },
      });
    }

    const supabase = getSupabaseClient();
    const userId = req.user!.id;
    const { id } = req.params;
    const { test_mode_enabled } = req.body;

    if (typeof test_mode_enabled !== 'boolean') {
      return res.status(400).json({
        success: false,
        error: {
          message: 'test_mode_enabled must be a boolean',
        },
      });
    }

    const { data, error } = await supabase
      .from('profiles')
      .update({
        test_mode_enabled,
        updated_by: userId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    res.status(200).json({
      success: true,
      data,
      message: `Test mode ${test_mode_enabled ? 'enabled' : 'disabled'} for user`,
    });
  } catch (error: any) {
    console.error('Error toggling test mode:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to toggle test mode',
      },
    });
  }
});

export default router;

