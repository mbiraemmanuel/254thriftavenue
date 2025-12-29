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

/**
 * GET /api/currencies
 * Get all available currencies from the currencies table
 */
router.get('/', authenticateUser, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();

    const { data, error } = await supabase
      .from('currencies')
      .select('code, name')
      .order('code', { ascending: true });

    if (error) {
      console.error('Error fetching currencies:', error);
      throw error;
    }

    res.status(200).json({
      success: true,
      data: data || [],
    });
  } catch (error: any) {
    console.error('Error in currencies route:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to fetch currencies',
      },
    });
  }
});

/**
 * POST /api/currencies
 * Create a new currency (Super Administrator only)
 */
router.post('/', authenticateUser, authorizeRoles(['Super Administrator']), async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const userId = req.user!.id;
    const { code, name } = req.body;

    if (!code || !name) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Currency code and name are required',
        },
      });
    }

    // Check if currency already exists
    const { data: existing, error: checkError } = await supabase
      .from('currencies')
      .select('code')
      .eq('code', code.toUpperCase())
      .single();

    if (checkError && checkError.code !== 'PGRST116') { // PGRST116 = no rows returned
      throw checkError;
    }

    if (existing) {
      return res.status(409).json({
        success: false,
        error: {
          message: `Currency with code "${code.toUpperCase()}" already exists`,
        },
      });
    }

    const { data, error } = await supabase
      .from('currencies')
      .insert({
        code: code.toUpperCase(),
        name: name.trim(),
        created_by: userId,
        updated_by: userId,
      })
      .select('code, name')
      .single();

    if (error) {
      console.error('Error creating currency:', error);
      throw error;
    }

    res.status(201).json({
      success: true,
      data,
    });
  } catch (error: any) {
    console.error('Error in create currency route:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to create currency',
      },
    });
  }
});

/**
 * PATCH /api/currencies/:code
 * Update a currency (Super Administrator only)
 */
router.patch('/:code', authenticateUser, authorizeRoles(['Super Administrator']), async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const userId = req.user!.id;
    const { code } = req.params;
    const { name } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Currency name is required',
        },
      });
    }

    // Check if currency exists
    const { data: existing, error: checkError } = await supabase
      .from('currencies')
      .select('code, name')
      .eq('code', code.toUpperCase())
      .single();

    if (checkError) {
      if (checkError.code === 'PGRST116') {
        return res.status(404).json({
          success: false,
          error: {
            message: `Currency with code "${code.toUpperCase()}" not found`,
          },
        });
      }
      throw checkError;
    }

    // Only update if name changed
    if (existing.name === name.trim()) {
      return res.status(200).json({
        success: true,
        data: existing,
      });
    }

    const { data, error } = await supabase
      .from('currencies')
      .update({
        name: name.trim(),
        updated_by: userId,
        updated_at: new Date().toISOString(),
      })
      .eq('code', code.toUpperCase())
      .select('code, name')
      .single();

    if (error) {
      console.error('Error updating currency:', error);
      throw error;
    }

    res.status(200).json({
      success: true,
      data,
    });
  } catch (error: any) {
    console.error('Error in update currency route:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to update currency',
      },
    });
  }
});

/**
 * DELETE /api/currencies/:code
 * Delete a currency (Super Administrator only)
 */
router.delete('/:code', authenticateUser, authorizeRoles(['Super Administrator']), async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const { code } = req.params;

    // Check if currency exists
    const { data: existing, error: checkError } = await supabase
      .from('currencies')
      .select('code')
      .eq('code', code.toUpperCase())
      .single();

    if (checkError) {
      if (checkError.code === 'PGRST116') {
        return res.status(404).json({
          success: false,
          error: {
            message: `Currency with code "${code.toUpperCase()}" not found`,
          },
        });
      }
      throw checkError;
    }

    // TODO: Check if currency is in use before deleting
    // For now, allow deletion but warn in frontend

    const { error } = await supabase
      .from('currencies')
      .delete()
      .eq('code', code.toUpperCase());

    if (error) {
      console.error('Error deleting currency:', error);
      throw error;
    }

    res.status(200).json({
      success: true,
      message: 'Currency deleted successfully',
    });
  } catch (error: any) {
    console.error('Error in delete currency route:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to delete currency',
      },
    });
  }
});

export default router;

