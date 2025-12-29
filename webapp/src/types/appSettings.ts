import { CurrencyCode } from './currency';

// Re-export CurrencyCode for backward compatibility
export type { CurrencyCode };

export interface AppSettings {
  id: string | null;
  brand_name: string;
  primary_color: string;
  secondary_color: string;
  logo_url?: string | null;
  default_reporting_currency: CurrencyCode;
  default_supply_currency: CurrencyCode;
  default_sales_currency: CurrencyCode;
  invoice_footer_text?: string | null;
  organization_name?: string | null;
  created_by?: string | null;
  created_at?: string;
  updated_by?: string | null;
  updated_at?: string;
}

export interface UpdateAppSettingsRequest {
  brand_name?: string;
  primary_color?: string;
  secondary_color?: string;
  logo_url?: string | null;
  default_reporting_currency?: CurrencyCode;
  default_supply_currency?: CurrencyCode;
  default_sales_currency?: CurrencyCode;
  invoice_footer_text?: string | null;
}

export const CURRENCIES: { value: CurrencyCode; label: string }[] = [
  { value: 'USD', label: 'USD - US Dollar' },
  { value: 'KES', label: 'KES - Kenyan Shilling' },
  { value: 'CNY', label: 'CNY - Chinese Yuan' },
];

