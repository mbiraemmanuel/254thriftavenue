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

export const CURRENCIES: { value: CurrencyCode; label: string }[] = [
  { value: 'USD', label: 'USD' },
  { value: 'KES', label: 'KES' },
  { value: 'CNY', label: 'CNY' },
];

