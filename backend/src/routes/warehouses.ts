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

// Get all warehouses (with optional active filter)
router.get('/', authenticateUser, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const { active_only } = req.query;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;

    let query = supabase
      .from('warehouses')
      .select('*')
      .order('name', { ascending: true });

    // Filter by active status if requested
    if (active_only === 'true') {
      query = query.eq('is_active', true);
    }

    query = addOrganizationFilter(query, userRole, userOrgId);
    const { data, error } = await query;

    if (error) throw error;

    res.status(200).json({
      success: true,
      data: data || [],
    });
  } catch (error: any) {
    console.error('Error fetching warehouses:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to fetch warehouses',
      },
    });
  }
});

// Get single warehouse by ID
router.get('/:id', authenticateUser, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const { id } = req.params;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;

    let query = supabase
      .from('warehouses')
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
    console.error('Error fetching warehouse:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to fetch warehouse',
      },
    });
  }
});

// Create warehouse (admin/manager only)
router.post('/', authenticateUser, authorizeRoles(['Administrator', 'Manager']), blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const userId = req.user!.id;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const organizationId = getUserOrganizationId(userRole, userOrgId);
    const { name, code, location } = req.body;

    if (!organizationId) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'User must be associated with an organization',
        },
      });
    }

    if (!name || !code) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'name and code are required',
        },
      });
    }

    // Check if code already exists within the organization
    let existingQuery = supabase
      .from('warehouses')
      .select('id')
      .eq('code', code);
    
    existingQuery = addOrganizationFilter(existingQuery, userRole, userOrgId);
    const { data: existing } = await existingQuery.single();

    if (existing) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'A warehouse with this code already exists',
        },
      });
    }

    // Generate display number (warehouses don't have is_test column, so pass false)
    const { data: displayNumberData, error: displayNumberError } = await supabase
      .rpc('generate_display_number', {
        entity_type_param: 'WH',
        organization_id_param: organizationId,
        is_test_param: false, // Warehouses don't have is_test column
        sku_code_param: null,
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
      .from('warehouses')
      .insert({
        display_number: displayNumberData,
        name,
        code,
        location: location || null,
        organization_id: organizationId,
        is_active: true,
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
    console.error('Error creating warehouse:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to create warehouse',
      },
    });
  }
});

// Update warehouse (admin/manager only)
router.patch('/:id', authenticateUser, authorizeRoles(['Administrator', 'Manager']), blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const userId = req.user!.id;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { id } = req.params;
    const { name, code, location, is_active } = req.body;

    const updateData: any = {
      updated_by: userId,
      updated_at: new Date().toISOString(),
    };

    if (name !== undefined) updateData.name = name;
    if (code !== undefined) updateData.code = code;
    if (location !== undefined) updateData.location = location;
    if (is_active !== undefined) updateData.is_active = is_active;

    // If code is being updated, check for duplicates within organization
    if (code) {
      let existingQuery = supabase
        .from('warehouses')
        .select('id')
        .eq('code', code)
        .neq('id', id);
      
      existingQuery = addOrganizationFilter(existingQuery, userRole, userOrgId);
      const { data: existing } = await existingQuery.single();

      if (existing) {
        return res.status(400).json({
          success: false,
          error: {
            message: 'A warehouse with this code already exists',
          },
        });
      }
    }

    let updateQuery = supabase
      .from('warehouses')
      .update(updateData)
      .eq('id', id);
    
    updateQuery = addOrganizationFilter(updateQuery, userRole, userOrgId);
    const { data, error } = await updateQuery.select().single();

    if (error) throw error;

    res.status(200).json({
      success: true,
      data,
    });
  } catch (error: any) {
    console.error('Error updating warehouse:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to update warehouse',
      },
    });
  }
});

// Delete warehouse (admin only - soft delete by setting is_active to false)
router.delete('/:id', authenticateUser, authorizeRoles(['Administrator']), blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const userId = req.user!.id;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { id } = req.params;

    //Check if warehouse exists and belongs to user's organization
    let warehouseCheckQuery = supabase
      .from('warehouses')
      .select('id')
      .eq('id', id);
    
    warehouseCheckQuery = addOrganizationFilter(warehouseCheckQuery, userRole, userOrgId);
    const { data: existingWarehouse, error: fetchError } = await warehouseCheckQuery.single();

    if (fetchError || !existingWarehouse) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Warehouse not found',
        },
      });
    }

    // Soft delete by setting is_active to false
    let updateQuery = supabase
      .from('warehouses')
      .update({
        is_active: false,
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
      message: 'Warehouse deactivated successfully',
    });
  } catch (error: any) {
    console.error('Error deleting warehouse:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to delete warehouse',
      },
    });
  }
});

export default router;

