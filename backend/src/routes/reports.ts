import { Router, Request, Response } from 'express';
import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import path from 'path';
import { authenticateUser } from '../middleware/auth';
import { addOrganizationFilter } from '../utils/organizationFilter';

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

// Helper function to check report access
const checkReportAccess = async (req: Request, reportCode: string): Promise<boolean> => {
  const userRole = req.user?.profile?.role;
  
  // Super Administrators and Administrators always have access
  if (userRole === 'Super Administrator' || userRole === 'Administrator') {
    return true;
  }

  const supabase = getSupabaseClient();
  const userOrgId = req.user?.profile?.organization_id;

  if (!userOrgId) {
    return false;
  }

  const { data: permission } = await supabase
    .from('report_permissions')
    .select('can_access')
    .eq('organization_id', userOrgId)
    .eq('report_code', reportCode)
    .eq('role', userRole)
    .single();

  return permission?.can_access || false;
};

// Stock Report - by warehouse, category, SKU, grade
router.get('/stock', authenticateUser, async (req: Request, res: Response) => {
  try {
    // Check if user has access to stock report
    const hasAccess = await checkReportAccess(req, 'stock');
    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        error: { message: 'You do not have permission to access the Stock Report' },
      });
    }

    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userRole = req.user?.profile?.role;
    const userOrgId = req.user?.profile?.organization_id;

    // Get all bales that are in_stock, grouped by warehouse, SKU category, SKU, and grade
    let balesQuery = supabase
      .from('bales')
      .select(`
        id,
        warehouse_id,
        sku_id,
        grade,
        status,
        warehouses (
          id,
          code,
          name
        ),
        skus (
          id,
          sku_code,
          name,
          category
        )
      `)
      .eq('status', 'in_stock')
      .eq('is_test', isTest);
    
    // Add organization filter
    balesQuery = addOrganizationFilter(balesQuery, userRole, userOrgId);
    
    const { data: bales, error: balesError } = await balesQuery;

    if (balesError) throw balesError;

    // Group and aggregate
    const stockMap = new Map<string, {
      warehouse_id: string;
      warehouse_code: string;
      warehouse_name: string;
      category: string;
      sku_id: string;
      sku_code: string;
      sku_name: string;
      grade: string | null;
      count: number;
    }>();

    (bales || []).forEach((bale: any) => {
      const warehouse = bale.warehouses;
      const sku = bale.skus;
      
      if (!warehouse || !sku) return;

      const key = `${warehouse.id}-${sku.category}-${sku.id}-${bale.grade || 'null'}`;
      
      if (!stockMap.has(key)) {
        stockMap.set(key, {
          warehouse_id: warehouse.id,
          warehouse_code: warehouse.code,
          warehouse_name: warehouse.name,
          category: sku.category,
          sku_id: sku.id,
          sku_code: sku.sku_code,
          sku_name: sku.name,
          grade: bale.grade,
          count: 0,
        });
      }

      const entry = stockMap.get(key)!;
      entry.count += 1;
    });

    const stockData = Array.from(stockMap.values()).sort((a, b) => {
      if (a.warehouse_name !== b.warehouse_name) {
        return a.warehouse_name.localeCompare(b.warehouse_name);
      }
      if (a.category !== b.category) {
        return a.category.localeCompare(b.category);
      }
      if (a.sku_code !== b.sku_code) {
        return a.sku_code.localeCompare(b.sku_code);
      }
      return (a.grade || '').localeCompare(b.grade || '');
    });

    res.status(200).json({
      success: true,
      data: stockData,
    });
  } catch (error: any) {
    console.error('Error generating stock report:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to generate stock report',
      },
    });
  }
});

