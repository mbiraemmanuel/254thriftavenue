import { CurrencyCode } from './fx';

export type InvoiceStatus = 'draft' | 'sent' | 'partial' | 'paid' | 'cancelled';
export type InvoicePaymentStatus = 'unpaid' | 'partial' | 'paid';

export interface Invoice {
  id: string;
  display_number: string;
  sales_order_id: string;
  deal_id?: string | null;
  issue_date: string;
  due_date?: string | null;
  subtotal_amount: number;
  service_fee_amount?: number | null;
  vat_amount?: number | null;
  total_amount: number;
  currency_code: CurrencyCode;
  fx_rate_id?: string | null;
  total_reporting_currency?: number | null;
  status: InvoiceStatus;
  payment_status: InvoicePaymentStatus;
  payment_method?: string | null;
  notes?: string | null;
  invoice_footer_text?: string | null;
  is_test: boolean;
  created_by?: string | null;
  created_at: string;
  updated_by?: string | null;
  updated_at: string;
  // Joined data
  sales_orders?: {
    display_number: string;
    company_id?: string | null;
    companies?: {
      name: string;
    } | null;
    warehouse_id?: string | null;
    warehouses?: {
      name: string;
    } | null;
  } | null;
  deals?: {
    id: string;
    display_number: string;
    title: string;
  } | null;
  invoice_shipments?: Array<{
    shipment_id: string;
    shipments?: {
      display_number: string;
      direction: string;
      status: string;
    } | null;
  }>;
  invoice_payments?: Array<{
    id: string;
    payment_amount: number;
    payment_date: string;
    payment_method: string;
    payment_reference?: string | null;
    notes?: string | null;
    created_at: string;
  }>;
}

export interface CreateInvoiceRequest {
  sales_order_id: string;
  deal_id?: string;
  issue_date?: string;
  due_date?: string;
  subtotal_amount?: number;
  service_fee_amount?: number;
  vat_amount?: number;
  total_amount?: number;
  currency_code?: CurrencyCode;
  notes?: string;
  invoice_footer_text?: string;
  shipment_ids?: string[]; // Array of shipment IDs to link
}

export interface UpdateInvoiceRequest extends Partial<CreateInvoiceRequest> {
  status?: InvoiceStatus;
  payment_status?: InvoicePaymentStatus;
  payment_method?: string;
}

export const INVOICE_STATUSES: { value: InvoiceStatus; label: string }[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'sent', label: 'Sent' },
  { value: 'partial', label: 'Partial' },
  { value: 'paid', label: 'Paid' },
  { value: 'cancelled', label: 'Cancelled' },
];

export const INVOICE_PAYMENT_STATUSES: { value: InvoicePaymentStatus; label: string }[] = [
  { value: 'unpaid', label: 'Unpaid' },
  { value: 'partial', label: 'Partial' },
  { value: 'paid', label: 'Paid' },
];

