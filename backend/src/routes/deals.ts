import { Router, Request, Response } from 'express';
import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import path from 'path';
import { authenticateUser, authorizeRoles, blockInactiveOrganizationCRUD } from '../middleware/auth';
import { getFXRateForDate, getFXRateIdForDate } from '../utils/fxRateHelper';
import { convertCurrency, roundCurrency } from '../utils/currency';
import { CurrencyCode } from '../types/fx';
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

//Get all deals (with filters)
router.get('/', authenticateUser, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { deal_type, stage, company_id, owner_user_id } = req.query;

    let query = supabase
      .from('deals')
      .select(`
        *,
        companies(name)
      `)
      .eq('is_test', isTest);

    if (deal_type) {
      query = query.eq('deal_type', deal_type as string);
    }

    if (stage) {
      query = query.eq('stage', stage as string);
    }

    if (company_id) {
      query = query.eq('company_id', company_id as string);
    }

    if (owner_user_id) {
      query = query.eq('owner_user_id', owner_user_id as string);
    }

    query = addOrganizationFilter(query, userRole, userOrgId);
    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) throw error;

    res.status(200).json({
      success: true,
      data: data || [],
    });
  } catch (error: any) {
    console.error('Error fetching deals:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to fetch deals',
    });
  }
});

//Get deal by ID with deal lines
router.get('/:id', authenticateUser, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { id } = req.params;

    //Get deal
    let dealQuery = supabase
      .from('deals')
      .select(`
        *,
        companies(name)
      `)
      .eq('id', id)
      .eq('is_test', isTest);
    
    dealQuery = addOrganizationFilter(dealQuery, userRole, userOrgId);
    const { data: deal, error: dealError } = await dealQuery.single();

    if (dealError) throw dealError;
    if (!deal) {
      return res.status(404).json({
        success: false,
        error: 'Deal not found',
      });
    }

    //Get deal lines
    let dealLinesQuery = supabase
      .from('deal_lines')
      .select(`
        *,
        skus(sku_code, name, category),
        warehouses(code, name)
      `)
      .eq('deal_id', id)
      .eq('is_test', isTest);
    
    dealLinesQuery = addOrganizationFilter(dealLinesQuery, userRole, userOrgId);
    const { data: dealLines, error: linesError } = await dealLinesQuery
      .order('created_at', { ascending: true });

    if (linesError) throw linesError;

    res.status(200).json({
      success: true,
      data: {
        ...deal,
        deal_lines: dealLines || [],
      },
    });
  } catch (error: any) {
    console.error('Error fetching deal:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to fetch deal',
    });
  }
});

//Create deal
router.post('/', authenticateUser, authorizeRoles(['Administrator', 'Manager']), blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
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
      title,
      company_id,
      deal_type,
      stage = 'lead',
      owner_user_id,
      expected_close_date,
      close_date,
      currency_code,
      amount,
      source,
      notes,
    } = req.body;

    if (!title || !company_id || !deal_type) {
      return res.status(400).json({
        success: false,
        error: 'Title, company_id, and deal_type are required',
      });
    }

    //Generate display number
    const displayNumber = await generateDisplayNumber(supabase, 'DEAL', userOrgId, isTest);

    //Get FX rate for today or specified date
    const rateDate = close_date ? new Date(close_date) : new Date();
    const fxRate = await getFXRateForDate(rateDate.toISOString().split('T')[0]);
    const fxRateId = await getFXRateIdForDate(rateDate.toISOString().split('T')[0]);
    
    let amountReportingCurrency = null;
    if (amount && currency_code && fxRate) {
      amountReportingCurrency = convertCurrency(
        Number(amount),
        currency_code as CurrencyCode,
        'USD', //Default reporting currency
        fxRate
      );
      amountReportingCurrency = roundCurrency(amountReportingCurrency);
    }

    const { data: deal, error } = await supabase
      .from('deals')
      .insert({
        display_number: displayNumber,
        title,
        company_id,
        deal_type,
        stage,
        owner_user_id: owner_user_id || userId,
        expected_close_date,
        close_date,
        currency_code,
        amount: amount ? Number(amount) : null,
        fx_rate_id: fxRateId,
        amount_reporting_currency: amountReportingCurrency,
        source,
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
      data: deal,
    });
  } catch (error: any) {
    console.error('Error creating deal:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to create deal',
    });
  }
});

