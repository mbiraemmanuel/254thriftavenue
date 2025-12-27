export interface DashboardStats {
  containers: {
    total: number;
    byStatus: {
      planned: number;
      in_transit: number;
      receiving: number;
      received: number;
      closed: number;
    };
  };
  bales: {
    inStock: number;
  };
  sales: {
    recentCount: number;
    recentTotal: number;
    allTimeTotal: number;
    recentOrders: Array<{
      id: string;
      total_amount: number;
      currency_code: string;
      order_date: string;
    }>;
  };
  activity: {
    recent: Array<{
      id: string;
      movement_type: string;
      movement_date: string;
      movement_reason: string;
      bales: {
        bale_code: string;
        skus: {
          sku_code: string;
          name: string;
        };
      };
    }>;
  };
}

