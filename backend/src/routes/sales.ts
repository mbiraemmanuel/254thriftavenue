import { Router, Request, Response } from 'express';
import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import path from 'path';
import { authenticateUser, blockInactiveOrganizationCRUD } from '../middleware/auth';
import { CreateSalesOrderRequest, AddBaleToOrderRequest, FinalizeOrderRequest } from '../types/sales';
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

// Get all sales orders
router.get('/orders', authenticateUser, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;

    let query = supabase
      .from('sales_orders')
      .select('*, companies(*), warehouses(code, name)')
      .eq('is_test', isTest);
    
    query = addOrganizationFilter(query, userRole, userOrgId);
    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) throw error;

    res.status(200).json({
      success: true,
      data,
    });
  } catch (error: any) {
    console.error('Error fetching sales orders:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to fetch sales orders',
      },
    });
  }
});

// Get single sales order with lines
router.get('/orders/:id', authenticateUser, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { id } = req.params;

    // Get order
    let orderQuery = supabase
      .from('sales_orders')
      .select('*, companies(*), warehouses(code, name)')
      .eq('id', id)
      .eq('is_test', isTest);
    
    orderQuery = addOrganizationFilter(orderQuery, userRole, userOrgId);
    const { data: order, error: orderError } = await orderQuery.single();

    if (orderError) throw orderError;

    // Get order lines
    let linesQuery = supabase
      .from('sales_order_lines')
      .select('*, skus(sku_code, name), bales(bale_code)')
      .eq('sales_order_id', id)
      .eq('is_test', isTest);
    
    linesQuery = addOrganizationFilter(linesQuery, userRole, userOrgId);
    const { data: lines, error: linesError } = await linesQuery
      .order('created_at', { ascending: true });

    if (linesError) throw linesError;

    res.status(200).json({
      success: true,
      data: {
        ...order,
        lines: lines || [],
      },
    });
  } catch (error: any) {
    console.error('Error fetching sales order:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to fetch sales order',
      },
    });
  }
});

// Create new sales order (draft)
router.post('/orders', authenticateUser, blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const userId = req.user!.id;
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const organizationId = getUserOrganizationId(userRole, userOrgId);
    const orderData: CreateSalesOrderRequest = req.body;

    if (!organizationId) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'User must be associated with an organization',
        },
      });
    }

    if (!orderData.company_id || !orderData.warehouse_id) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'company_id and warehouse_id are required',
        },
      });
    }

    // Generate display number
    const { data: displayNumberData, error: displayNumberError } = await supabase
      .rpc('generate_display_number', {
        entity_type_param: 'SO',
        organization_id_param: organizationId,
        is_test_param: isTest,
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

    const displayNumber = displayNumberData;

    // Validate deal_id if provided (must be unique, 1-to-1 relationship)
    if (orderData.deal_id) {
      const { data: existingOrder } = await supabase
        .from('sales_orders')
        .select('id')
        .eq('deal_id', orderData.deal_id)
        .eq('is_test', isTest)
        .single();
      
      if (existingOrder) {
        return res.status(400).json({
          success: false,
          error: {
            message: 'A sales order already exists for this deal',
          },
        });
      }
    }

    const { data, error } = await supabase
      .from('sales_orders')
      .insert({
        display_number: displayNumber,
        deal_id: orderData.deal_id || null,
        company_id: orderData.company_id,
        warehouse_id: orderData.warehouse_id,
        status: 'draft',
        currency_code: orderData.currency_code || 'KES',
        payment_method: orderData.payment_method || null,
        subtotal_amount: 0,
        service_fee_amount: orderData.service_fee_amount || 0,
        vat_amount: 0,
        total_amount: 0,
        payment_status: 'unpaid',
        shipping_address: orderData.shipping_address || null,
        shipping_city: orderData.shipping_city || null,
        shipping_country: orderData.shipping_country || null,
        shipping_postal_code: orderData.shipping_postal_code || null,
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
    console.error('Error creating sales order:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to create sales order',
      },
    });
  }
});

