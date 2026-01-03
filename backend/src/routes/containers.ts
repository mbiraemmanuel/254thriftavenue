import { Router, Request, Response } from 'express';
import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import path from 'path';
import { authenticateUser, blockInactiveOrganizationCRUD } from '../middleware/auth';
import { CreateContainerRequest, UpdateContainerRequest, CreateContainerSKULotRequest } from '../types/container';
import { getFXRateForDate, getFXRateIdForDate } from '../utils/fxRateHelper';
import { convertCurrency, roundCurrency } from '../utils/currency';
import { CurrencyCode } from '../types/fx';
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

// Get all containers (filtered by test mode and organization)
router.get('/', authenticateUser, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;

    let query = supabase
      .from('containers')
      .select('*, warehouses(code, name)')
      .eq('is_test', isTest);
    
    query = addOrganizationFilter(query, userRole, userOrgId);
    query = query.order('created_at', { ascending: false });

    const { data, error } = await query;

    if (error) throw error;

    res.status(200).json({
      success: true,
      data,
    });
  } catch (error: any) {
    console.error('Error fetching containers:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to fetch containers',
      },
    });
  }
});

// Get single container by ID with lots
router.get('/:id', authenticateUser, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { id } = req.params;

    // Get container
    let containerQuery = supabase
      .from('containers')
      .select('*')
      .eq('id', id)
      .eq('is_test', isTest);
    
    containerQuery = addOrganizationFilter(containerQuery, userRole, userOrgId);
    const { data: container, error: containerError } = await containerQuery.single();

    if (containerError) throw containerError;

    // Get container lots
    let lotsQuery = supabase
      .from('container_sku_lots')
      .select('*')
      .eq('container_id', id)
      .eq('is_test', isTest);
    
    lotsQuery = addOrganizationFilter(lotsQuery, userRole, userOrgId);
    const { data: lots, error: lotsError } = await lotsQuery
      .order('created_at', { ascending: true });

    if (lotsError) throw lotsError;

    res.status(200).json({
      success: true,
      data: {
        ...container,
        lots: lots || [],
      },
    });
  } catch (error: any) {
    console.error('Error fetching container:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to fetch container',
      },
    });
  }
});

// Create new container with lots
router.post('/', authenticateUser, blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const userId = req.user!.id;
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const organizationId = getUserOrganizationId(userRole, userOrgId);

    const containerData: CreateContainerRequest = req.body;
    const lots = containerData.lots || [];

    // Validate required fields
    if (!containerData.container_code) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Missing required field: container_code',
        },
      });
    }

    // Get FX rate for container date (use arrival_date if available, otherwise today)
    const containerDate = containerData.arrival_date 
      ? new Date(containerData.arrival_date).toISOString().split('T')[0]
      : new Date().toISOString().split('T')[0];
    const fxRate = await getFXRateForDate(containerDate);
    const fxRateId = await getFXRateIdForDate(containerDate) || containerData.fx_rate_id || null;
    const reportingCurrency = (req.user?.profile?.preferred_reporting_currency || 'KES') as CurrencyCode;

    // Calculate total landed cost in reporting currency if costs are provided
    let totalLandedCostReporting: number | null = null;
    if (fxRate && (containerData.freight_cost_amount || containerData.duty_cost_amount || 
        containerData.clearing_cost_amount || containerData.local_transport_cost_amount)) {
      try {
        let total = 0;
        
        if (containerData.freight_cost_amount && containerData.freight_cost_currency) {
          const currency = containerData.freight_cost_currency as CurrencyCode;
          total += convertCurrency(
            containerData.freight_cost_amount,
            currency,
            reportingCurrency,
            fxRate
          );
        }
        if (containerData.duty_cost_amount && containerData.duty_cost_currency) {
          const currency = containerData.duty_cost_currency as CurrencyCode;
          total += convertCurrency(
            containerData.duty_cost_amount,
            currency,
            reportingCurrency,
            fxRate
          );
        }
        if (containerData.clearing_cost_amount && containerData.clearing_cost_currency) {
          const currency = containerData.clearing_cost_currency as CurrencyCode;
          total += convertCurrency(
            containerData.clearing_cost_amount,
            currency,
            reportingCurrency,
            fxRate
          );
        }
        if (containerData.local_transport_cost_amount && containerData.local_transport_cost_currency) {
          const currency = containerData.local_transport_cost_currency as CurrencyCode;
          total += convertCurrency(
            containerData.local_transport_cost_amount,
            currency,
            reportingCurrency,
            fxRate
          );
        }
        
        totalLandedCostReporting = roundCurrency(total);
      } catch (error) {
        console.warn('Failed to calculate total landed cost in reporting currency:', error);
      }
    }

    // Create container
    const { data: container, error: containerError } = await supabase
      .from('containers')
      .insert({
        container_code: containerData.container_code,
        supplier_id: containerData.supplier_id || null,
        warehouse_id: containerData.warehouse_id || null,
        eta: containerData.eta || null,
        arrival_date: containerData.arrival_date || null,
        status: containerData.status || 'planned',
        freight_cost_amount: containerData.freight_cost_amount || null,
        freight_cost_currency: containerData.freight_cost_currency || null,
        duty_cost_amount: containerData.duty_cost_amount || null,
        duty_cost_currency: containerData.duty_cost_currency || null,
        clearing_cost_amount: containerData.clearing_cost_amount || null,
        clearing_cost_currency: containerData.clearing_cost_currency || null,
        local_transport_cost_amount: containerData.local_transport_cost_amount || null,
        local_transport_cost_currency: containerData.local_transport_cost_currency || null,
        fx_rate_id: fxRateId,
        total_landed_cost_reporting: totalLandedCostReporting || containerData.total_landed_cost_reporting || null,
        organization_id: organizationId,
        is_test: isTest,
        created_by: userId,
        updated_by: userId,
      })
      .select()
      .single();

    if (containerError) throw containerError;

    // Create container lots if provided
    let createdLots: any[] = [];
    if (lots.length > 0) {
      const lotsToInsert = lots.map((lot: CreateContainerSKULotRequest) => ({
        container_id: container.id,
        sku_id: lot.sku_id,
        grade: lot.grade || null,
        planned_bale_count: lot.planned_bale_count,
        planned_unit_price_amount: lot.planned_unit_price_amount || null,
        planned_unit_price_currency: lot.planned_unit_price_currency || null,
        actual_bale_count: 0,
        notes: lot.notes || null,
        organization_id: organizationId,
        is_test: isTest,
        created_by: userId,
        updated_by: userId,
      }));

      const { data: insertedLots, error: lotsError } = await supabase
        .from('container_sku_lots')
        .insert(lotsToInsert)
        .select();

      if (lotsError) throw lotsError;
      createdLots = insertedLots || [];
    }

    res.status(201).json({
      success: true,
      data: {
        ...container,
        lots: createdLots,
      },
    });
  } catch (error: any) {
    console.error('Error creating container:', error);
    
    // Handle unique constraint violation
    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        error: {
          message: 'Container code already exists',
        },
      });
    }

    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to create container',
      },
    });
  }
});

