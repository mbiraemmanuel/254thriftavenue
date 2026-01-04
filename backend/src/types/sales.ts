export type SalesOrderStatus = 'draft' | 'finalized' | 'cancelled';
export type PaymentMethod = 'cash' | 'mpesa' | 'bank_transfer' | 'credit';
export type PaymentStatus = 'unpaid' | 'partial' | 'paid';
export type CurrencyCode = 'USD' | 'KES' | 'CNY';

export interface SalesOrder {
  id: string;
  order_number: string;
  display_number?: string;
  deal_id?: string | null;
  company_id: string;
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
  shipping_address?: string | null;
  shipping_city?: string | null;
  shipping_country?: string | null;
  shipping_postal_code?: string | null;
  is_test: boolean;
  created_by?: string | null;
  created_at: string;
  updated_by?: string | null;
  updated_at: string;
}

export interface SalesOrderLine {
  id: string;
  sales_order_id: string;
  deal_line_id?: string | null;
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
  company?: any; // Company type from company.ts
}

export interface CreateSalesOrderRequest {
  deal_id?: string;
  company_id: string;
  warehouse_id: string;
  currency_code?: CurrencyCode;
  payment_method?: PaymentMethod;
  service_fee_amount?: number;
  vat_percent?: number;
  shipping_address?: string;
  shipping_city?: string;
  shipping_country?: string;
  shipping_postal_code?: string;
}

export interface AddBaleToOrderRequest {
  bale_code: string;
  unit_price_amount?: number;
  unit_price_currency?: CurrencyCode;
}

export interface FinalizeOrderRequest {
  payment_method: PaymentMethod;
  payment_details?: any;
  service_fee_amount?: number;
  vat_percent?: number;
}

