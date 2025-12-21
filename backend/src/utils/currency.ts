/**
 * Currency Conversion Utilities
 * 
 * Provides functions for converting between USD, KES, and CNY
 * using daily FX rates from the database.
 */

import { CurrencyCode } from '../types/fx';

export interface FXRate {
  id: string;
  usd_to_kes: number | null;
  usd_to_cny: number | null;
  kes_to_cny: number | null;
}

/**
 * Get the conversion rate from one currency to another
 * @param fromCurrency Source currency
 * @param toCurrency Target currency
 * @param fxRate FX rate object with conversion rates
 * @returns Conversion rate (multiply source amount by this to get target amount)
 */
export function getConversionRate(
  fromCurrency: CurrencyCode,
  toCurrency: CurrencyCode,
  fxRate: FXRate
): number {
  // Same currency, no conversion needed
  if (fromCurrency === toCurrency) {
    return 1;
  }

  // Direct rates available in fxRate
  if (fromCurrency === 'USD' && toCurrency === 'KES' && fxRate.usd_to_kes) {
    return fxRate.usd_to_kes;
  }
  if (fromCurrency === 'USD' && toCurrency === 'CNY' && fxRate.usd_to_cny) {
    return fxRate.usd_to_cny;
  }
  if (fromCurrency === 'KES' && toCurrency === 'CNY' && fxRate.kes_to_cny) {
    return fxRate.kes_to_cny;
  }

  // Reverse rates (inverse)
  if (fromCurrency === 'KES' && toCurrency === 'USD' && fxRate.usd_to_kes) {
    return 1 / fxRate.usd_to_kes;
  }
  if (fromCurrency === 'CNY' && toCurrency === 'USD' && fxRate.usd_to_cny) {
    return 1 / fxRate.usd_to_cny;
  }
  if (fromCurrency === 'CNY' && toCurrency === 'KES' && fxRate.kes_to_cny) {
    return 1 / fxRate.kes_to_cny;
  }

  // Cross-conversion through USD
  if (fromCurrency === 'KES' && toCurrency === 'CNY') {
    if (fxRate.usd_to_kes && fxRate.usd_to_cny) {
      // KES -> USD -> CNY
      return (1 / fxRate.usd_to_kes) * fxRate.usd_to_cny;
    }
  }
  if (fromCurrency === 'CNY' && toCurrency === 'KES') {
    if (fxRate.usd_to_kes && fxRate.usd_to_cny) {
      // CNY -> USD -> KES
      return (1 / fxRate.usd_to_cny) * fxRate.usd_to_kes;
    }
  }

  // If no rate available, throw error
  throw new Error(
    `Cannot convert from ${fromCurrency} to ${toCurrency}. Required FX rates not available.`
  );
}

/**
 * Convert an amount from one currency to another
 * @param amount Amount to convert
 * @param fromCurrency Source currency
 * @param toCurrency Target currency
 * @param fxRate FX rate object with conversion rates
 * @returns Converted amount
 */
export function convertCurrency(
  amount: number,
  fromCurrency: CurrencyCode,
  toCurrency: CurrencyCode,
  fxRate: FXRate
): number {
  const rate = getConversionRate(fromCurrency, toCurrency, fxRate);
  return amount * rate;
}

/**
 * Round currency amount to 2 decimal places (standard for currency)
 * @param amount Amount to round
 * @returns Rounded amount
 */
export function roundCurrency(amount: number): number {
  return Math.round(amount * 100) / 100;
}

