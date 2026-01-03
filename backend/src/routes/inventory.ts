import { Router, Request, Response } from 'express';
import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import path from 'path';
import { authenticateUser, blockInactiveOrganizationCRUD } from '../middleware/auth';
import { addOrganizationFilter } from '../utils/organizationFilter';

//Load environment variables
const envPath = path.resolve(__dirname, '../../.env');
config({ path: envPath });

//Get Supabase client helper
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

//Get bales with filtering, search, and pagination
router.get('/bales', authenticateUser, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;

    //Get query parameters
    const {
      warehouse_id,
      sku_id,
      category,
      grade,
      status,
      container_id,
      search,
      page = '1',
      pageSize = '25',
    } = req.query;

    //Build query
    let query = supabase
      .from('bales')
      .select(`
        *,
        skus(sku_code, name, category),
        warehouses(code, name),
        containers(container_code)
      `, { count: 'exact' })
      .eq('is_test', isTest);
    
    query = addOrganizationFilter(query, userRole, userOrgId);

    //Apply filters
    if (warehouse_id) {
      query = query.eq('warehouse_id', warehouse_id as string);
    }

    if (sku_id) {
      query = query.eq('sku_id', sku_id as string);
    }

    if (category) {
      query = query.eq('skus.category', category as string);
    }

    if (grade) {
      query = query.eq('grade', grade as string);
    }

    if (status) {
      query = query.eq('status', status as string);
    }

    if (container_id) {
      query = query.eq('container_id', container_id as string);
    }

    //Search by bale code
    if (search) {
      query = query.ilike('bale_code', `%${search}%`);
    }

    //Pagination
    const pageNum = parseInt(page as string, 10);
    const pageSizeNum = Math.min(parseInt(pageSize as string, 10), 100); //Max 100
    const from = (pageNum - 1) * pageSizeNum;
    const to = from + pageSizeNum - 1;

    query = query.range(from, to);

    //Order by created_at descending
    query = query.order('created_at', { ascending: false });

    const { data, error, count } = await query;

    if (error) throw error;

    res.status(200).json({
      success: true,
      data: data || [],
      page: pageNum,
      pageSize: pageSizeNum,
      total: count || 0,
    });
  } catch (error: any) {
    console.error('Error fetching inventory bales:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to fetch inventory bales',
    });
  }
});

//Update bale status
router.patch('/bales/:id/status', authenticateUser, blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { id } = req.params;
    const { status } = req.body;
    const userId = req.user?.id;

    if (!status) {
      return res.status(400).json({
        success: false,
        error: 'Status is required',
      });
    }

    //Validate status
    const validStatuses = ['in_stock', 'reserved', 'sold', 'damaged', 'lost'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        error: `Invalid status. Must be one of: ${validStatuses.join(', ')}`,
      });
    }

    //Check if bale exists and belongs to user's organization
    let baleCheckQuery = supabase
      .from('bales')
      .select('id, status')
      .eq('id', id)
      .eq('is_test', isTest);
    
    baleCheckQuery = addOrganizationFilter(baleCheckQuery, userRole, userOrgId);
    const { data: bale, error: fetchError } = await baleCheckQuery.single();

    if (fetchError || !bale) {
      return res.status(404).json({
        success: false,
        error: 'Bale not found',
      });
    }

    //Update status
    let updateQuery = supabase
      .from('bales')
      .update({
        status,
        updated_by: userId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);
    
    updateQuery = addOrganizationFilter(updateQuery, userRole, userOrgId);
    const { data: updatedBale, error: updateError } = await updateQuery.select().single();

    if (updateError) throw updateError;

    res.status(200).json({
      success: true,
      data: updatedBale,
    });
  } catch (error: any) {
    console.error('Error updating bale status:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to update bale status',
    });
  }
});

export default router;