//Update deal
router.patch('/:id', authenticateUser, authorizeRoles(['Administrator', 'Manager']), blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userId = req.user?.id;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { id } = req.params;

    //Check if deal exists and belongs to user's organization
    let dealCheckQuery = supabase
      .from('deals')
      .select('id, close_date, currency_code, amount, deal_type, stage')
      .eq('id', id)
      .eq('is_test', isTest);
    
    dealCheckQuery = addOrganizationFilter(dealCheckQuery, userRole, userOrgId);
    const { data: existingDeal, error: fetchError } = await dealCheckQuery.single();

    if (fetchError || !existingDeal) {
      return res.status(404).json({
        success: false,
        error: 'Deal not found',
      });
    }

    // Check editability using database function
    const { data: canEdit, error: editabilityError } = await supabase.rpc('can_edit_deal', {
      deal_id_param: id
    });

    if (editabilityError) {
      console.error('Error checking deal editability:', editabilityError);
    } else if (canEdit === false) {
      return res.status(400).json({
        success: false,
        error: 'Deal cannot be edited. Related shipments are in transit or later stages, or sales order is finalized.',
      });
    }

    // Validate stage based on deal_type
    if (req.body.stage !== undefined) {
      const dealType = req.body.deal_type || existingDeal.deal_type;
      const newStage = req.body.stage;
      
      const validStages = dealType === 'purchase' 
        ? ['planned', 'negotiation', 'won', 'lost']
        : ['planned', 'proposal', 'negotiation', 'won', 'lost'];
      
      if (!validStages.includes(newStage)) {
        return res.status(400).json({
          success: false,
          error: `Invalid stage '${newStage}' for ${dealType} deal. Valid stages: ${validStages.join(', ')}`,
        });
      }
    }

    const updateData: any = {
      updated_by: userId,
      updated_at: new Date().toISOString(),
    };

    //Only update provided fields
    if (req.body.title !== undefined) updateData.title = req.body.title;
    if (req.body.company_id !== undefined) updateData.company_id = req.body.company_id;
    if (req.body.deal_type !== undefined) updateData.deal_type = req.body.deal_type;
    if (req.body.stage !== undefined) updateData.stage = req.body.stage;
    if (req.body.owner_user_id !== undefined) updateData.owner_user_id = req.body.owner_user_id;
    if (req.body.expected_close_date !== undefined) updateData.expected_close_date = req.body.expected_close_date;
    if (req.body.close_date !== undefined) updateData.close_date = req.body.close_date;
    if (req.body.source !== undefined) updateData.source = req.body.source;
    if (req.body.notes !== undefined) updateData.notes = req.body.notes;

    //Handle amount and FX conversion
    if (req.body.amount !== undefined || req.body.currency_code !== undefined || req.body.close_date !== undefined) {
      const amount = req.body.amount !== undefined ? req.body.amount : existingDeal.amount;
      const currencyCode = req.body.currency_code !== undefined ? req.body.currency_code : existingDeal.currency_code;
      const closeDate = req.body.close_date !== undefined ? req.body.close_date : existingDeal.close_date;

      if (amount !== undefined) updateData.amount = Number(amount);
      if (currencyCode !== undefined) updateData.currency_code = currencyCode;

      //Recalculate FX conversion if amount or currency changed
      if (amount && currencyCode) {
        const rateDate = closeDate ? new Date(closeDate) : new Date();
        const fxRate = await getFXRateForDate(rateDate.toISOString().split('T')[0]);
        const fxRateId = await getFXRateIdForDate(rateDate.toISOString().split('T')[0]);
        
        if (fxRate && fxRateId) {
          updateData.fx_rate_id = fxRateId;
          const amountReportingCurrency = convertCurrency(
            Number(amount),
            currencyCode as CurrencyCode,
            'USD',
            fxRate
          );
          updateData.amount_reporting_currency = roundCurrency(amountReportingCurrency);
        }
      }
    }

    let updateQuery = supabase
      .from('deals')
      .update(updateData)
      .eq('id', id);
    
    updateQuery = addOrganizationFilter(updateQuery, userRole, userOrgId);
    const { data: deal, error } = await updateQuery.select().single();

    if (error) throw error;

    res.status(200).json({
      success: true,
      data: deal,
    });
  } catch (error: any) {
    console.error('Error updating deal:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to update deal',
    });
  }
});

