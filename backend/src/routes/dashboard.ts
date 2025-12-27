import { Router, Request, Response } from 'express';
import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import path from 'path';
import { authenticateUser } from '../middleware/auth';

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

//Get dashboard stats
router.get('/stats', authenticateUser, async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseClient();
    const isTest = req.user?.profile?.test_mode_enabled || false;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: 'User not authenticated',
      });
    }

    //Get containers count by status
    const { data: containers, error: containersError } = await supabase
      .from('containers')
      .select('status')
      .eq('is_test', isTest);

    if (containersError) throw containersError;

    const containersByStatus = containers?.reduce((acc: any, container: any) => {
      acc[container.status] = (acc[container.status] || 0) + 1;
      return acc;
    }, {}) || {};

    const totalContainers = containers?.length || 0;

    //Get bales in stock count
    const { count: balesInStock, error: balesError } = await supabase
      .from('bales')
      .select('*', { count: 'exact', head: true })
      .eq('is_test', isTest)
      .eq('status', 'in_stock');

    if (balesError) throw balesError;

    //Get recent sales (last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const { data: recentSales, error: salesError } = await supabase
      .from('sales_orders')
      .select('id, total_amount, currency_code, order_date')
      .eq('is_test', isTest)
      .gte('order_date', sevenDaysAgo.toISOString())
      .eq('status', 'finalized')
      .order('order_date', { ascending: false })
      .limit(10);

    if (salesError) throw salesError;

    const recentSalesTotal = recentSales?.reduce((sum, sale) => sum + (Number(sale.total_amount) || 0), 0) || 0;
    const recentSalesCount = recentSales?.length || 0;

    //Get recent activity (inventory movements from last 7 days)
    const { data: recentActivity, error: activityError } = await supabase
      .from('inventory_movements')
      .select(`
        id,
        movement_type,
        movement_date,
        movement_reason,
        bales(bale_code, skus(sku_code, name))
      `)
      .eq('is_test', isTest)
      .gte('movement_date', sevenDaysAgo.toISOString())
      .order('movement_date', { ascending: false })
      .limit(20);

    if (activityError) throw activityError;

    //Get total sales amount (all time, for current test mode)
    const { data: allSales, error: allSalesError } = await supabase
      .from('sales_orders')
      .select('total_amount')
      .eq('is_test', isTest)
      .eq('status', 'finalized');

    if (allSalesError) throw allSalesError;

    const totalSalesAmount = allSales?.reduce((sum, sale) => sum + (Number(sale.total_amount) || 0), 0) || 0;

    //Get containers by status breakdown
    const containersPlanned = containersByStatus.planned || 0;
    const containersInTransit = containersByStatus.in_transit || 0;
    const containersReceiving = containersByStatus.receiving || 0;
    const containersReceived = containersByStatus.received || 0;
    const containersClosed = containersByStatus.closed || 0;

    const stats = {
      containers: {
        total: totalContainers,
        byStatus: {
          planned: containersPlanned,
          in_transit: containersInTransit,
          receiving: containersReceiving,
          received: containersReceived,
          closed: containersClosed,
        },
      },
      bales: {
        inStock: balesInStock || 0,
      },
      sales: {
        recentCount: recentSalesCount,
        recentTotal: recentSalesTotal,
        allTimeTotal: totalSalesAmount,
        recentOrders: recentSales || [],
      },
      activity: {
        recent: recentActivity || [],
      },
    };

    res.status(200).json({
      success: true,
      data: stats,
    });
  } catch (error: any) {
    console.error('Error fetching dashboard stats:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to fetch dashboard stats',
    });
  }
});

export default router;

