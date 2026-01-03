import { Router, Request, Response } from 'express';
import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import path from 'path';
import { authenticateUser, blockInactiveOrganizationCRUD } from '../middleware/auth';
import { CreateSKURequest, UpdateSKURequest } from '../types/sku';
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

// Get all SKUs (filtered by organization)
router.get('/', authenticateUser, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;

    let query = supabase
      .from('skus')
      .select('*');
    
    query = addOrganizationFilter(query, userRole, userOrgId);
    const { data, error } = await query.order('sku_code', { ascending: true });

    if (error) throw error;

    res.status(200).json({
      success: true,
      data,
    });
  } catch (error: any) {
    console.error('Error fetching SKUs:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to fetch SKUs',
      },
    });
  }
});

// Get single SKU by ID
router.get('/:id', authenticateUser, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const { id } = req.params;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;

    let query = supabase
      .from('skus')
      .select('*')
      .eq('id', id);
    
    query = addOrganizationFilter(query, userRole, userOrgId);
    const { data, error } = await query.single();

    if (error) throw error;

    res.status(200).json({
      success: true,
      data,
    });
  } catch (error: any) {
    console.error('Error fetching SKU:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to fetch SKU',
      },
    });
  }
});

// Create new SKU
router.post('/', authenticateUser, blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const userId = req.user!.id;
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const organizationId = getUserOrganizationId(userRole, userOrgId);

    if (!organizationId) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'User must be associated with an organization',
        },
      });
    }

    const skuData: CreateSKURequest = req.body;

    // Validate required fields
    if (!skuData.sku_code || !skuData.name || !skuData.category) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Missing required fields: sku_code, name, category',
        },
      });
    }

    // Generate display number (requires sku_code, skus don't have is_test column so pass false)
    const { data: displayNumberData, error: displayNumberError } = await supabase
      .rpc('generate_display_number', {
        entity_type_param: 'SKU',
        organization_id_param: organizationId,
        is_test_param: false, // SKUs don't have is_test column
        sku_code_param: skuData.sku_code,
      });

    if (displayNumberError || !displayNumberData) {
      return res.status(500).json({
        success: false,
        error: {
          message: `Failed to generate display number: ${displayNumberError?.message || 'Unknown error'}`,
        },
      });
    }

    const { data, error } = await supabase
      .from('skus')
      .insert({
        ...skuData,
        display_number: displayNumberData,
        organization_id: organizationId,
        created_by: userId,
        updated_by: userId,
      })
      .select()
      .single();

    if (error) throw error;

    res.status(201).json({
      success: true,
      data,
    });
  } catch (error: any) {
    console.error('Error creating SKU:', error);
    
    // Handle unique constraint violation
    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        error: {
          message: 'SKU code already exists',
        },
      });
    }

    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to create SKU',
      },
    });
  }
});

// Update SKU
router.patch('/:id', authenticateUser, blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const userId = req.user!.id;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { id } = req.params;
    const updateData: UpdateSKURequest = req.body;

    let updateQuery = supabase
      .from('skus')
      .update({
        ...updateData,
        updated_by: userId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);
    
    updateQuery = addOrganizationFilter(updateQuery, userRole, userOrgId);
    const { data, error } = await updateQuery.select().single();

    if (error) throw error;

    res.status(200).json({
      success: true,
      data,
    });
  } catch (error: any) {
    console.error('Error updating SKU:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to update SKU',
      },
    });
  }
});

// Delete SKU
router.delete('/:id', authenticateUser, blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { id } = req.params;

    //Check if SKU exists and belongs to user's organization
    let skuCheckQuery = supabase
      .from('skus')
      .select('id')
      .eq('id', id);
    
    skuCheckQuery = addOrganizationFilter(skuCheckQuery, userRole, userOrgId);
    const { data: existingSku, error: fetchError } = await skuCheckQuery.single();

    if (fetchError || !existingSku) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'SKU not found',
        },
      });
    }

    let deleteQuery = supabase
      .from('skus')
      .delete()
      .eq('id', id);
    
    deleteQuery = addOrganizationFilter(deleteQuery, userRole, userOrgId);
    const { error } = await deleteQuery;

    if (error) throw error;

    res.status(200).json({
      success: true,
      message: 'SKU deleted successfully',
    });
  } catch (error: any) {
    console.error('Error deleting SKU:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to delete SKU',
      },
    });
  }
});

export default router;

