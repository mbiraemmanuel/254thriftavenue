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

//Get all bills (with filters)
// View: Managers, Admins, Super Admins, Accountants, Viewers
router.get('/', authenticateUser, authorizeRoles(['Administrator', 'Manager', 'Accountant', 'Viewer', 'Super Administrator']), async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { status, company_id, shipment_id } = req.query;

    let query = supabase
      .from('bills')
      .select(`
        *,
        companies(name),
        shipments(shipment_number)
      `)
      .eq('is_test', isTest);

    if (status) {
      query = query.eq('status', status as string);
    }

    if (company_id) {
      query = query.eq('company_id', company_id as string);
    }

    if (shipment_id) {
      query = query.eq('shipment_id', shipment_id as string);
    }

    query = addOrganizationFilter(query, userRole, userOrgId);
    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) throw error;

    res.status(200).json({
      success: true,
      data: data || [],
    });
  } catch (error: any) {
    console.error('Error fetching bills:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to fetch bills',
    });
  }
});

//Get bill by ID
router.get('/:id', authenticateUser, authorizeRoles(['Administrator', 'Manager', 'Accountant', 'Viewer', 'Super Administrator']), async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { id } = req.params;

    let billQuery = supabase
      .from('bills')
      .select(`
        *,
        companies(name, address, city, country, phone, email),
        shipments(shipment_number, direction, status)
      `)
      .eq('id', id)
      .eq('is_test', isTest);
    
    billQuery = addOrganizationFilter(billQuery, userRole, userOrgId);
    const { data: bill, error } = await billQuery.single();

    if (error) throw error;
    if (!bill) {
      return res.status(404).json({
        success: false,
        error: 'Bill not found',
      });
    }

    res.status(200).json({
      success: true,
      data: bill,
    });
  } catch (error: any) {
    console.error('Error fetching bill:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to fetch bill',
    });
  }
});

//Create bill
// Create: Managers, Admins, Super Admins
router.post('/', authenticateUser, authorizeRoles(['Administrator', 'Manager', 'Super Administrator']), blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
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
      company_id,
      shipment_id,
      issue_date,
      due_date,
      amount,
      currency_code,
      status = 'draft',
      notes,
    } = req.body;

    if (!company_id || !issue_date || !amount) {
      return res.status(400).json({
        success: false,
        error: 'company_id, issue_date, and amount are required',
      });
    }

    //Generate display number
    const displayNumber = await generateDisplayNumber(supabase, 'BILL', userOrgId, isTest);

    //Get FX rate for issue date
    const fxRate = await getFXRateForDate(issue_date);
    const fxRateId = await getFXRateIdForDate(issue_date);
    
    let amountReportingCurrency = null;
    if (amount && currency_code && fxRate) {
      amountReportingCurrency = convertCurrency(
        Number(amount),
        currency_code as CurrencyCode,
        'USD',
        fxRate
      );
      amountReportingCurrency = roundCurrency(amountReportingCurrency);
    }

    const { data: bill, error } = await supabase
      .from('bills')
      .insert({
        display_number: displayNumber,
        company_id,
        shipment_id,
        issue_date,
        due_date,
        amount: Number(amount),
        currency_code: currency_code || 'USD',
        fx_rate_id: fxRateId,
        amount_reporting_currency: amountReportingCurrency,
        status,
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
      data: bill,
    });
  } catch (error: any) {
    console.error('Error creating bill:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to create bill',
    });
  }
});

