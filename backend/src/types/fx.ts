export type CurrencyCode = 'USD' | 'KES' | 'CNY';

export interface DailyFXRate {
  id: string;
  rate_date: string; // ISO date string (YYYY-MM-DD)
  usd_to_kes: number | null;
  usd_to_cny: number | null;
  kes_to_cny: number | null;
  created_by?: string | null;
  created_at: string;
  updated_by?: string | null;
  updated_at: string;
}

export interface CreateFXRateRequest {
  rate_date: string; // ISO date string (YYYY-MM-DD)
  usd_to_kes?: number | null;
  usd_to_cny?: number | null;
  kes_to_cny?: number | null;
}

export interface FXConversionResult {
  amount: number;
  from_currency: CurrencyCode;
  to_currency: CurrencyCode;
  rate: number;
  converted_amount: number;
  fx_rate_id: string;
}

