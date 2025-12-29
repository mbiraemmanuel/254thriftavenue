export interface Currency {
  code: string;
  name: string;
}

export type CurrencyCode = string; // Now dynamic, not hardcoded to 'USD' | 'KES' | 'CNY'