//Update bill
router.patch('/:id', authenticateUser, authorizeRoles(['Administrator', 'Manager', 'Super Administrator']), blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userId = req.user?.id;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { id } = req.params;

    //Check if bill exists and belongs to user's organization
    let billCheckQuery = supabase
      .from('bills')
      .select('id, issue_date, currency_code, amount')
      .eq('id', id)
      .eq('is_test', isTest);
    
    billCheckQuery = addOrganizationFilter(billCheckQuery, userRole, userOrgId);
    const { data: existingBill, error: fetchError } = await billCheckQuery.single();

    if (fetchError || !existingBill) {
      return res.status(404).json({
        success: false,
        error: 'Bill not found',
      });
    }

    const updateData: any = {
      updated_by: userId,
      updated_at: new Date().toISOString(),
    };

    //Only update provided fields
    if (req.body.company_id !== undefined) updateData.company_id = req.body.company_id;
    if (req.body.shipment_id !== undefined) updateData.shipment_id = req.body.shipment_id;
    if (req.body.issue_date !== undefined) updateData.issue_date = req.body.issue_date;
    if (req.body.due_date !== undefined) updateData.due_date = req.body.due_date;
    if (req.body.status !== undefined) updateData.status = req.body.status;
    if (req.body.notes !== undefined) updateData.notes = req.body.notes;

    //Handle amount and FX conversion
    if (req.body.amount !== undefined || req.body.currency_code !== undefined || req.body.issue_date !== undefined) {
      const amount = req.body.amount !== undefined ? req.body.amount : existingBill.amount;
      const currencyCode = req.body.currency_code !== undefined ? req.body.currency_code : existingBill.currency_code;
      const issueDate = req.body.issue_date !== undefined ? req.body.issue_date : existingBill.issue_date;

      if (amount !== undefined) updateData.amount = Number(amount);
      if (currencyCode !== undefined) updateData.currency_code = currencyCode;

      //Recalculate FX conversion if amount or currency changed
      if (amount && currencyCode && issueDate) {
        const fxRate = await getFXRateForDate(issueDate);
        const fxRateId = await getFXRateIdForDate(issueDate);
        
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
      .from('bills')
      .update(updateData)
      .eq('id', id);
    
    updateQuery = addOrganizationFilter(updateQuery, userRole, userOrgId);
    const { data: bill, error } = await updateQuery.select().single();

    if (error) throw error;

    res.status(200).json({
      success: true,
      data: bill,
    });
  } catch (error: any) {
    console.error('Error updating bill:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to update bill',
    });
  }
});

//Delete bill
router.delete('/:id', authenticateUser, authorizeRoles(['Administrator', 'Super Administrator']), blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { id } = req.params;

    //Check if bill exists and belongs to user's organization
    let billCheckQuery = supabase
      .from('bills')
      .select('id')
      .eq('id', id)
      .eq('is_test', isTest);
    
    billCheckQuery = addOrganizationFilter(billCheckQuery, userRole, userOrgId);
    const { data: existingBill, error: fetchError } = await billCheckQuery.single();

    if (fetchError || !existingBill) {
      return res.status(404).json({
        success: false,
        error: 'Bill not found',
      });
    }

    let deleteQuery = supabase
      .from('bills')
      .delete()
      .eq('id', id);
    
    deleteQuery = addOrganizationFilter(deleteQuery, userRole, userOrgId);
    const { error } = await deleteQuery;

    if (error) throw error;

    res.status(200).json({
      success: true,
      message: 'Bill deleted successfully',
    });
  } catch (error: any) {
    console.error('Error deleting bill:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to delete bill',
    });
  }
});

// ============================================================================
// Bill Lines Endpoints
// ============================================================================

// Get all bill lines for a bill
router.get('/:billId/lines', authenticateUser, authorizeRoles(['Administrator', 'Manager', 'Accountant', 'Viewer', 'Super Administrator']), async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { billId } = req.params;

    // Verify bill exists and belongs to user's organization
    let billQuery = supabase
      .from('bills')
      .select('id')
      .eq('id', billId)
      .eq('is_test', isTest);
    
    billQuery = addOrganizationFilter(billQuery, userRole, userOrgId);
    const { data: bill, error: billError } = await billQuery.single();

    if (billError || !bill) {
      return res.status(404).json({
        success: false,
        error: 'Bill not found',
      });
    }

    let query = supabase
      .from('bill_lines')
      .select('*')
      .eq('bill_id', billId)
      .eq('is_test', isTest);
    
    query = addOrganizationFilter(query, userRole, userOrgId);
    const { data, error } = await query.order('line_number', { ascending: true });

    if (error) throw error;

    res.status(200).json({
      success: true,
      data: data || [],
    });
  } catch (error: any) {
    console.error('Error fetching bill lines:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to fetch bill lines',
    });
  }
});

