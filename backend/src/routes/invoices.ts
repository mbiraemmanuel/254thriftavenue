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

//Get all invoices (with filters)
// View: Managers, Admins, Super Admins, Accountants, Viewers, Warehouse Staff
router.get('/', authenticateUser, authorizeRoles(['Administrator', 'Manager', 'Accountant', 'Viewer', 'Warehouse Staff', 'Super Administrator']), async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { status, payment_status, sales_order_id, deal_id } = req.query;

    let query = supabase
      .from('invoices')
      .select(`
        *,
        sales_orders!inner(display_number, company_id, companies(name)),
        deals(id, display_number, title)
      `)
      .eq('is_test', isTest);

    if (status) {
      query = query.eq('status', status as string);
    }

    if (payment_status) {
      query = query.eq('payment_status', payment_status as string);
    }

    if (sales_order_id) {
      query = query.eq('sales_order_id', sales_order_id as string);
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
    console.error('Error fetching invoices:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to fetch invoices',
    });
  }
});

//Get invoice by ID
router.get('/:id', authenticateUser, authorizeRoles(['Administrator', 'Manager', 'Accountant', 'Viewer', 'Warehouse Staff', 'Super Administrator']), async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { id } = req.params;

    let query = supabase
      .from('invoices')
      .select(`
        *,
        sales_orders!inner(display_number, company_id, companies(name), warehouse_id, warehouses(name)),
        deals(id, display_number, title),
        invoice_shipments(shipment_id, shipments(display_number, direction, status)),
        invoice_payments(*)
      `)
      .eq('id', id)
      .eq('is_test', isTest)
      .single();

    query = addOrganizationFilter(query, userRole, userOrgId);
    const { data: invoice, error } = await query;

    if (error) throw error;

    if (!invoice) {
      return res.status(404).json({
        success: false,
        error: 'Invoice not found',
      });
    }

    res.status(200).json({
      success: true,
      data: invoice,
    });
  } catch (error: any) {
    console.error('Error fetching invoice:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to fetch invoice',
    });
  }
});

//Create invoice
// Create: Managers, Admins, Super Admins, Warehouse Staff
router.post('/', authenticateUser, authorizeRoles(['Administrator', 'Manager', 'Super Administrator', 'Warehouse Staff']), blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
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
      sales_order_id,
      deal_id,
      issue_date,
      due_date,
      subtotal_amount,
      service_fee_amount,
      vat_amount,
      total_amount,
      currency_code,
      notes,
      invoice_footer_text,
      shipment_ids, // Array of shipment IDs to link
    } = req.body;

    if (!sales_order_id) {
      return res.status(400).json({
        success: false,
        error: 'sales_order_id is required',
      });
    }

    // Verify sales order exists and belongs to organization
    const { data: salesOrder, error: soError } = await supabase
      .from('sales_orders')
      .select('id, organization_id, deal_id, company_id, total_amount, currency_code, fx_rate_id')
      .eq('id', sales_order_id)
      .eq('organization_id', organizationId)
      .eq('is_test', isTest)
      .single();

    if (soError || !salesOrder) {
      return res.status(404).json({
        success: false,
        error: 'Sales order not found',
      });
    }

    // Check if invoice already exists for this sales order
    const { data: existingInvoice } = await supabase
      .from('invoices')
      .select('id')
      .eq('sales_order_id', sales_order_id)
      .eq('organization_id', organizationId)
      .eq('is_test', isTest)
      .single();

    if (existingInvoice) {
      return res.status(400).json({
        success: false,
        error: 'Invoice already exists for this sales order',
      });
    }

    // Generate display number
    const { data: displayNumberData, error: displayNumberError } = await supabase
      .rpc('generate_display_number', {
        entity_type_param: 'INV',
        organization_id_param: organizationId,
        is_test_param: isTest,
        sku_code_param: null,
      });

    if (displayNumberError || !displayNumberData) {
      return res.status(500).json({
        success: false,
        error: `Failed to generate display number: ${displayNumberError?.message || 'Unknown error'}`,
      });
    }

    // Get FX rate for issue date
    const rateDate = issue_date || new Date().toISOString().split('T')[0];
    const fxRate = await getFXRateForDate(rateDate);
    const fxRateId = await getFXRateIdForDate(rateDate);
    
    let totalReportingCurrency = null;
    if (total_amount && currency_code && fxRate) {
      totalReportingCurrency = convertCurrency(
        Number(total_amount),
        currency_code as CurrencyCode,
        'USD',
        fxRate
      );
      totalReportingCurrency = roundCurrency(totalReportingCurrency);
    }

    // Create invoice
    const { data: invoice, error: invoiceError } = await supabase
      .from('invoices')
      .insert({
        display_number: displayNumberData,
        sales_order_id,
        deal_id: deal_id || salesOrder.deal_id,
        issue_date: issue_date || new Date().toISOString().split('T')[0],
        due_date,
        subtotal_amount: subtotal_amount ?? salesOrder.total_amount ?? 0,
        service_fee_amount: service_fee_amount ?? 0,
        vat_amount: vat_amount ?? 0,
        total_amount: total_amount ?? salesOrder.total_amount ?? 0,
        currency_code: currency_code || salesOrder.currency_code || 'KES',
        fx_rate_id: fxRateId || salesOrder.fx_rate_id,
        total_reporting_currency: totalReportingCurrency,
        status: 'draft',
        payment_status: 'unpaid',
        notes,
        invoice_footer_text,
        organization_id: organizationId,
        is_test: isTest,
        created_by: userId,
        updated_by: userId,
      })
      .select()
      .single();

    if (invoiceError) throw invoiceError;

    // Link shipments if provided
    if (shipment_ids && Array.isArray(shipment_ids) && shipment_ids.length > 0) {
      const invoiceShipments = shipment_ids.map((shipment_id: string) => ({
        invoice_id: invoice.id,
        shipment_id,
        organization_id: organizationId,
      }));

      const { error: linkError } = await supabase
        .from('invoice_shipments')
        .insert(invoiceShipments);

      if (linkError) {
        console.error('Error linking shipments to invoice:', linkError);
        // Don't fail the request, just log the error
      }
    }

    res.status(201).json({
      success: true,
      data: invoice,
    });
  } catch (error: any) {
    console.error('Error creating invoice:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to create invoice',
    });
  }
});

