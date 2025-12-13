import { SKUGrade } from './sku';

export type ContainerStatus = 
  | 'planned' 
  | 'in_transit' 
  | 'receiving' 
  | 'received' 
  | 'closed';

export type CurrencyCode = 'USD' | 'KES' | 'CNY';

export interface Container {
  id: string;
  container_code: string;
  supplier_id?: string | null;
  warehouse_id?: string | null;
  eta?: string | null; // date
  arrival_date?: string | null; // date
  status: ContainerStatus;
  freight_cost_amount?: number | null;
  freight_cost_currency?: CurrencyCode | null;
  duty_cost_amount?: number | null;
  duty_cost_currency?: CurrencyCode | null;
  clearing_cost_amount?: number | null;
  clearing_cost_currency?: CurrencyCode | null;
  local_transport_cost_amount?: number | null;
  local_transport_cost_currency?: CurrencyCode | null;
  fx_rate_id?: string | null;
  total_landed_cost_reporting?: number | null;
  is_test: boolean;
  created_by?: string | null;
  created_at: string;
  updated_by?: string | null;
  updated_at: string;
}

export interface ContainerSKULot {
  id: string;
  container_id: string;
  sku_id: string;
  grade?: SKUGrade | null;
  planned_bale_count: number;
  planned_unit_price_amount?: number | null;
  planned_unit_price_currency?: CurrencyCode | null;
  actual_bale_count?: number | null;
  notes?: string | null;
  is_test: boolean;
  created_by?: string | null;
  created_at: string;
  updated_by?: string | null;
  updated_at: string;
}

export interface CreateContainerRequest {
  container_code: string;
  supplier_id?: string;
  warehouse_id?: string;
  eta?: string; // date
  arrival_date?: string; // date
  status?: ContainerStatus;
  freight_cost_amount?: number;
  freight_cost_currency?: CurrencyCode;
  duty_cost_amount?: number;
  duty_cost_currency?: CurrencyCode;
  clearing_cost_amount?: number;
  clearing_cost_currency?: CurrencyCode;
  local_transport_cost_amount?: number;
  local_transport_cost_currency?: CurrencyCode;
  fx_rate_id?: string;
  total_landed_cost_reporting?: number;
  lots?: CreateContainerSKULotRequest[];
}

export interface CreateContainerSKULotRequest {
  sku_id: string;
  grade?: SKUGrade;
  planned_bale_count: number;
  planned_unit_price_amount?: number;
  planned_unit_price_currency?: CurrencyCode;
  notes?: string;
}

export interface UpdateContainerRequest {
  container_code?: string;
  supplier_id?: string;
  warehouse_id?: string;
  eta?: string;
  arrival_date?: string;
  status?: ContainerStatus;
  freight_cost_amount?: number;
  freight_cost_currency?: CurrencyCode;
  duty_cost_amount?: number;
  duty_cost_currency?: CurrencyCode;
  clearing_cost_amount?: number;
  clearing_cost_currency?: CurrencyCode;
  local_transport_cost_amount?: number;
  local_transport_cost_currency?: CurrencyCode;
  fx_rate_id?: string;
  total_landed_cost_reporting?: number;
}

export interface ContainerWithLots extends Container {
  lots: ContainerSKULot[];
}