// Update container
router.patch('/:id', authenticateUser, blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const userId = req.user!.id;
    const { id } = req.params;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const updateData: UpdateContainerRequest = req.body;

    let updateQuery = supabase
      .from('containers')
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
    console.error('Error updating container:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to update container',
      },
    });
  }
});

// Add or update container lot
router.post('/:id/lots', authenticateUser, blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const userId = req.user!.id;
    const { id: containerId } = req.params;
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const organizationId = getUserOrganizationId(userRole, userOrgId);
    const lotData: CreateContainerSKULotRequest = req.body;

    // Validate required fields
    if (!lotData.sku_id || !lotData.planned_bale_count) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Missing required fields: sku_id, planned_bale_count',
        },
      });
    }

    const { data, error } = await supabase
      .from('container_sku_lots')
      .insert({
        container_id: containerId,
        sku_id: lotData.sku_id,
        grade: lotData.grade || null,
        planned_bale_count: lotData.planned_bale_count,
        planned_unit_price_amount: lotData.planned_unit_price_amount || null,
        planned_unit_price_currency: lotData.planned_unit_price_currency || null,
        actual_bale_count: 0,
        notes: lotData.notes || null,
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
      data,
    });
  } catch (error: any) {
    console.error('Error creating container lot:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to create container lot',
      },
    });
  }
});

