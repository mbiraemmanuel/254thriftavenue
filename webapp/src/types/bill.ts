import { CurrencyCode } from './fx';

export type BillStatus = 'draft' | 'open' | 'partial' | 'paid' | 'cancelled';

export interface Bill {
  id: string;
  bill_number: string;
  company_id?: string | null;
  shipment_id?: string | null;
  issue_date: string;
  due_date?: string | null;
  amount: number;
  currency_code?: CurrencyCode | null;
  fx_rate_id?: string | null;
  amount_reporting_currency?: number | null;
  status: BillStatus;
  notes?: string | null;
  is_test: boolean;
  created_by?: string | null;
  created_at: string;
  updated_by?: string | null;
  updated_at: string;
  //Joined data
  companies?: {
    name: string;
    address?: string | null;
    city?: string | null;
    country?: string | null;
    phone?: string | null;
    email?: string | null;
  } | null;
  shipments?: {
    shipment_number: string;
    direction: string;
    status: string;
  } | null;
}

export interface CreateBillRequest {
  company_id: string;
  shipment_id?: string;
  issue_date: string;
  due_date?: string;
  amount: number;
  currency_code?: CurrencyCode;
  status?: BillStatus;
  notes?: string;
}

export interface UpdateBillRequest extends Partial<CreateBillRequest> {}

export interface BillLine {
  id: string;
  bill_id: string;
  line_number: number;
  description: string;
  amount: number;
  currency_code?: CurrencyCode | null;
  organization_id: string;
  is_test: boolean;
  created_by?: string | null;
  created_at: string;
  updated_by?: string | null;
  updated_at: string;
}

export interface CreateBillLineRequest {
  line_number: number;
  description: string;
  amount: number;
  currency_code: CurrencyCode;
}

export interface UpdateBillLineRequest extends Partial<CreateBillLineRequest> {}

export const BILL_STATUSES: { value: BillStatus; label: string }[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'open', label: 'Open' },
  { value: 'partial', label: 'Partial' },
  { value: 'paid', label: 'Paid' },
  { value: 'cancelled', label: 'Cancelled' },
];

