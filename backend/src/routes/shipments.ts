import { Router, Request, Response } from 'express';
import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import path from 'path';
import { authenticateUser, authorizeRoles } from '../middleware/auth';
import { addOrganizationFilter, getUserOrganizationId } from '../utils/organizationFilter';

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

//Generate shipment number
const generateShipmentNumber = async (supabase: any, isTest: boolean, direction: string): Promise<string> => {
  const prefix = isTest ? 'TEST-SHP-' : 'SHP-';
  const directionPrefix = direction === 'inbound' ? 'IN-' : 'OUT-';
  const year = new Date().getFullYear();
  
  //Get the latest shipment number for this year and direction
  const { data: latestShipment } = await supabase
    .from('shipments')
    .select('shipment_number')
    .eq('is_test', isTest)
    .eq('direction', direction)
    .like('shipment_number', `${prefix}${directionPrefix}${year}-%`)
    .order('shipment_number', { ascending: false })
    .limit(1)
    .single();

  let sequence = 1;
  if (latestShipment?.shipment_number) {
    const match = latestShipment.shipment_number.match(/-(\d+)$/);
    if (match) {
      sequence = parseInt(match[1], 10) + 1;
    }
  }

  return `${prefix}${directionPrefix}${year}-${sequence.toString().padStart(4, '0')}`;
};

//Get all shipments (with filters)
router.get('/', authenticateUser, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { direction, status, company_id, warehouse_id, deal_id } = req.query;

    let query = supabase
      .from('shipments')
      .select(`
        *,
        companies(name),
        warehouses(code, name),
        deals(deal_number, title)
      `)
      .eq('is_test', isTest);

    if (direction) {
      query = query.eq('direction', direction as string);
    }

    if (status) {
      query = query.eq('status', status as string);
    }

    if (company_id) {
      query = query.eq('company_id', company_id as string);
    }

    if (warehouse_id) {
      query = query.eq('warehouse_id', warehouse_id as string);
    }

    if (deal_id) {
      query = query.eq('deal_id', deal_id as string);
    }

    query = addOrganizationFilter(query, userRole, userOrgId);
    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) throw error;

    res.status(200).json({
      success: true,
      data: data || [],
    });
  } catch (error: any) {
    console.error('Error fetching shipments:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to fetch shipments',
    });
  }
});

//Get shipment by ID with shipment lines
router.get('/:id', authenticateUser, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { id } = req.params;

    //Get shipment
    let shipmentQuery = supabase
      .from('shipments')
      .select(`
        *,
        companies(name),
        warehouses(code, name),
        deals(deal_number, title)
      `)
      .eq('id', id)
      .eq('is_test', isTest);
    
    shipmentQuery = addOrganizationFilter(shipmentQuery, userRole, userOrgId);
    const { data: shipment, error: shipmentError } = await shipmentQuery.single();

    if (shipmentError) throw shipmentError;
    if (!shipment) {
      return res.status(404).json({
        success: false,
        error: 'Shipment not found',
      });
    }

    //Get shipment lines
    let shipmentLinesQuery = supabase
      .from('shipment_lines')
      .select(`
        *,
        skus(sku_code, name, category),
        bales(bale_code, status),
        deal_lines(id, quantity, unit_price_amount, unit_price_currency)
      `)
      .eq('shipment_id', id)
      .eq('is_test', isTest);
    
    shipmentLinesQuery = addOrganizationFilter(shipmentLinesQuery, userRole, userOrgId);
    const { data: shipmentLines, error: linesError } = await shipmentLinesQuery
      .order('created_at', { ascending: true });

    if (linesError) throw linesError;

    res.status(200).json({
      success: true,
      data: {
        ...shipment,
        shipment_lines: shipmentLines || [],
      },
    });
  } catch (error: any) {
    console.error('Error fetching shipment:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to fetch shipment',
    });
  }
});

//Create shipment
router.post('/', authenticateUser, authorizeRoles(['Administrator', 'Manager', 'Warehouse Staff']), async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userId = req.user?.id;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const organizationId = getUserOrganizationId(userRole, userOrgId);

    if (!organizationId) {
      return res.status(400).json({
        success: false,
        error: 'User must be associated with an organization',
      });
    }

    const {
      deal_id,
      company_id,
      warehouse_id,
      direction,
      status = 'planned',
      planned_ship_date,
      actual_ship_date,
      arrival_date,
      reference_code,
      notes,
    } = req.body;

    if (!company_id || !direction) {
      return res.status(400).json({
        success: false,
        error: 'company_id and direction are required',
      });
    }

    //Generate shipment number
    const shipmentNumber = await generateShipmentNumber(supabase, isTest, direction);

    const { data: shipment, error } = await supabase
      .from('shipments')
      .insert({
        shipment_number: shipmentNumber,
        deal_id,
        company_id,
        warehouse_id,
        direction,
        status,
        planned_ship_date,
        actual_ship_date,
        arrival_date,
        reference_code,
        notes,
        organization_id: organizationId,
        is_test: isTest,
        created_by: userId,
        updated_by: userId,
      })
      .select()
      .single();

    if (error) throw error;

    res.status(201).json({
      success: true,
      data: shipment,
    });
  } catch (error: any) {
    console.error('Error creating shipment:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to create shipment',
    });
  }
});

