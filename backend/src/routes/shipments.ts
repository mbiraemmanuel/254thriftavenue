import { Router, Request, Response } from 'express';
import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import path from 'path';
import { authenticateUser, authorizeRoles, blockInactiveOrganizationCRUD } from '../middleware/auth';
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

//Generate display number using database function
const generateDisplayNumber = async (
  supabase: any,
  entityType: string,
  organizationId: string,
  isTest: boolean,
  skuCode?: string
): Promise<string> => {
  const { data, error } = await supabase.rpc('generate_display_number', {
    entity_type_param: entityType,
    organization_id_param: organizationId,
    is_test_param: isTest,
    sku_code_param: skuCode || null,
  });

  if (error || !data) {
    throw new Error(`Failed to generate display number: ${error?.message || 'Unknown error'}`);
  }

  return data;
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
router.post('/', authenticateUser, authorizeRoles(['Administrator', 'Manager', 'Warehouse Staff']), blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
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
      sales_order_id,
      company_id,
      warehouse_id,
      direction,
      status = 'planned',
      planned_ship_date,
      actual_ship_date,
      arrival_date,
      reference_code,
      notes,
      freight_cost_amount,
      freight_cost_currency,
      duty_cost_amount,
      duty_cost_currency,
      clearing_cost_amount,
      clearing_cost_currency,
      port_fees_amount,
      port_fees_currency,
      local_transport_cost_amount,
      local_transport_cost_currency,
      shipping_address,
      shipping_city,
      shipping_country,
      shipping_postal_code,
    } = req.body;

    if (!company_id || !direction) {
      return res.status(400).json({
        success: false,
        error: 'company_id and direction are required',
      });
    }

    //Generate display number
    const displayNumber = await generateDisplayNumber(supabase, 'SHIP', userOrgId, isTest);

    // Validate status based on direction
    const validStatuses = direction === 'inbound'
      ? ['planned', 'in_transit', 'receiving', 'received', 'closed', 'cancelled']
      : ['planned', 'in_transit', 'delivered', 'cancelled'];
    
    if (status && !validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        error: `Invalid status '${status}' for ${direction} shipment. Valid statuses: ${validStatuses.join(', ')}`,
      });
    }

    // Validate currency codes if provided
    const validCurrencies = ['USD', 'KES', 'CNY'];
    if (freight_cost_currency && !validCurrencies.includes(freight_cost_currency)) {
      return res.status(400).json({
        success: false,
        error: `Invalid freight_cost_currency. Valid currencies: ${validCurrencies.join(', ')}`,
      });
    }
    if (duty_cost_currency && !validCurrencies.includes(duty_cost_currency)) {
      return res.status(400).json({
        success: false,
        error: `Invalid duty_cost_currency. Valid currencies: ${validCurrencies.join(', ')}`,
      });
    }
    if (clearing_cost_currency && !validCurrencies.includes(clearing_cost_currency)) {
      return res.status(400).json({
        success: false,
        error: `Invalid clearing_cost_currency. Valid currencies: ${validCurrencies.join(', ')}`,
      });
    }
    if (port_fees_currency && !validCurrencies.includes(port_fees_currency)) {
      return res.status(400).json({
        success: false,
        error: `Invalid port_fees_currency. Valid currencies: ${validCurrencies.join(', ')}`,
      });
    }
    if (local_transport_cost_currency && !validCurrencies.includes(local_transport_cost_currency)) {
      return res.status(400).json({
        success: false,
        error: `Invalid local_transport_cost_currency. Valid currencies: ${validCurrencies.join(', ')}`,
      });
    }

    const { data: shipment, error } = await supabase
      .from('shipments')
      .insert({
        display_number: displayNumber,
        deal_id,
        sales_order_id,
        company_id,
        warehouse_id,
        direction,
        status,
        planned_ship_date,
        actual_ship_date,
        arrival_date,
        reference_code,
        notes,
        freight_cost_amount: freight_cost_amount ? Number(freight_cost_amount) : null,
        freight_cost_currency: freight_cost_currency || null,
        duty_cost_amount: duty_cost_amount ? Number(duty_cost_amount) : null,
        duty_cost_currency: duty_cost_currency || null,
        clearing_cost_amount: clearing_cost_amount ? Number(clearing_cost_amount) : null,
        clearing_cost_currency: clearing_cost_currency || null,
        port_fees_amount: port_fees_amount ? Number(port_fees_amount) : null,
        port_fees_currency: port_fees_currency || null,
        local_transport_cost_amount: local_transport_cost_amount ? Number(local_transport_cost_amount) : null,
        local_transport_cost_currency: local_transport_cost_currency || null,
        shipping_address: shipping_address || null,
        shipping_city: shipping_city || null,
        shipping_country: shipping_country || null,
        shipping_postal_code: shipping_postal_code || null,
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
router.patch('/:id', authenticateUser, authorizeRoles(['Administrator', 'Manager', 'Warehouse Staff']), blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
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

    // Validate status based on direction
    if (req.body.status !== undefined) {
      const direction = req.body.direction || existingShipment.direction;
      const validStatuses = direction === 'inbound'
        ? ['planned', 'in_transit', 'receiving', 'received', 'closed', 'cancelled']
        : ['planned', 'in_transit', 'delivered', 'cancelled'];
      
      if (!validStatuses.includes(req.body.status)) {
        return res.status(400).json({
          success: false,
          error: `Invalid status '${req.body.status}' for ${direction} shipment. Valid statuses: ${validStatuses.join(', ')}`,
        });
      }
    }

    // Validate currency codes if provided
    const validCurrencies = ['USD', 'KES', 'CNY'];
    if (req.body.freight_cost_currency && !validCurrencies.includes(req.body.freight_cost_currency)) {
      return res.status(400).json({
        success: false,
        error: `Invalid freight_cost_currency. Valid currencies: ${validCurrencies.join(', ')}`,
      });
    }
    if (req.body.duty_cost_currency && !validCurrencies.includes(req.body.duty_cost_currency)) {
      return res.status(400).json({
        success: false,
        error: `Invalid duty_cost_currency. Valid currencies: ${validCurrencies.join(', ')}`,
      });
    }
    if (req.body.clearing_cost_currency && !validCurrencies.includes(req.body.clearing_cost_currency)) {
      return res.status(400).json({
        success: false,
        error: `Invalid clearing_cost_currency. Valid currencies: ${validCurrencies.join(', ')}`,
      });
    }
    if (req.body.port_fees_currency && !validCurrencies.includes(req.body.port_fees_currency)) {
      return res.status(400).json({
        success: false,
        error: `Invalid port_fees_currency. Valid currencies: ${validCurrencies.join(', ')}`,
      });
    }
    if (req.body.local_transport_cost_currency && !validCurrencies.includes(req.body.local_transport_cost_currency)) {
      return res.status(400).json({
        success: false,
        error: `Invalid local_transport_cost_currency. Valid currencies: ${validCurrencies.join(', ')}`,
      });
    }

    const updateData: any = {
      updated_by: userId,
      updated_at: new Date().toISOString(),
    };

    //Only update provided fields
    if (req.body.deal_id !== undefined) updateData.deal_id = req.body.deal_id;
    if (req.body.sales_order_id !== undefined) updateData.sales_order_id = req.body.sales_order_id;
    if (req.body.company_id !== undefined) updateData.company_id = req.body.company_id;
    if (req.body.warehouse_id !== undefined) updateData.warehouse_id = req.body.warehouse_id;
    if (req.body.status !== undefined) updateData.status = req.body.status;
    if (req.body.planned_ship_date !== undefined) updateData.planned_ship_date = req.body.planned_ship_date;
    if (req.body.actual_ship_date !== undefined) updateData.actual_ship_date = req.body.actual_ship_date;
    if (req.body.arrival_date !== undefined) updateData.arrival_date = req.body.arrival_date;
    if (req.body.reference_code !== undefined) updateData.reference_code = req.body.reference_code;
    if (req.body.notes !== undefined) updateData.notes = req.body.notes;
    
    // Cost fields
    if (req.body.freight_cost_amount !== undefined) updateData.freight_cost_amount = req.body.freight_cost_amount ? Number(req.body.freight_cost_amount) : null;
    if (req.body.freight_cost_currency !== undefined) updateData.freight_cost_currency = req.body.freight_cost_currency || null;
    if (req.body.duty_cost_amount !== undefined) updateData.duty_cost_amount = req.body.duty_cost_amount ? Number(req.body.duty_cost_amount) : null;
    if (req.body.duty_cost_currency !== undefined) updateData.duty_cost_currency = req.body.duty_cost_currency || null;
    if (req.body.clearing_cost_amount !== undefined) updateData.clearing_cost_amount = req.body.clearing_cost_amount ? Number(req.body.clearing_cost_amount) : null;
    if (req.body.clearing_cost_currency !== undefined) updateData.clearing_cost_currency = req.body.clearing_cost_currency || null;
    if (req.body.port_fees_amount !== undefined) updateData.port_fees_amount = req.body.port_fees_amount ? Number(req.body.port_fees_amount) : null;
    if (req.body.port_fees_currency !== undefined) updateData.port_fees_currency = req.body.port_fees_currency || null;
    if (req.body.local_transport_cost_amount !== undefined) updateData.local_transport_cost_amount = req.body.local_transport_cost_amount ? Number(req.body.local_transport_cost_amount) : null;
    if (req.body.local_transport_cost_currency !== undefined) updateData.local_transport_cost_currency = req.body.local_transport_cost_currency || null;
    
    // Shipping address fields
    if (req.body.shipping_address !== undefined) updateData.shipping_address = req.body.shipping_address || null;
    if (req.body.shipping_city !== undefined) updateData.shipping_city = req.body.shipping_city || null;
    if (req.body.shipping_country !== undefined) updateData.shipping_country = req.body.shipping_country || null;
    if (req.body.shipping_postal_code !== undefined) updateData.shipping_postal_code = req.body.shipping_postal_code || null;

    //If status changed to 'received' and direction is 'inbound', create inventory movements
    if (req.body.status === 'received' && existingShipment.status !== 'received' && existingShipment.direction === 'inbound') {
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
router.delete('/:id', authenticateUser, authorizeRoles(['Administrator', 'Manager']), blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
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
router.post('/:id/lines', authenticateUser, authorizeRoles(['Administrator', 'Manager', 'Warehouse Staff']), blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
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
        planned_quantity: Number(quantity), // Default planned_quantity to quantity if not provided
        received_count: 0, // Default received_count to 0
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
router.patch('/:id/lines/:lineId', authenticateUser, authorizeRoles(['Administrator', 'Manager', 'Warehouse Staff']), blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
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
    if (req.body.planned_quantity !== undefined) updateData.planned_quantity = Number(req.body.planned_quantity);
    if (req.body.received_count !== undefined) updateData.received_count = Number(req.body.received_count);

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
router.delete('/:id/lines/:lineId', authenticateUser, authorizeRoles(['Administrator', 'Manager', 'Warehouse Staff']), blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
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