// Create bill line
router.post('/:billId/lines', authenticateUser, authorizeRoles(['Administrator', 'Manager', 'Warehouse Staff', 'Super Administrator']), blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userId = req.user?.id;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const organizationId = getUserOrganizationId(userRole, userOrgId);
    const { billId } = req.params;

    if (!organizationId) {
      return res.status(400).json({
        success: false,
        error: 'User must be associated with an organization',
      });
    }

    // Verify bill exists and belongs to user's organization
    let billQuery = supabase
      .from('bills')
      .select('id, status')
      .eq('id', billId)
      .eq('is_test', isTest);
    
    billQuery = addOrganizationFilter(billQuery, userRole, userOrgId);
    const { data: bill, error: billError } = await billQuery.single();

    if (billError || !bill) {
      return res.status(404).json({
        success: false,
        error: 'Bill not found',
      });
    }

    // Don't allow adding lines to paid or cancelled bills
    if (bill.status === 'paid' || bill.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        error: 'Cannot add lines to paid or cancelled bills',
      });
    }

    const { line_number, description, amount, currency_code } = req.body;

    if (!line_number || !description || amount === undefined || !currency_code) {
      return res.status(400).json({
        success: false,
        error: 'line_number, description, amount, and currency_code are required',
      });
    }

    // Validate currency code
    const validCurrencies = ['USD', 'KES', 'CNY'];
    if (!validCurrencies.includes(currency_code)) {
      return res.status(400).json({
        success: false,
        error: `Invalid currency_code. Valid currencies: ${validCurrencies.join(', ')}`,
      });
    }

    // Check if line_number already exists for this bill
    const { data: existingLine } = await supabase
      .from('bill_lines')
      .select('id')
      .eq('bill_id', billId)
      .eq('line_number', line_number)
      .single();

    if (existingLine) {
      return res.status(400).json({
        success: false,
        error: `Line number ${line_number} already exists for this bill`,
      });
    }

    const { data: billLine, error } = await supabase
      .from('bill_lines')
      .insert({
        bill_id: billId,
        line_number: Number(line_number),
        description,
        amount: Number(amount),
        currency_code,
        organization_id: organizationId,
        is_test: isTest,
        created_by: userId,
        updated_by: userId,
      })
      .select()
      .single();

    if (error) throw error;

    // Recalculate bill total from lines
    await recalculateBillTotal(supabase, billId, isTest, userId);

    res.status(201).json({
      success: true,
      data: billLine,
    });
  } catch (error: any) {
    console.error('Error creating bill line:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to create bill line',
    });
  }
});