//Update invoice
router.patch('/:id', authenticateUser, authorizeRoles(['Administrator', 'Manager', 'Super Administrator']), blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userId = req.user?.id;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const organizationId = getUserOrganizationId(userRole, userOrgId);
    const { id } = req.params;

    if (!organizationId) {
      return res.status(400).json({
        success: false,
        error: 'User must be associated with an organization',
      });
    }

    // Verify invoice exists and belongs to organization
    const { data: existingInvoice, error: checkError } = await supabase
      .from('invoices')
      .select('id, status')
      .eq('id', id)
      .eq('organization_id', organizationId)
      .eq('is_test', isTest)
      .single();

    if (checkError || !existingInvoice) {
      return res.status(404).json({
        success: false,
        error: 'Invoice not found',
      });
    }

    const {
      issue_date,
      due_date,
      subtotal_amount,
      service_fee_amount,
      vat_amount,
      total_amount,
      currency_code,
      status,
      payment_status,
      payment_method,
      notes,
      invoice_footer_text,
    } = req.body;

    // Get FX rate if total_amount or currency_code changed
    let fxRateId = existingInvoice.fx_rate_id;
    let totalReportingCurrency = existingInvoice.total_reporting_currency;
    
    if ((total_amount !== undefined || currency_code !== undefined) && issue_date) {
      const rateDate = issue_date || new Date().toISOString().split('T')[0];
      const fxRate = await getFXRateForDate(rateDate);
      const newFxRateId = await getFXRateIdForDate(rateDate);
      
      if (fxRate && newFxRateId) {
        fxRateId = newFxRateId;
        const finalAmount = total_amount ?? existingInvoice.total_amount;
        const finalCurrency = currency_code ?? existingInvoice.currency_code;
        if (finalAmount && finalCurrency) {
          totalReportingCurrency = roundCurrency(
            convertCurrency(Number(finalAmount), finalCurrency as CurrencyCode, 'USD', fxRate)
          );
        }
      }
    }

    const { data: invoice, error } = await supabase
      .from('invoices')
      .update({
        issue_date,
        due_date,
        subtotal_amount,
        service_fee_amount,
        vat_amount,
        total_amount,
        currency_code,
        fx_rate_id: fxRateId,
        total_reporting_currency: totalReportingCurrency,
        status,
        payment_status,
        payment_method,
        notes,
        invoice_footer_text,
        updated_by: userId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    res.status(200).json({
      success: true,
      data: invoice,
    });
  } catch (error: any) {
    console.error('Error updating invoice:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to update invoice',
    });
  }
});

//Delete invoice
router.delete('/:id', authenticateUser, authorizeRoles(['Administrator', 'Super Administrator']), blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const organizationId = getUserOrganizationId(userRole, userOrgId);
    const { id } = req.params;

    if (!organizationId) {
      return res.status(400).json({
        success: false,
        error: 'User must be associated with an organization',
      });
    }

    // Verify invoice exists and belongs to organization
    const { data: existingInvoice, error: checkError } = await supabase
      .from('invoices')
      .select('id')
      .eq('id', id)
      .eq('organization_id', organizationId)
      .eq('is_test', isTest)
      .single();

    if (checkError || !existingInvoice) {
      return res.status(404).json({
        success: false,
        error: 'Invoice not found',
      });
    }

    const { error } = await supabase
      .from('invoices')
      .delete()
      .eq('id', id);

    if (error) throw error;

    res.status(200).json({
      success: true,
      message: 'Invoice deleted successfully',
    });
  } catch (error: any) {
    console.error('Error deleting invoice:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to delete invoice',
    });
  }
});

export default router;