//Delete deal
router.delete('/:id', authenticateUser, authorizeRoles(['Administrator', 'Manager']), blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { id } = req.params;

    //Check if deal exists and belongs to user's organization
    let dealCheckQuery = supabase
      .from('deals')
      .select('id')
      .eq('id', id)
      .eq('is_test', isTest);
    
    dealCheckQuery = addOrganizationFilter(dealCheckQuery, userRole, userOrgId);
    const { data: existingDeal, error: fetchError } = await dealCheckQuery.single();

    if (fetchError || !existingDeal) {
      return res.status(404).json({
        success: false,
        error: 'Deal not found',
      });
    }

    let deleteQuery = supabase
      .from('deals')
      .delete()
      .eq('id', id);
    
    deleteQuery = addOrganizationFilter(deleteQuery, userRole, userOrgId);
    const { error } = await deleteQuery;

    if (error) throw error;

    res.status(200).json({
      success: true,
      message: 'Deal deleted successfully',
    });
  } catch (error: any) {
    console.error('Error deleting deal:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to delete deal',
    });
  }
});

//Add deal line
router.post('/:id/lines', authenticateUser, authorizeRoles(['Administrator', 'Manager']), blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userId = req.user?.id;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const organizationId = getUserOrganizationId(userRole, userOrgId);
    const { id: dealId } = req.params;

    if (!organizationId) {
      return res.status(400).json({
        success: false,
        error: 'User must be associated with an organization',
      });
    }

    const {
      sku_id,
      warehouse_id,
      quantity,
      unit_price_amount,
      unit_price_currency,
      status = 'open',
      planned_bale_weight_kg,
    } = req.body;

    if (!sku_id || !quantity) {
      return res.status(400).json({
        success: false,
        error: 'sku_id and quantity are required',
      });
    }

    //Get deal to get FX rate - verify it belongs to user's organization
    let dealQuery = supabase
      .from('deals')
      .select('fx_rate_id, close_date')
      .eq('id', dealId)
      .eq('is_test', isTest);
    
    dealQuery = addOrganizationFilter(dealQuery, userRole, userOrgId);
    const { data: deal, error: dealError } = await dealQuery.single();

    if (dealError || !deal) {
      return res.status(404).json({
        success: false,
        error: 'Deal not found',
      });
    }

    //Calculate line total
    const lineTotal = unit_price_amount ? Number(unit_price_amount) * Number(quantity) : null;

    //Get FX rate for conversion
    let lineTotalReportingCurrency = null;
    if (lineTotal && unit_price_currency && deal.fx_rate_id) {
      const { data: fxRate } = await supabase
        .from('daily_fx_rates')
        .select('*')
        .eq('id', deal.fx_rate_id)
        .single();

      if (fxRate) {
        lineTotalReportingCurrency = convertCurrency(
          lineTotal,
          unit_price_currency as CurrencyCode,
          'USD',
          fxRate
        );
        lineTotalReportingCurrency = roundCurrency(lineTotalReportingCurrency);
      }
    }

    const { data: dealLine, error } = await supabase
      .from('deal_lines')
      .insert({
        deal_id: dealId,
        sku_id,
        warehouse_id,
        quantity: Number(quantity),
        unit_price_amount: unit_price_amount ? Number(unit_price_amount) : null,
        unit_price_currency: unit_price_currency || null,
        line_total_amount: lineTotal,
        fx_rate_id: deal.fx_rate_id || null,
        line_total_reporting_currency: lineTotalReportingCurrency,
        status,
        planned_bale_weight_kg: planned_bale_weight_kg ? Number(planned_bale_weight_kg) : null,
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
      data: dealLine,
    });
  } catch (error: any) {
    console.error('Error creating deal line:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to create deal line',
    });
  }
});