// Generate bales from container lots
router.post('/:id/generate-bales', authenticateUser, blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const userId = req.user!.id;
    const { id: containerId } = req.params;
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const organizationId = getUserOrganizationId(userRole, userOrgId);

    // Get container
    let containerQuery = supabase
      .from('containers')
      .select('*')
      .eq('id', containerId)
      .eq('is_test', isTest);
    
    containerQuery = addOrganizationFilter(containerQuery, userRole, userOrgId);
    const { data: container, error: containerError } = await containerQuery.single();

    if (containerError) throw containerError;
    if (!container) {
      return res.status(404).json({
        success: false,
        error: { message: 'Container not found' },
      });
    }

    if (!container.warehouse_id) {
      return res.status(400).json({
        success: false,
        error: { message: 'Container must have a warehouse assigned' },
      });
    }

    // Get warehouse code
    const { data: warehouse, error: warehouseError } = await supabase
      .from('warehouses')
      .select('code')
      .eq('id', container.warehouse_id)
      .single();

    if (warehouseError || !warehouse) {
      return res.status(400).json({
        success: false,
        error: { message: 'Warehouse not found or warehouse code missing' },
      });
    }

    const warehouseCode = warehouse.code;
    if (!warehouseCode) {
      return res.status(400).json({
        success: false,
        error: { message: 'Warehouse code not found' },
      });
    }

    // Get all lots for this container with SKU info
    let lotsQuery = supabase
      .from('container_sku_lots')
      .select(`
        *,
        skus (
          sku_code,
          name
        )
      `)
      .eq('container_id', containerId)
      .eq('is_test', isTest);
    
    lotsQuery = addOrganizationFilter(lotsQuery, userRole, userOrgId);
    const { data: lots, error: lotsError } = await lotsQuery;

    if (lotsError) throw lotsError;
    if (!lots || lots.length === 0) {
      return res.status(400).json({
        success: false,
        error: { message: 'No lots found for this container' },
      });
    }

    // Check if bales already exist for this container
    let existingBalesQuery = supabase
      .from('bales')
      .select('id')
      .eq('container_id', containerId)
      .eq('is_test', isTest);
    
    existingBalesQuery = addOrganizationFilter(existingBalesQuery, userRole, userOrgId);
    const { data: existingBales, error: existingError } = await existingBalesQuery.limit(1);

    if (existingError) throw existingError;
    if (existingBales && existingBales.length > 0) {
      return res.status(400).json({
        success: false,
        error: { message: 'Bales already exist for this container. Delete existing bales first to regenerate.' },
      });
    }

    // Get FX rate for cost calculations
    const fxRateId = container.fx_rate_id || null;

    // Generate bales for each lot
    // IMPORTANT: Sequence number must continue across all lots in the container
    // to ensure unique bale codes (not reset per lot)
    const balesToInsert: any[] = [];
    let totalGenerated = 0;
    let globalSequenceNumber = 1; // Global counter across all lots

    for (const lot of lots) {
      const skuCode = (lot.skus as any)?.sku_code;
      if (!skuCode) {
        console.warn(`Skipping lot ${lot.id}: SKU code not found`);
        continue;
      }

      const plannedCount = lot.planned_bale_count || 0;
      if (plannedCount <= 0) continue;

      // Generate sequential bale codes for this lot
      // Format: WAREHOUSE_CODE-SKU_CODE-000001, 000002, etc.
      // Sequence continues across all lots to ensure uniqueness
      for (let i = 0; i < plannedCount; i++) {
        const sequenceNumber = String(globalSequenceNumber).padStart(6, '0');
        const baleCode = `${warehouseCode}-${skuCode}-${sequenceNumber}`;

        // Calculate cost per bale if unit price is set
        const purchasePriceAmount = lot.planned_unit_price_amount || null;
        const purchasePriceCurrency = lot.planned_unit_price_currency || null;

        balesToInsert.push({
          bale_code: baleCode,
          sku_id: lot.sku_id,
          grade: lot.grade || null,
          container_id: containerId,
          lot_id: lot.id,
          warehouse_id: null, // Will be set during receiving
          status: 'in_transit',
          purchase_price_amount: purchasePriceAmount,
          purchase_price_currency: purchasePriceCurrency,
          fx_rate_id: fxRateId,
          organization_id: organizationId,
          is_test: isTest,
          created_by: userId,
          updated_by: userId,
        });

        globalSequenceNumber++; // Increment global counter for next bale
      }

      totalGenerated += plannedCount;
    }

    if (balesToInsert.length === 0) {
      return res.status(400).json({
        success: false,
        error: { message: 'No bales to generate (all lots have 0 planned count)' },
      });
    }

    // Verify no duplicate bale codes (safety check)
    const baleCodes = balesToInsert.map(b => b.bale_code);
    const uniqueCodes = new Set(baleCodes);
    if (baleCodes.length !== uniqueCodes.size) {
      const duplicates = baleCodes.filter((code, index) => baleCodes.indexOf(code) !== index);
      console.error('Duplicate bale codes detected:', duplicates);
      return res.status(500).json({
        success: false,
        error: { 
          message: `Duplicate bale codes detected: ${duplicates.join(', ')}. This should not happen.`,
        },
      });
    }

    // Insert all bales in batches (Supabase has a limit on batch size)
    const batchSize = 1000;
    let insertedCount = 0;

    for (let i = 0; i < balesToInsert.length; i += batchSize) {
      const batch = balesToInsert.slice(i, i + batchSize);
      const { data, error: insertError } = await supabase
        .from('bales')
        .insert(batch)
        .select('id');

      if (insertError) {
        console.error('Error inserting bale batch:', insertError);
        throw insertError;
      }

      insertedCount += data?.length || 0;
    }

    // Update container status to indicate bales are generated
    // (Optional: could add a flag or change status)
    await supabase
      .from('containers')
      .update({
        updated_by: userId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', containerId);

    res.status(200).json({
      success: true,
      data: {
        container_id: containerId,
        bales_generated: insertedCount,
        lots_processed: lots.length,
        message: `Successfully generated ${insertedCount} bales`,
      },
    });
  } catch (error: any) {
    console.error('Error generating bales:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to generate bales',
      },
    });
  }
});

export default router;

