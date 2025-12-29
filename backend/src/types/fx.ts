export type CurrencyCode = string; // Dynamic, not hardcoded

// Individual rate entry (one row in normalized table)
export interface FXRateEntry {
  id: string;
  rate_date: string; // ISO date string (YYYY-MM-DD)
  currency_code: string;
  value: number; // 1 USD = value of currency_code
  created_by?: string | null;
  created_at: string;
  updated_by?: string | null;
  updated_at: string;
}

// Grouped rate by date (for API responses)
export interface DailyFXRate {
  rate_date: string; // ISO date string (YYYY-MM-DD)
  rates: { [currencyCode: string]: number }; // { "USD": 1.0, "KES": 150.50, "CNY": 7.25, ... }
  created_at?: string;
  updated_at?: string;
  created_by?: string | null;
  updated_by?: string | null;
}

export interface CreateFXRateRequest {
  rate_date: string; // ISO date string (YYYY-MM-DD)
  rates: { [currencyCode: string]: number | null }; // Dynamic rates: { "KES": 150.50, "CNY": 7.25, ... } (USD not included, added automatically)
}

export interface FXConversionResult {
  amount: number;
  from_currency: CurrencyCode;
  to_currency: CurrencyCode;
  rate: number;
  converted_amount: number;
  fx_rate_id: string;
}

