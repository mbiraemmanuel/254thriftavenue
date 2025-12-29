import { Router, Request, Response } from 'express';
import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import path from 'path';
import { authenticateUser } from '../middleware/auth';
import { addOrganizationFilter } from '../utils/organizationFilter';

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

// Get bales for labels (with filters)
router.get('/', authenticateUser, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { container_id, warehouse_id, status, sku_id } = req.query;

    let query = supabase
      .from('bales')
      .select(`
        *,
        skus(sku_code, name, category),
        warehouses(name),
        containers(container_code)
      `)
      .eq('is_test', isTest);
    
    query = addOrganizationFilter(query, userRole, userOrgId);

    // Apply filters
    if (container_id) {
      query = query.eq('container_id', container_id as string);
    }
    if (warehouse_id) {
      query = query.eq('warehouse_id', warehouse_id as string);
    }
    if (status) {
      query = query.eq('status', status as string);
    }
    if (sku_id) {
      query = query.eq('sku_id', sku_id as string);
    }

    // Order by bale_code for consistent display
    query = query.order('bale_code', { ascending: true });

    const { data, error } = await query;

    if (error) throw error;

    res.status(200).json({
      success: true,
      data: data || [],
    });
  } catch (error: any) {
    console.error('Error fetching bales:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to fetch bales',
      },
    });
  }
});

export default router;