//Update deal line
router.patch('/:id/lines/:lineId', authenticateUser, authorizeRoles(['Administrator', 'Manager']), blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userId = req.user?.id;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { id: dealId, lineId } = req.params;

    //Check if deal line exists and belongs to user's organization
    let lineCheckQuery = supabase
      .from('deal_lines')
      .select('id, deal_id, unit_price_amount, quantity, unit_price_currency')
      .eq('id', lineId)
      .eq('deal_id', dealId)
      .eq('is_test', isTest);
    
    lineCheckQuery = addOrganizationFilter(lineCheckQuery, userRole, userOrgId);
    const { data: existingLine, error: fetchError } = await lineCheckQuery.single();

    if (fetchError || !existingLine) {
      return res.status(404).json({
        success: false,
        error: 'Deal line not found',
      });
    }

    //Get deal for FX rate - verify it belongs to user's organization
    let dealQuery = supabase
      .from('deals')
      .select('fx_rate_id')
      .eq('id', dealId);
    
    dealQuery = addOrganizationFilter(dealQuery, userRole, userOrgId);
    const { data: deal } = await dealQuery.single();

    const updateData: any = {
      updated_by: userId,
      updated_at: new Date().toISOString(),
    };

    if (req.body.sku_id !== undefined) updateData.sku_id = req.body.sku_id;
    if (req.body.warehouse_id !== undefined) updateData.warehouse_id = req.body.warehouse_id;
    if (req.body.quantity !== undefined) updateData.quantity = Number(req.body.quantity);
    if (req.body.unit_price_amount !== undefined) updateData.unit_price_amount = req.body.unit_price_amount ? Number(req.body.unit_price_amount) : null;
    if (req.body.unit_price_currency !== undefined) updateData.unit_price_currency = req.body.unit_price_currency;
    if (req.body.status !== undefined) updateData.status = req.body.status;
    if (req.body.planned_bale_weight_kg !== undefined) updateData.planned_bale_weight_kg = req.body.planned_bale_weight_kg ? Number(req.body.planned_bale_weight_kg) : null;

    //Recalculate line total if price or quantity changed
    if (req.body.unit_price_amount !== undefined || req.body.quantity !== undefined || req.body.unit_price_currency !== undefined) {
      const unitPrice = updateData.unit_price_amount !== undefined ? updateData.unit_price_amount : existingLine.unit_price_amount;
      const quantity = updateData.quantity !== undefined ? updateData.quantity : existingLine.quantity;
      const currency = updateData.unit_price_currency !== undefined ? updateData.unit_price_currency : existingLine.unit_price_currency;

      const lineTotal = unitPrice ? Number(unitPrice) * Number(quantity) : null;
      updateData.line_total_amount = lineTotal;

      //Recalculate reporting currency
      if (lineTotal && currency && deal?.fx_rate_id) {
        const { data: fxRate } = await supabase
          .from('daily_fx_rates')
          .select('*')
          .eq('id', deal.fx_rate_id)
          .single();

        if (fxRate) {
          const lineTotalReportingCurrency = convertCurrency(
            lineTotal,
            currency as CurrencyCode,
            'USD',
            fxRate
          );
          updateData.line_total_reporting_currency = roundCurrency(lineTotalReportingCurrency);
        }
      }
    }

    let updateQuery = supabase
      .from('deal_lines')
      .update(updateData)
      .eq('id', lineId);
    
    updateQuery = addOrganizationFilter(updateQuery, userRole, userOrgId);
    const { data: dealLine, error } = await updateQuery.select().single();

    if (error) throw error;

    res.status(200).json({
      success: true,
      data: dealLine,
    });
  } catch (error: any) {
    console.error('Error updating deal line:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to update deal line',
    });
  }
});

//Delete deal line
router.delete('/:id/lines/:lineId', authenticateUser, authorizeRoles(['Administrator', 'Manager']), blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { id: dealId, lineId } = req.params;

    //Check if deal line exists and belongs to user's organization
    let lineCheckQuery = supabase
      .from('deal_lines')
      .select('id')
      .eq('id', lineId)
      .eq('deal_id', dealId)
      .eq('is_test', isTest);
    
    lineCheckQuery = addOrganizationFilter(lineCheckQuery, userRole, userOrgId);
    const { data: existingLine, error: fetchError } = await lineCheckQuery.single();

    if (fetchError || !existingLine) {
      return res.status(404).json({
        success: false,
        error: 'Deal line not found',
      });
    }

    // Check if any bales have been received for this deal line
    const { data: bales, error: balesError } = await supabase
      .from('bales')
      .select('id')
      .eq('deal_line_id', lineId)
      .limit(1);

    if (balesError) {
      console.error('Error checking bales:', balesError);
    } else if (bales && bales.length > 0) {
      return res.status(400).json({
        success: false,
        error: 'Cannot delete deal line. Bales have already been received for this line.',
      });
    }

    let deleteQuery = supabase
      .from('deal_lines')
      .delete()
      .eq('id', lineId);
    
    deleteQuery = addOrganizationFilter(deleteQuery, userRole, userOrgId);
    const { error } = await deleteQuery;

    if (error) throw error;

    res.status(200).json({
      success: true,
      message: 'Deal line deleted successfully',
    });
  } catch (error: any) {
    console.error('Error deleting deal line:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to delete deal line',
    });
  }
});

export default router;

