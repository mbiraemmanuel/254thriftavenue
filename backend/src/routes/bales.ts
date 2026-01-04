import { Router, Request, Response } from 'express';
import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import path from 'path';
import { authenticateUser, authorizeRoles, blockInactiveOrganizationCRUD } from '../middleware/auth';
import { addOrganizationFilter, getUserOrganizationId } from '../utils/organizationFilter';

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
    const { container_id, warehouse_id, status, sku_id, bale_code } = req.query;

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
    if (bale_code) {
      query = query.eq('bale_code', bale_code as string);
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

// Update bale
router.patch('/:id', authenticateUser, authorizeRoles(['Administrator', 'Manager', 'Warehouse Staff']), blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userId = req.user?.id;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { id } = req.params;

    // Check if bale exists and belongs to user's organization
    let baleCheckQuery = supabase
      .from('bales')
      .select('id')
      .eq('id', id)
      .eq('is_test', isTest);
    
    baleCheckQuery = addOrganizationFilter(baleCheckQuery, userRole, userOrgId);
    const { data: existingBale, error: fetchError } = await baleCheckQuery.single();

    if (fetchError || !existingBale) {
      return res.status(404).json({
        success: false,
        error: 'Bale not found',
      });
    }

    const updateData: any = {
      updated_by: userId,
      updated_at: new Date().toISOString(),
    };

    // Only update provided fields
    if (req.body.shipment_id !== undefined) updateData.shipment_id = req.body.shipment_id || null;
    if (req.body.shipment_line_id !== undefined) updateData.shipment_line_id = req.body.shipment_line_id || null;
    if (req.body.deal_line_id !== undefined) updateData.deal_line_id = req.body.deal_line_id || null;
    if (req.body.warehouse_id !== undefined) updateData.warehouse_id = req.body.warehouse_id || null;
    if (req.body.status !== undefined) updateData.status = req.body.status;
    if (req.body.bale_weight_kg !== undefined) updateData.bale_weight_kg = req.body.bale_weight_kg ? Number(req.body.bale_weight_kg) : null;
    if (req.body.planned_bale_weight_kg !== undefined) updateData.planned_bale_weight_kg = req.body.planned_bale_weight_kg ? Number(req.body.planned_bale_weight_kg) : null;

    let updateQuery = supabase
      .from('bales')
      .update(updateData)
      .eq('id', id);
    
    updateQuery = addOrganizationFilter(updateQuery, userRole, userOrgId);
    const { data: bale, error } = await updateQuery.select().single();

    if (error) throw error;

    res.status(200).json({
      success: true,
      data: bale,
    });
  } catch (error: any) {
    console.error('Error updating bale:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to update bale',
    });
  }
});

export default router;

