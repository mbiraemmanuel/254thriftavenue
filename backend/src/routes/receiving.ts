import { Router, Request, Response } from 'express';
import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import path from 'path';
import { authenticateUser, blockInactiveOrganizationCRUD } from '../middleware/auth';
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

// Get container receiving status
router.get('/container/:id', authenticateUser, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const { id: containerId } = req.params;
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;

    // Get container with lots
    let containerQuery = supabase
      .from('containers')
      .select('*')
      .eq('id', containerId)
      .eq('is_test', isTest);
    
    containerQuery = addOrganizationFilter(containerQuery, userRole, userOrgId);
    const { data: container, error: containerError } = await containerQuery.single();

    if (containerError) throw containerError;

    // Get lots for this container
    let lotsQuery = supabase
      .from('container_sku_lots')
      .select('*')
      .eq('container_id', containerId)
      .eq('is_test', isTest);
    
    lotsQuery = addOrganizationFilter(lotsQuery, userRole, userOrgId);
    const { data: lots, error: lotsError } = await lotsQuery;

    if (lotsError) throw lotsError;

    // Get bales for this container
    let balesQuery = supabase
      .from('bales')
      .select('*')
      .eq('container_id', containerId)
      .eq('is_test', isTest);
    
    balesQuery = addOrganizationFilter(balesQuery, userRole, userOrgId);
    const { data: bales, error: balesError } = await balesQuery;

    if (balesError) throw balesError;

    // Calculate progress by lot
    const lotProgress = (lots || []).map(lot => {
      const lotBales = (bales || []).filter(b => b.lot_id === lot.id);
      const receivedCount = lotBales.filter(b => b.status === 'in_stock').length;
      
      return {
        ...lot,
        received_count: receivedCount,
        remaining: lot.planned_bale_count - receivedCount,
        progress_percent: lot.planned_bale_count > 0 
          ? (receivedCount / lot.planned_bale_count) * 100 
          : 0,
      };
    });

    const totalPlanned = lotProgress.reduce((sum, lot) => sum + lot.planned_bale_count, 0);
    const totalReceived = lotProgress.reduce((sum, lot) => sum + lot.received_count, 0);

    res.status(200).json({
      success: true,
      data: {
        container,
        lots: lotProgress,
        summary: {
          total_planned: totalPlanned,
          total_received: totalReceived,
          total_remaining: totalPlanned - totalReceived,
          progress_percent: totalPlanned > 0 ? (totalReceived / totalPlanned) * 100 : 0,
        },
      },
    });
  } catch (error: any) {
    console.error('Error fetching container receiving status:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to fetch container receiving status',
      },
    });
  }
});

// Scan and receive a bale
router.post('/scan', authenticateUser, blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const userId = req.user!.id;
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const organizationId = getUserOrganizationId(userRole, userOrgId);
    const { bale_code, container_id, warehouse_id } = req.body;

    if (!organizationId) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'User must be associated with an organization',
        },
      });
    }

    if (!bale_code) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'bale_code is required',
        },
      });
    }

    if (!container_id) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'container_id is required',
        },
      });
    }

    // Find the bale by bale_code - verify it belongs to user's organization
    let baleQuery = supabase
      .from('bales')
      .select('*')
      .eq('bale_code', bale_code)
      .eq('is_test', isTest);
    
    baleQuery = addOrganizationFilter(baleQuery, userRole, userOrgId);
    const { data: bale, error: baleError } = await baleQuery.single();

    if (baleError || !bale) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Bale not found with the provided bale code',
        },
      });
    }

    // Verify bale belongs to the specified container
    if (bale.container_id !== container_id) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Bale does not belong to the specified container',
        },
      });
    }

    // Check if bale is already received
    if (bale.status === 'in_stock' && bale.warehouse_id === warehouse_id) {
      return res.status(200).json({
        success: true,
        data: {
          bale,
          message: 'Bale already received at this warehouse',
          already_received: true,
        },
      });
    }

    // Update bale status and warehouse - verify it belongs to user's organization
    let updateBaleQuery = supabase
      .from('bales')
      .update({
        status: 'in_stock',
        warehouse_id: warehouse_id || bale.warehouse_id,
        updated_by: userId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', bale.id);
    
    updateBaleQuery = addOrganizationFilter(updateBaleQuery, userRole, userOrgId);
    const { data: updatedBale, error: updateError } = await updateBaleQuery.select().single();

    if (updateError) throw updateError;

    // Create inventory movement record
    const { error: movementError } = await supabase
      .from('inventory_movements')
      .insert({
        bale_id: bale.id,
        warehouse_id: warehouse_id || bale.warehouse_id,
        movement_type: 'in',
        related_shipment_id: null, // Can be linked to shipment if needed
        movement_reason: 'receiving',
        quantity: 1,
        movement_date: new Date().toISOString(),
        organization_id: organizationId,
        is_test: isTest,
        created_by: userId,
        updated_by: userId,
      });

    if (movementError) {
      console.error('Error creating inventory movement:', movementError);
      // Don't fail the whole operation if movement creation fails
    }

    // Update actual_bale_count in container_sku_lots if lot_id exists
    if (bale.lot_id) {
      let lotQuery = supabase
        .from('container_sku_lots')
        .select('actual_bale_count')
        .eq('id', bale.lot_id);
      
      lotQuery = addOrganizationFilter(lotQuery, userRole, userOrgId);
      const { data: lot, error: lotError } = await lotQuery.single();

      if (!lotError && lot) {
        const newCount = (lot.actual_bale_count || 0) + 1;
        let updateLotQuery = supabase
          .from('container_sku_lots')
          .update({
            actual_bale_count: newCount,
            updated_by: userId,
            updated_at: new Date().toISOString(),
          })
          .eq('id', bale.lot_id);
        
        updateLotQuery = addOrganizationFilter(updateLotQuery, userRole, userOrgId);
        await updateLotQuery;
      }
    }

    res.status(200).json({
      success: true,
      data: {
        bale: updatedBale,
        message: 'Bale received successfully',
      },
    });
  } catch (error: any) {
    console.error('Error scanning bale:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to scan bale',
      },
    });
  }
});

export default router;