//Update shipment
router.patch('/:id', authenticateUser, authorizeRoles(['Administrator', 'Manager', 'Warehouse Staff']), async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userId = req.user?.id;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { id } = req.params;

    //Check if shipment exists and belongs to user's organization
    let shipmentCheckQuery = supabase
      .from('shipments')
      .select('id, status, direction')
      .eq('id', id)
      .eq('is_test', isTest);
    
    shipmentCheckQuery = addOrganizationFilter(shipmentCheckQuery, userRole, userOrgId);
    const { data: existingShipment, error: fetchError } = await shipmentCheckQuery.single();

    if (fetchError || !existingShipment) {
      return res.status(404).json({
        success: false,
        error: 'Shipment not found',
      });
    }

    const updateData: any = {
      updated_by: userId,
      updated_at: new Date().toISOString(),
    };

    //Only update provided fields
    if (req.body.deal_id !== undefined) updateData.deal_id = req.body.deal_id;
    if (req.body.company_id !== undefined) updateData.company_id = req.body.company_id;
    if (req.body.warehouse_id !== undefined) updateData.warehouse_id = req.body.warehouse_id;
    if (req.body.status !== undefined) updateData.status = req.body.status;
    if (req.body.planned_ship_date !== undefined) updateData.planned_ship_date = req.body.planned_ship_date;
    if (req.body.actual_ship_date !== undefined) updateData.actual_ship_date = req.body.actual_ship_date;
    if (req.body.arrival_date !== undefined) updateData.arrival_date = req.body.arrival_date;
    if (req.body.reference_code !== undefined) updateData.reference_code = req.body.reference_code;
    if (req.body.notes !== undefined) updateData.notes = req.body.notes;

    //If status changed to 'delivered' and direction is 'inbound', create inventory movements
    if (req.body.status === 'delivered' && existingShipment.status !== 'delivered' && existingShipment.direction === 'inbound') {
      //Get shipment lines with bales
      const { data: shipmentLines } = await supabase
        .from('shipment_lines')
        .select('bale_id, warehouse_id, quantity')
        .eq('shipment_id', id)
        .eq('is_test', isTest);

      if (shipmentLines && shipmentLines.length > 0) {
        const movements = shipmentLines
          .filter(line => line.bale_id)
          .map(line => ({
            bale_id: line.bale_id,
            warehouse_id: line.warehouse_id || existingShipment.warehouse_id,
            movement_type: 'in',
            related_shipment_id: id,
            movement_reason: 'Shipment received',
            quantity: line.quantity || 1,
            movement_date: new Date().toISOString(),
            is_test: isTest,
            created_by: userId,
            updated_by: userId,
          }));

        if (movements.length > 0) {
          //Update bale statuses to 'in_stock'
          const baleIds = movements.map(m => m.bale_id).filter(Boolean);
          if (baleIds.length > 0) {
            await supabase
              .from('bales')
              .update({ status: 'in_stock', updated_by: userId, updated_at: new Date().toISOString() })
              .in('id', baleIds);

            //Create inventory movements
            await supabase
              .from('inventory_movements')
              .insert(movements);
          }
        }
      }
    }

    let updateQuery = supabase
      .from('shipments')
      .update(updateData)
      .eq('id', id);
    
    updateQuery = addOrganizationFilter(updateQuery, userRole, userOrgId);
    const { data: shipment, error } = await updateQuery.select().single();

    if (error) throw error;

    res.status(200).json({
      success: true,
      data: shipment,
    });
  } catch (error: any) {
    console.error('Error updating shipment:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to update shipment',
    });
  }
});

//Delete shipment
router.delete('/:id', authenticateUser, authorizeRoles(['Administrator', 'Manager']), async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { id } = req.params;

    //Check if shipment exists and belongs to user's organization
    let shipmentCheckQuery = supabase
      .from('shipments')
      .select('id')
      .eq('id', id)
      .eq('is_test', isTest);
    
    shipmentCheckQuery = addOrganizationFilter(shipmentCheckQuery, userRole, userOrgId);
    const { data: existingShipment, error: fetchError } = await shipmentCheckQuery.single();

    if (fetchError || !existingShipment) {
      return res.status(404).json({
        success: false,
        error: 'Shipment not found',
      });
    }

    let deleteQuery = supabase
      .from('shipments')
      .delete()
      .eq('id', id);
    
    deleteQuery = addOrganizationFilter(deleteQuery, userRole, userOrgId);
    const { error } = await deleteQuery;

    if (error) throw error;

    res.status(200).json({
      success: true,
      message: 'Shipment deleted successfully',
    });
  } catch (error: any) {
    console.error('Error deleting shipment:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to delete shipment',
    });
  }
});

