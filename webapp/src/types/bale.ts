export type BaleStatus = 'in_transit' | 'in_stock' | 'reserved' | 'sold' | 'damaged' | 'lost';
export type BaleGrade = 'standard' | 'premium' | 'extra_premium' | 'super_premium' | 'grade_one' | 'grade_b' | 'creme' | 'mixed' | 'new';
export type CurrencyCode = 'USD' | 'KES' | 'CNY';

export interface Bale {
  id: string;
  bale_code: string;
  sku_id: string;
  grade?: BaleGrade | null;
  warehouse_id?: string | null;
  status: BaleStatus;
  bale_weight_kg?: number | null;
  purchase_price_amount?: number | null;
  purchase_price_currency?: CurrencyCode | null;
  landed_cost_reporting_currency?: number | null;
  fx_rate_id?: string | null;
  container_id?: string | null;
  lot_id?: string | null;
  is_test: boolean;
  created_by?: string | null;
  created_at: string;
  updated_by?: string | null;
  updated_at: string;
  // Joined data
  skus?: {
    sku_code: string;
    name: string;
    category: string;
  } | null;
  warehouses?: {
    name: string;
  } | null;
  containers?: {
    container_code: string;
  } | null;
}

