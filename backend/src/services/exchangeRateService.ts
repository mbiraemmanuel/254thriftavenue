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
 * Fetch current exchange rates from ExchangeRate API
 * @returns Object with usd_to_kes, usd_to_cny, and kes_to_cny rates, or null on error
 */
export async function fetchExchangeRates(): Promise<{
  usd_to_kes: number | null;
  usd_to_cny: number | null;
  kes_to_cny: number | null;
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
    
    // Get USD to KES and USD to CNY directly from API
    const usd_to_kes = rates['KES'] || null;
    const usd_to_cny = rates['CNY'] || null;

    // Calculate KES to CNY: (USD/CNY) / (USD/KES) = KES/CNY
    let kes_to_cny: number | null = null;
    if (usd_to_kes && usd_to_cny && usd_to_kes > 0) {
      kes_to_cny = usd_to_cny / usd_to_kes;
    }

    console.log('Exchange rates fetched successfully:', {
      usd_to_kes,
      usd_to_cny,
      kes_to_cny,
    });

    return {
      usd_to_kes,
      usd_to_cny,
      kes_to_cny,
    };
  } catch (error: any) {
    console.error('Error fetching exchange rates from API:', error.message);
    if (error.response) {
      console.error('API response error:', error.response.status, error.response.data);
    }
    return null;
  }
}