// Scan bale and add to order
router.post('/scan', authenticateUser, blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const userId = req.user!.id;
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const { bale_code, sales_order_id, unit_price_amount, unit_price_currency } = req.body as AddBaleToOrderRequest & { sales_order_id: string };

    if (!bale_code || !sales_order_id) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'bale_code and sales_order_id are required',
        },
      });
    }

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

    // Get order - verify it belongs to user's organization
    let orderQuery = supabase
      .from('sales_orders')
      .select('*')
      .eq('id', sales_order_id)
      .eq('is_test', isTest)
      .eq('status', 'draft');
    
    orderQuery = addOrganizationFilter(orderQuery, userRole, userOrgId);
    const { data: order, error: orderError } = await orderQuery.single();

    if (orderError || !order) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Sales order not found or not in draft status',
        },
      });
    }

    // Find bale - verify it belongs to user's organization
    let baleQuery = supabase
      .from('bales')
      .select('*, skus(sku_code, name), deal_lines(id, deal_id)')
      .eq('bale_code', bale_code)
      .eq('is_test', isTest);
    
    baleQuery = addOrganizationFilter(baleQuery, userRole, userOrgId);
    const { data: bale, error: baleError } = await baleQuery.single();

    if (baleError || !bale) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Bale not found',
        },
      });
    }

    // Validate bale is in stock at the order's warehouse
    if (bale.status !== 'in_stock' || bale.warehouse_id !== order.warehouse_id) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Bale is not in stock at the selected warehouse',
        },
      });
    }

    // Check if bale is already in the order
    let existingLineQuery = supabase
      .from('sales_order_lines')
      .select('id')
      .eq('sales_order_id', sales_order_id)
      .eq('bale_id', bale.id);
    
    existingLineQuery = addOrganizationFilter(existingLineQuery, userRole, userOrgId);
    const { data: existingLine } = await existingLineQuery.single();

    if (existingLine) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Bale is already in this order',
        },
      });
    }

    // Determine unit price
    const price = unit_price_amount || bale.purchase_price_amount || 0;
    const currency = (unit_price_currency || bale.purchase_price_currency || order.currency_code || 'KES') as CurrencyCode;
    const reportingCurrency = (req.user?.profile?.preferred_reporting_currency || 'KES') as CurrencyCode;

    // Get FX rate for order date
    const orderDate = new Date(order.order_date).toISOString().split('T')[0];
    const fxRate = await getFXRateForDate(orderDate);
    const fxRateId = await getFXRateIdForDate(orderDate);

    // Calculate reporting currency amount if FX rate is available
    let reportingCurrencyTotal: number | null = null;
    if (fxRate && currency !== reportingCurrency) {
      try {
        reportingCurrencyTotal = roundCurrency(
          convertCurrency(price, currency, reportingCurrency, fxRate)
        );
      } catch (error) {
        console.warn('Failed to convert line item to reporting currency:', error);
      }
    } else if (currency === reportingCurrency) {
      reportingCurrencyTotal = price;
    }

    // Get deal_line_id from bale if it exists and matches the order's deal
    let dealLineId = null;
    if (bale.deal_line_id && order.deal_id) {
      // Verify the deal_line belongs to the order's deal
      const { data: dealLine } = await supabase
        .from('deal_lines')
        .select('id, deal_id')
        .eq('id', bale.deal_line_id)
        .eq('deal_id', order.deal_id)
        .single();
      
      if (dealLine) {
        dealLineId = dealLine.id;
      }
    }

    // Create order line
    const { data: line, error: lineError } = await supabase
      .from('sales_order_lines')
      .insert({
        sales_order_id: sales_order_id,
        bale_id: bale.id,
        sku_id: bale.sku_id,
        grade: bale.grade,
        deal_line_id: dealLineId,
        unit_price_amount: price,
        unit_price_currency: currency,
        line_total_amount: price, // For now, 1 bale per line
        reporting_currency_total: reportingCurrencyTotal,
        fx_rate_id: fxRateId,
        organization_id: organizationId,
        is_test: isTest,
        created_by: userId,
        updated_by: userId,
      })
      .select()
      .single();

    if (lineError) throw lineError;

    // Recalculate order totals
    await recalculateOrderTotals(supabase, sales_order_id, isTest, userId);

    res.status(200).json({
      success: true,
      data: {
        line,
        bale: {
          ...bale,
          sku: bale.skus,
        },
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

// Remove line from order
router.delete('/orders/:id/lines/:lineId', authenticateUser, blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const userId = req.user!.id;
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { id: orderId, lineId } = req.params;

    // Verify order is draft and belongs to user's organization
    let orderQuery = supabase
      .from('sales_orders')
      .select('status')
      .eq('id', orderId)
      .eq('is_test', isTest);
    
    orderQuery = addOrganizationFilter(orderQuery, userRole, userOrgId);
    const { data: order } = await orderQuery.single();

    if (!order || order.status !== 'draft') {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Can only remove lines from draft orders',
        },
      });
    }

    // Check if line exists and belongs to user's organization
    let lineCheckQuery = supabase
      .from('sales_order_lines')
      .select('id')
      .eq('id', lineId)
      .eq('sales_order_id', orderId)
      .eq('is_test', isTest);
    
    lineCheckQuery = addOrganizationFilter(lineCheckQuery, userRole, userOrgId);
    const { data: existingLine, error: fetchError } = await lineCheckQuery.single();

    if (fetchError || !existingLine) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Order line not found',
        },
      });
    }

    let deleteQuery = supabase
      .from('sales_order_lines')
      .delete()
      .eq('id', lineId)
      .eq('sales_order_id', orderId);
    
    deleteQuery = addOrganizationFilter(deleteQuery, userRole, userOrgId);
    const { error } = await deleteQuery;

    if (error) throw error;

    // Recalculate order totals
    await recalculateOrderTotals(supabase, orderId, isTest, userId);

    res.status(200).json({
      success: true,
      message: 'Line removed successfully',
    });
  } catch (error: any) {
    console.error('Error removing line:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to remove line',
      },
    });
  }
});