// Container Profit Report
router.get('/container-profit/:containerId', authenticateUser, async (req: Request, res: Response) => {
  try {
    // Check if user has access to container profit report
    const hasAccess = await checkReportAccess(req, 'container_profit');
    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        error: { message: 'You do not have permission to access the Container Profit Report' },
      });
    }

    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const { containerId } = req.params;

    // Get container
    const { data: container, error: containerError } = await supabase
      .from('containers')
      .select('*')
      .eq('id', containerId)
      .eq('is_test', isTest)
      .single();

    if (containerError) throw containerError;

    // Get all bales from this container
    const { data: bales, error: balesError } = await supabase
      .from('bales')
      .select('id, landed_cost_reporting_currency')
      .eq('container_id', containerId)
      .eq('is_test', isTest);

    if (balesError) throw balesError;

    // Calculate total landed cost
    const totalLandedCost = (bales || []).reduce(
      (sum, bale) => sum + (bale.landed_cost_reporting_currency || 0),
      0
    );

    // Get sales for bales from this container
    const baleIds = (bales || []).map(b => b.id);
    let totalSales = 0;

    if (baleIds.length > 0) {
      const { data: salesLines, error: salesError } = await supabase
        .from('sales_order_lines')
        .select('line_total_amount, sales_orders!inner(status, currency_code)')
        .in('bale_id', baleIds)
        .eq('is_test', isTest)
        .eq('sales_orders.status', 'finalized');

      if (salesError) throw salesError;

      // Sum up sales (assuming all in same currency for simplicity)
      // In production, you'd want to convert to reporting currency
      totalSales = (salesLines || []).reduce(
        (sum, line) => sum + (line.line_total_amount || 0),
        0
      );
    }

    const profit = totalSales - totalLandedCost;
    const profitMargin = totalSales > 0 ? (profit / totalSales) * 100 : 0;

    res.status(200).json({
      success: true,
      data: {
        container_id: containerId,
        container_code: container.container_code,
        total_bales: bales?.length || 0,
        total_landed_cost: totalLandedCost,
        total_sales: totalSales,
        profit: profit,
        profit_margin_percent: profitMargin,
      },
    });
  } catch (error: any) {
    console.error('Error generating container profit report:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to generate container profit report',
      },
    });
  }
});

// Sales Report by Customer / Period
router.get('/sales', authenticateUser, async (req: Request, res: Response) => {
  try {
    // Check if user has access to sales report
    const hasAccess = await checkReportAccess(req, 'sales');
    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        error: { message: 'You do not have permission to access the Sales Report' },
      });
    }

    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const { startDate, endDate, customerId } = req.query;

    let query = supabase
      .from('sales_orders')
      .select(`
        *,
        companies (
          id,
          name
        )
      `)
      .eq('is_test', isTest)
      .eq('status', 'finalized');

    // Apply date filter
    if (startDate) {
      query = query.gte('order_date', startDate as string);
    }
    if (endDate) {
      query = query.lte('order_date', endDate as string);
    }

    // Apply company filter (for buyers)
    if (customerId) {
      query = query.eq('company_id', customerId as string);
    }

    const { data: orders, error: ordersError } = await query.order('order_date', { ascending: false });

    if (ordersError) throw ordersError;

    // Get line items for each order
    const orderIds = (orders || []).map(o => o.id);
    let lines: any[] = [];

    if (orderIds.length > 0) {
      const { data: orderLines, error: linesError } = await supabase
        .from('sales_order_lines')
        .select('*')
        .in('sales_order_id', orderIds)
        .eq('is_test', isTest);

      if (linesError) throw linesError;
      lines = orderLines || [];
    }

    // Group by company (buyers)
    const companyMap = new Map<string, {
      customer_id: string;
      customer_name: string;
      company_name: string | null;
      order_count: number;
      total_sales: number;
      orders: any[];
    }>();

    (orders || []).forEach((order: any) => {
      const company = order.companies;
      if (!company) return;

      const companyId = company.id;
      if (!companyMap.has(companyId)) {
        companyMap.set(companyId, {
          customer_id: companyId,
          customer_name: company.name,
          company_name: null, // Companies don't have company_name anymore
          order_count: 0,
          total_sales: 0,
          orders: [],
        });
      }

      const entry = companyMap.get(companyId)!;
      entry.order_count += 1;
      entry.total_sales += order.total_amount || 0;
      entry.orders.push(order);
    });

    const customerData = Array.from(companyMap.values()).sort((a, b) => 
      b.total_sales - a.total_sales
    );

    // Calculate totals
    const totalOrders = orders?.length || 0;
    const totalSales = customerData.reduce((sum, c) => sum + c.total_sales, 0);

    res.status(200).json({
      success: true,
      data: {
        summary: {
          total_orders: totalOrders,
          total_sales: totalSales,
          period: {
            start_date: startDate || null,
            end_date: endDate || null,
          },
        },
        by_customer: customerData,
        orders: orders || [],
        lines: lines,
      },
    });
  } catch (error: any) {
    console.error('Error generating sales report:', error);
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to generate sales report',
      },
    });
  }
});

export default router;