//Add shipment line
router.post('/:id/lines', authenticateUser, authorizeRoles(['Administrator', 'Manager', 'Warehouse Staff']), async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userId = req.user?.id;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const organizationId = getUserOrganizationId(userRole, userOrgId);
    const { id: shipmentId } = req.params;

    if (!organizationId) {
      return res.status(400).json({
        success: false,
        error: 'User must be associated with an organization',
      });
    }

    const {
      deal_line_id,
      sku_id,
      bale_id,
      quantity,
    } = req.body;

    if (!sku_id || !quantity) {
      return res.status(400).json({
        success: false,
        error: 'sku_id and quantity are required',
      });
    }

    //Check if shipment exists and belongs to user's organization
    let shipmentQuery = supabase
      .from('shipments')
      .select('id')
      .eq('id', shipmentId)
      .eq('is_test', isTest);
    
    shipmentQuery = addOrganizationFilter(shipmentQuery, userRole, userOrgId);
    const { data: shipment, error: shipmentError } = await shipmentQuery.single();

    if (shipmentError || !shipment) {
      return res.status(404).json({
        success: false,
        error: 'Shipment not found',
      });
    }

    const { data: shipmentLine, error } = await supabase
      .from('shipment_lines')
      .insert({
        shipment_id: shipmentId,
        deal_line_id,
        sku_id,
        bale_id,
        quantity: Number(quantity),
        organization_id: organizationId,
        is_test: isTest,
        created_by: userId,
        updated_by: userId,
      })
      .select()
      .single();

    if (error) throw error;

    res.status(201).json({
      success: true,
      data: shipmentLine,
    });
  } catch (error: any) {
    console.error('Error creating shipment line:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to create shipment line',
    });
  }
});

//Update shipment line
router.patch('/:id/lines/:lineId', authenticateUser, authorizeRoles(['Administrator', 'Manager', 'Warehouse Staff']), async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userId = req.user?.id;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { id: shipmentId, lineId } = req.params;

    //Check if shipment line exists and belongs to user's organization
    let lineCheckQuery = supabase
      .from('shipment_lines')
      .select('id, shipment_id')
      .eq('id', lineId)
      .eq('shipment_id', shipmentId)
      .eq('is_test', isTest);
    
    lineCheckQuery = addOrganizationFilter(lineCheckQuery, userRole, userOrgId);
    const { data: existingLine, error: fetchError } = await lineCheckQuery.single();

    if (fetchError || !existingLine) {
      return res.status(404).json({
        success: false,
        error: 'Shipment line not found',
      });
    }

    const updateData: any = {
      updated_by: userId,
      updated_at: new Date().toISOString(),
    };

    if (req.body.deal_line_id !== undefined) updateData.deal_line_id = req.body.deal_line_id;
    if (req.body.sku_id !== undefined) updateData.sku_id = req.body.sku_id;
    if (req.body.bale_id !== undefined) updateData.bale_id = req.body.bale_id;
    if (req.body.quantity !== undefined) updateData.quantity = Number(req.body.quantity);

    let updateQuery = supabase
      .from('shipment_lines')
      .update(updateData)
      .eq('id', lineId);
    
    updateQuery = addOrganizationFilter(updateQuery, userRole, userOrgId);
    const { data: shipmentLine, error } = await updateQuery.select().single();

    if (error) throw error;

    res.status(200).json({
      success: true,
      data: shipmentLine,
    });
  } catch (error: any) {
    console.error('Error updating shipment line:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to update shipment line',
    });
  }
});

//Delete shipment line
router.delete('/:id/lines/:lineId', authenticateUser, authorizeRoles(['Administrator', 'Manager', 'Warehouse Staff']), async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { id: shipmentId, lineId } = req.params;

    //Check if shipment line exists and belongs to user's organization
    let lineCheckQuery = supabase
      .from('shipment_lines')
      .select('id')
      .eq('id', lineId)
      .eq('shipment_id', shipmentId)
      .eq('is_test', isTest);
    
    lineCheckQuery = addOrganizationFilter(lineCheckQuery, userRole, userOrgId);
    const { data: existingLine, error: fetchError } = await lineCheckQuery.single();

    if (fetchError || !existingLine) {
      return res.status(404).json({
        success: false,
        error: 'Shipment line not found',
      });
    }

    let deleteQuery = supabase
      .from('shipment_lines')
      .delete()
      .eq('id', lineId);
    
    deleteQuery = addOrganizationFilter(deleteQuery, userRole, userOrgId);
    const { error } = await deleteQuery;

    if (error) throw error;

    res.status(200).json({
      success: true,
      message: 'Shipment line deleted successfully',
    });
  } catch (error: any) {
    console.error('Error deleting shipment line:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to delete shipment line',
    });
  }
});

export default router;