// Update bill line
router.patch('/:billId/lines/:lineId', authenticateUser, authorizeRoles(['Administrator', 'Manager', 'Super Administrator']), blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userId = req.user?.id;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { billId, lineId } = req.params;

    // Verify bill line exists and belongs to user's organization
    let lineQuery = supabase
      .from('bill_lines')
      .select('*, bills(id, status)')
      .eq('id', lineId)
      .eq('bill_id', billId)
      .eq('is_test', isTest);
    
    lineQuery = addOrganizationFilter(lineQuery, userRole, userOrgId);
    const { data: existingLine, error: fetchError } = await lineQuery.single();

    if (fetchError || !existingLine) {
      return res.status(404).json({
        success: false,
        error: 'Bill line not found',
      });
    }

    // Don't allow updating lines in paid or cancelled bills
    if (existingLine.bills?.status === 'paid' || existingLine.bills?.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        error: 'Cannot update lines in paid or cancelled bills',
      });
    }

    const updateData: any = {
      updated_by: userId,
      updated_at: new Date().toISOString(),
    };

    if (req.body.line_number !== undefined) updateData.line_number = Number(req.body.line_number);
    if (req.body.description !== undefined) updateData.description = req.body.description;
    if (req.body.amount !== undefined) updateData.amount = Number(req.body.amount);
    if (req.body.currency_code !== undefined) {
      const validCurrencies = ['USD', 'KES', 'CNY'];
      if (!validCurrencies.includes(req.body.currency_code)) {
        return res.status(400).json({
          success: false,
          error: `Invalid currency_code. Valid currencies: ${validCurrencies.join(', ')}`,
        });
      }
      updateData.currency_code = req.body.currency_code;
    }

    // Check if new line_number conflicts with existing line
    if (req.body.line_number !== undefined && req.body.line_number !== existingLine.line_number) {
      const { data: conflictingLine } = await supabase
        .from('bill_lines')
        .select('id')
        .eq('bill_id', billId)
        .eq('line_number', req.body.line_number)
        .neq('id', lineId)
        .single();

      if (conflictingLine) {
        return res.status(400).json({
          success: false,
          error: `Line number ${req.body.line_number} already exists for this bill`,
        });
      }
    }

    let updateQuery = supabase
      .from('bill_lines')
      .update(updateData)
      .eq('id', lineId);
    
    updateQuery = addOrganizationFilter(updateQuery, userRole, userOrgId);
    const { data: billLine, error } = await updateQuery.select().single();

    if (error) throw error;

    // Recalculate bill total from lines
    await recalculateBillTotal(supabase, billId, isTest, userId);

    res.status(200).json({
      success: true,
      data: billLine,
    });
  } catch (error: any) {
    console.error('Error updating bill line:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to update bill line',
    });
  }
});

// Delete bill line
router.delete('/:billId/lines/:lineId', authenticateUser, authorizeRoles(['Administrator', 'Super Administrator']), blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userId = req.user?.id;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { billId, lineId } = req.params;

    // Verify bill line exists and belongs to user's organization
    let lineQuery = supabase
      .from('bill_lines')
      .select('*, bills(id, status)')
      .eq('id', lineId)
      .eq('bill_id', billId)
      .eq('is_test', isTest);
    
    lineQuery = addOrganizationFilter(lineQuery, userRole, userOrgId);
    const { data: existingLine, error: fetchError } = await lineQuery.single();

    if (fetchError || !existingLine) {
      return res.status(404).json({
        success: false,
        error: 'Bill line not found',
      });
    }

    // Don't allow deleting lines from paid or cancelled bills
    if (existingLine.bills?.status === 'paid' || existingLine.bills?.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        error: 'Cannot delete lines from paid or cancelled bills',
      });
    }

    let deleteQuery = supabase
      .from('bill_lines')
      .delete()
      .eq('id', lineId);
    
    deleteQuery = addOrganizationFilter(deleteQuery, userRole, userOrgId);
    const { error } = await deleteQuery;

    if (error) throw error;

    // Recalculate bill total from lines
    await recalculateBillTotal(supabase, billId, isTest, userId);

    res.status(200).json({
      success: true,
      message: 'Bill line deleted successfully',
    });
  } catch (error: any) {
    console.error('Error deleting bill line:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to delete bill line',
    });
  }
});

// Helper function to recalculate bill total from lines
async function recalculateBillTotal(supabase: any, billId: string, isTest: boolean, userId: string): Promise<void> {
  try {
    // Get all bill lines
    const { data: lines, error: linesError } = await supabase
      .from('bill_lines')
      .select('amount, currency_code')
      .eq('bill_id', billId)
      .eq('is_test', isTest);

    if (linesError) throw linesError;

    // Calculate total (assuming all lines are in the same currency for simplicity)
    // In a more complex scenario, you'd need to convert currencies
    const total = lines?.reduce((sum, line) => sum + Number(line.amount || 0), 0) || 0;

    // Get bill to get its currency
    const { data: bill } = await supabase
      .from('bills')
      .select('currency_code, fx_rate_id')
      .eq('id', billId)
      .single();

    // Update bill amount
    await supabase
      .from('bills')
      .update({
        amount: total,
        updated_by: userId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', billId);
  } catch (error: any) {
    console.error('Error recalculating bill total:', error);
    throw error;
  }
}

export default router;

