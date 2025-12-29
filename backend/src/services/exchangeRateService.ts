/**
 * ExchangeRate API Service
 * 
 * Fetches daily FX rates from exchangerate-api.com
 * Supports fetching rates for USD, KES, and CNY
 */

import axios from 'axios';
import { config } from 'dotenv';
import path from 'path';

// Load environment variables
const envPath = path.resolve(__dirname, '../../.env');
config({ path: envPath });

interface ExchangeRateAPIResponse {
  result: string;
  documentation: string;
  terms_of_use: string;
  time_last_update_unix: number;
  time_last_update_utc: string;
  time_next_update_unix: number;
  time_next_update_utc: string;
  base_code: string;
  conversion_rates: {
    [currency: string]: number;
  };
}

/**
 * Fetch current exchange rates from ExchangeRate API for all currencies
 * @param currencyCodes Array of currency codes to fetch (excluding USD, which is the base)
 * @returns Object with rates for each currency: { "KES": 150.50, "CNY": 7.25, ... }, or null on error
 */
export async function fetchExchangeRates(currencyCodes?: string[]): Promise<{
  [currencyCode: string]: number;
} | null> {
  try {
    const apiKey = process.env.EXCHANGE_RATE_API_KEY?.trim();
    const apiUrl = process.env.EXCHANGE_RATE_API_URL?.trim();

    if (!apiKey || !apiUrl) {
      console.error('ExchangeRate API configuration missing. Set EXCHANGE_RATE_API_KEY and EXCHANGE_RATE_API_URL in .env');
      return null;
    }

    console.log('Fetching exchange rates from ExchangeRate API...');
    const response = await axios.get<ExchangeRateAPIResponse>(apiUrl, {
      timeout: 10000, // 10 second timeout
    });

    if (response.data.result !== 'success') {
      console.error('ExchangeRate API returned error:', response.data);
      return null;
    }

    const rates = response.data.conversion_rates;
    
    // If specific currency codes provided, only return those (excluding USD)
    if (currencyCodes && currencyCodes.length > 0) {
      const result: { [key: string]: number } = {};
      for (const code of currencyCodes) {
        if (code !== 'USD' && rates[code]) {
          result[code] = rates[code];
        }
      }
      console.log('Exchange rates fetched successfully for currencies:', Object.keys(result));
      return Object.keys(result).length > 0 ? result : null;
    }

    // Otherwise, return all rates except USD (USD is the base currency)
    const result: { [key: string]: number } = {};
    for (const [code, rate] of Object.entries(rates)) {
      if (code !== 'USD') {
        result[code] = rate;
      }
    }

    console.log('Exchange rates fetched successfully for currencies:', Object.keys(result));
    return Object.keys(result).length > 0 ? result : null;
  } catch (error: any) {
    console.error('Error fetching exchange rates from API:', error.message);
    if (error.response) {
      console.error('API response error:', error.response.status, error.response.data);
    }
    return null;
  }
}