// Update line price
router.patch('/orders/:id/lines/:lineId', authenticateUser, blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const userId = req.user!.id;
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { id: orderId, lineId } = req.params;
    const { unit_price_amount } = req.body;

    if (!unit_price_amount || unit_price_amount < 0) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Valid unit_price_amount is required',
        },
      });
    }

    // Verify order is draft and belongs to user's organization
    let orderQuery = supabase
      .from('sales_orders')
      .select('status, currency_code')
      .eq('id', orderId)
      .eq('is_test', isTest);
    
    orderQuery = addOrganizationFilter(orderQuery, userRole, userOrgId);
    const { data: order } = await orderQuery.single();

    if (!order || order.status !== 'draft') {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Can only update lines in draft orders',
        },
      });
    }

    // Check if line exists and belongs to user's organization
    let lineCheckQuery = supabase
      .from('sales_order_lines')
      .select('id')
      .eq('id', lineId)
      .eq('sales_order_id', orderId)
      .eq('is_test', isTest);
    
    lineCheckQuery = addOrganizationFilter(lineCheckQuery, userRole, userOrgId);
    const { data: existingLine, error: fetchError } = await lineCheckQuery.single();

    if (fetchError || !existingLine) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Order line not found',
        },
      });
    }

    let updateQuery = supabase
      .from('sales_order_lines')
      .update({
        unit_price_amount: unit_price_amount,
        line_total_amount: unit_price_amount, // 1 bale per line
        updated_by: userId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', lineId)
      .eq('sales_order_id', orderId);
    
    updateQuery = addOrganizationFilter(updateQuery, userRole, userOrgId);
    const { data, error } = await updateQuery.select().single();

    if (error) throw error;

    // Recalculate order totals
    await recalculateOrderTotals(supabase, orderId, isTest, userId);

    res.status(200).json({
      success: true,
      data,
    });
  } catch (error: any) {
    console.error('Error updating line:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to update line',
      },
    });
  }
});

