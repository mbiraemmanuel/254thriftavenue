/**
 * Currency Conversion Utilities
 * 
 * Provides functions for converting between currencies using daily FX rates from the database.
 * USD is the base currency - all rates are stored as USD to X.
 */

import { CurrencyCode, DailyFXRate } from '../types/fx';

/**
 * FXRate interface for currency conversion utilities
 * Accepts either the new DailyFXRate format or a simple rates object
 */
export interface FXRate {
  rates: { [currencyCode: string]: number }; // { "USD": 1.0, "KES": 150.50, "CNY": 7.25, ... }
}

/**
 * Get the conversion rate from one currency to another
 * USD is the base currency - all conversions go through USD if needed
 * @param fromCurrency Source currency
 * @param toCurrency Target currency
 * @param fxRate FX rate object with conversion rates (DailyFXRate or FXRate)
 * @returns Conversion rate (multiply source amount by this to get target amount)
 */
export function getConversionRate(
  fromCurrency: CurrencyCode,
  toCurrency: CurrencyCode,
  fxRate: DailyFXRate | FXRate
): number {
  // Same currency, no conversion needed
  if (fromCurrency === toCurrency) {
    return 1;
  }

  // Get rates from DailyFXRate or FXRate format
  const rates = 'rates' in fxRate ? fxRate.rates : (fxRate as any).rates_jsonb || {};

  // Ensure USD is always 1.0
  if (!rates.USD) {
    rates.USD = 1.0;
  }

  // USD to X: use rate directly
  if (fromCurrency === 'USD') {
    const rate = rates[toCurrency];
    if (rate && rate > 0) {
      return rate;
    }
    throw new Error(`USD to ${toCurrency} rate not available`);
  }

  // X to USD: use inverse of rate
  if (toCurrency === 'USD') {
    const rate = rates[fromCurrency];
    if (rate && rate > 0) {
      return 1 / rate;
    }
    throw new Error(`${fromCurrency} to USD rate not available`);
  }

  // X to Y (both non-USD): convert X -> USD -> Y
  const fromRate = rates[fromCurrency];
  const toRate = rates[toCurrency];
  
  if (fromRate && toRate && fromRate > 0) {
    // X -> USD -> Y = (1 / fromRate) * toRate
    return (1 / fromRate) * toRate;
  }

  throw new Error(
    `Cannot convert from ${fromCurrency} to ${toCurrency}. Required FX rates not available.`
  );
}

/**
 * Convert an amount from one currency to another
 * @param amount Amount to convert
 * @param fromCurrency Source currency
 * @param toCurrency Target currency
 * @param fxRate FX rate object with conversion rates (DailyFXRate or FXRate)
 * @returns Converted amount
 */
export function convertCurrency(
  amount: number,
  fromCurrency: CurrencyCode,
  toCurrency: CurrencyCode,
  fxRate: DailyFXRate | FXRate
): number {
  const rate = getConversionRate(fromCurrency, toCurrency, fxRate);
  return amount * rate;
}

/**
 * Round currency amount to specified decimal places
 * @param amount Amount to round
 * @param decimals Number of decimal places (default: 2)
 * @returns Rounded amount
 */
export function roundCurrency(amount: number, decimals: number = 2): number {
  const factor = Math.pow(10, decimals);
  return Math.round(amount * factor) / factor;
}

