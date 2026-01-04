import { CurrencyCode } from './fx';
import { SKU } from './sku';

export type DealType = 'purchase' | 'sale';
export type DealStage = 'planned' | 'proposal' | 'negotiation' | 'won' | 'lost';
export type DealLineStatus = 'open' | 'partial' | 'fulfilled' | 'cancelled';

export interface Deal {
  id: string;
  deal_number: string;
  title: string;
  company_id: string;
  deal_type: DealType;
  stage: DealStage;
  owner_user_id?: string | null;
  expected_close_date?: string | null;
  close_date?: string | null;
  currency_code?: CurrencyCode | null;
  amount?: number | null;
  fx_rate_id?: string | null;
  amount_reporting_currency?: number | null;
  source?: string | null;
  notes?: string | null;
  is_test: boolean;
  created_by?: string | null;
  created_at: string;
  updated_by?: string | null;
  updated_at: string;
  //Joined data
  companies?: {
    name: string;
  } | null;
  profiles?: {
    full_name: string;
    email: string;
  } | null;
  deal_lines?: DealLine[];
}

export interface DealLine {
  id: string;
  deal_id: string;
  sku_id: string;
  warehouse_id?: string | null;
  quantity: number;
  unit_price_amount?: number | null;
  unit_price_currency?: CurrencyCode | null;
  line_total_amount?: number | null;
  fx_rate_id?: string | null;
  line_total_reporting_currency?: number | null;
  status: DealLineStatus;
  planned_bale_weight_kg?: number | null;
  is_test: boolean;
  created_by?: string | null;
  created_at: string;
  updated_by?: string | null;
  updated_at: string;
  //Joined data
  skus?: SKU | null;
  warehouses?: {
    code: string;
    name: string;
  } | null;
}

export interface CreateDealRequest {
  title: string;
  company_id: string;
  deal_type: DealType;
  stage?: DealStage;
  owner_user_id?: string;
  expected_close_date?: string;
  close_date?: string;
  currency_code?: CurrencyCode;
  amount?: number;
  source?: string;
  notes?: string;
}

export interface UpdateDealRequest extends Partial<CreateDealRequest> {}

export interface CreateDealLineRequest {
  sku_id: string;
  warehouse_id?: string;
  quantity: number;
  unit_price_amount?: number;
  unit_price_currency?: CurrencyCode;
  status?: DealLineStatus;
  planned_bale_weight_kg?: number;
}

export interface UpdateDealLineRequest extends Partial<CreateDealLineRequest> {}

export const DEAL_TYPES: { value: DealType; label: string }[] = [
  { value: 'purchase', label: 'Purchase' },
  { value: 'sale', label: 'Sale' },
];

export const DEAL_STAGES: { value: DealStage; label: string }[] = [
  { value: 'planned', label: 'Planned' },
  { value: 'proposal', label: 'Proposal' },
  { value: 'negotiation', label: 'Negotiation' },
  { value: 'won', label: 'Won' },
  { value: 'lost', label: 'Lost' },
];

export const DEAL_LINE_STATUSES: { value: DealLineStatus; label: string }[] = [
  { value: 'open', label: 'Open' },
  { value: 'partial', label: 'Partial' },
  { value: 'fulfilled', label: 'Fulfilled' },
  { value: 'cancelled', label: 'Cancelled' },
];