// Finalize order
router.post('/orders/:id/finalize', authenticateUser, blockInactiveOrganizationCRUD, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const userId = req.user!.id;
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;
    const { id } = req.params;
    const finalizeData: FinalizeOrderRequest = req.body;

    // Get order - verify it belongs to user's organization
    let orderQuery = supabase
      .from('sales_orders')
      .select('*')
      .eq('id', id)
      .eq('is_test', isTest);
    
    orderQuery = addOrganizationFilter(orderQuery, userRole, userOrgId);
    const { data: order, error: orderError } = await orderQuery.single();

    if (orderError || !order) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Sales order not found',
        },
      });
    }

    if (order.status !== 'draft') {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Order is not in draft status',
        },
      });
    }

    // Get order lines - verify they belong to user's organization
    let linesQuery = supabase
      .from('sales_order_lines')
      .select('*')
      .eq('sales_order_id', id)
      .eq('is_test', isTest);
    
    linesQuery = addOrganizationFilter(linesQuery, userRole, userOrgId);
    const { data: lines, error: linesError } = await linesQuery;

    if (linesError) throw linesError;

    if (!lines || lines.length === 0) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Cannot finalize order with no lines',
        },
      });
    }

    // Get FX rate for order date (or today if order_date is today)
    const orderDate = new Date(order.order_date).toISOString().split('T')[0];
    const fxRate = await getFXRateForDate(orderDate);
    const fxRateId = await getFXRateIdForDate(orderDate);
    const reportingCurrency = (req.user?.profile?.preferred_reporting_currency || 'KES') as CurrencyCode;
    const orderCurrency = (order.currency_code || 'KES') as CurrencyCode;

    // Update order with finalize data and recalculate totals
    const serviceFee = finalizeData.service_fee_amount || order.service_fee_amount || 0;
    const vatPercent = finalizeData.vat_percent || 0;
    
    const subtotal = lines.reduce((sum: number, line: any) => sum + (line.line_total_amount || 0), 0);
    const vatAmount = (subtotal * vatPercent) / 100;
    const total = subtotal + serviceFee + vatAmount;

    // Calculate reporting currency amounts if FX rate is available
    let totalReportingCurrency: number | null = null;
    if (fxRate && orderCurrency !== reportingCurrency) {
      try {
        totalReportingCurrency = roundCurrency(
          convertCurrency(total, orderCurrency, reportingCurrency, fxRate)
        );
      } catch (error) {
        console.warn('Failed to convert to reporting currency:', error);
        // Continue without reporting currency amount
      }
    } else if (orderCurrency === reportingCurrency) {
      totalReportingCurrency = total;
    }

    let updateOrderQuery = supabase
      .from('sales_orders')
      .update({
        status: 'finalized',
        payment_method: finalizeData.payment_method,
        payment_details: finalizeData.payment_details || null,
        subtotal_amount: subtotal,
        service_fee_amount: serviceFee,
        vat_amount: vatAmount,
        total_amount: total,
        fx_rate_id: fxRateId,
        total_reporting_currency: totalReportingCurrency,
        updated_by: userId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);
    
    updateOrderQuery = addOrganizationFilter(updateOrderQuery, userRole, userOrgId);
    const { data: updatedOrder, error: updateError } = await updateOrderQuery.select().single();

    if (updateError) throw updateError;

    // Update bale statuses to 'sold' - filter by organization
    const baleIds = lines.map(line => line.bale_id).filter(Boolean);
    if (baleIds.length > 0) {
      let baleUpdateQuery = supabase
        .from('bales')
        .update({
          status: 'sold',
          updated_by: userId,
          updated_at: new Date().toISOString(),
        })
        .in('id', baleIds)
        .eq('is_test', isTest);
      
      baleUpdateQuery = addOrganizationFilter(baleUpdateQuery, userRole, userOrgId);
      const { error: baleUpdateError } = await baleUpdateQuery;

      if (baleUpdateError) {
        console.error('Error updating bale statuses:', baleUpdateError);
        // Don't fail the whole operation
      }
    }

    // Create inventory movements
    const organizationId = getUserOrganizationId(userRole, userOrgId);
    if (organizationId && baleIds.length > 0) {
      const movements = baleIds.map(baleId => ({
        bale_id: baleId,
        warehouse_id: order.warehouse_id,
        movement_type: 'out',
        related_deal_id: null,
        movement_reason: 'sale',
        quantity: 1,
        movement_date: new Date().toISOString(),
        organization_id: organizationId,
        is_test: isTest,
        created_by: userId,
        updated_by: userId,
      }));

      const { error: movementError } = await supabase
        .from('inventory_movements')
        .insert(movements);

      if (movementError) {
        console.error('Error creating inventory movements:', movementError);
        // Don't fail the whole operation
      }
    }

    if (movementError) {
      console.error('Error creating inventory movements:', movementError);
      // Don't fail the whole operation
    }

    res.status(200).json({
      success: true,
      data: updatedOrder,
    });
  } catch (error: any) {
    console.error('Error finalizing order:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to finalize order',
      },
    });
  }
});

// Helper function to recalculate order totals
async function recalculateOrderTotals(
  supabase: any,
  orderId: string,
  isTest: boolean,
  userId: string
) {
  const { data: lines } = await supabase
    .from('sales_order_lines')
    .select('line_total_amount')
    .eq('sales_order_id', orderId)
    .eq('is_test', isTest);

  const subtotal = (lines || []).reduce((sum: number, line: any) => sum + (line.line_total_amount || 0), 0);

  // Get current order to preserve service fee and VAT
  const { data: order } = await supabase
    .from('sales_orders')
    .select('service_fee_amount, vat_amount')
    .eq('id', orderId)
    .single();

  const serviceFee = order?.service_fee_amount || 0;
  const vatAmount = order?.vat_amount || 0;
  const total = subtotal + serviceFee + vatAmount;

  await supabase
    .from('sales_orders')
    .update({
      subtotal_amount: subtotal,
      total_amount: total,
      updated_by: userId,
      updated_at: new Date().toISOString(),
    })
    .eq('id', orderId);
}

export default router;

