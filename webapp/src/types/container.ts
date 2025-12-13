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
  eta?: string | null;
  arrival_date?: string | null;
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

export interface ContainerWithLots extends Container {
  lots: ContainerSKULot[];
}

export const CONTAINER_STATUSES: { value: ContainerStatus; label: string }[] = [
  { value: 'planned', label: 'Planned' },
  { value: 'in_transit', label: 'In Transit' },
  { value: 'receiving', label: 'Receiving' },
  { value: 'received', label: 'Received' },
  { value: 'closed', label: 'Closed' },
];

export const CURRENCIES: { value: CurrencyCode; label: string }[] = [
  { value: 'USD', label: 'USD' },
  { value: 'KES', label: 'KES' },
  { value: 'CNY', label: 'CNY' },
];

