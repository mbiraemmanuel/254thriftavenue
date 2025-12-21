export type SalesOrderStatus = 'draft' | 'finalized' | 'cancelled';
export type PaymentMethod = 'cash' | 'mpesa' | 'bank_transfer' | 'credit';
export type PaymentStatus = 'unpaid' | 'partial' | 'paid';
export type CurrencyCode = 'USD' | 'KES' | 'CNY';

export interface Customer {
  id: string;
  name: string;
  company_name?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  is_active: boolean;
  is_test: boolean;
  created_by?: string | null;
  created_at: string;
  updated_by?: string | null;
  updated_at: string;
}

export interface SalesOrder {
  id: string;
  order_number: string;
  customer_id: string;
  warehouse_id: string;
  order_date: string;
  status: SalesOrderStatus;
  subtotal_amount: number;
  service_fee_amount: number;
  vat_amount: number;
  total_amount: number;
  currency_code: CurrencyCode;
  fx_rate_id?: string | null;
  total_reporting_currency?: number | null;
  payment_method?: PaymentMethod | null;
  payment_status: PaymentStatus;
  payment_details?: any | null;
  is_test: boolean;
  created_by?: string | null;
  created_at: string;
  updated_by?: string | null;
  updated_at: string;
}

export interface SalesOrderLine {
  id: string;
  sales_order_id: string;
  bale_id: string;
  sku_id: string;
  grade?: string | null;
  unit_price_amount: number;
  unit_price_currency: CurrencyCode;
  line_total_amount: number;
  reporting_currency_total?: number | null;
  fx_rate_id?: string | null;
  is_test: boolean;
  created_by?: string | null;
  created_at: string;
  updated_by?: string | null;
  updated_at: string;
}

export interface SalesOrderWithLines extends SalesOrder {
  lines?: SalesOrderLine[];
  customer?: Customer;
}

export const PAYMENT_METHODS = [
  { value: 'cash', label: 'Cash' },
  { value: 'mpesa', label: 'M-Pesa' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'credit', label: 'Credit' },
] as const;

export const SALES_ORDER_STATUSES = [
  { value: 'draft', label: 'Draft' },
  { value: 'finalized', label: 'Finalized' },
  { value: 'cancelled', label: 'Cancelled' },
] as const;

