import { useState, useEffect } from 'react';
import apiClient from '../services/apiClient';
import { Currency } from '../types/currency';

export interface UseCurrenciesResult {
  currencies: Currency[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

/**
 * Hook to fetch and manage currencies from the API
 * Returns currencies from the public.currencies table
 */
export function useCurrencies(): UseCurrenciesResult {
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchCurrencies = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await apiClient.get('/api/currencies');
      if (response.data.success) {
        setCurrencies(response.data.data || []);
      } else {
        setError('Failed to fetch currencies');
        setCurrencies([]);
      }
    } catch (err: any) {
      console.error('Error fetching currencies:', err);
      setError(err.response?.data?.error?.message || 'Failed to fetch currencies');
      setCurrencies([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCurrencies();
  }, []);

  return {
    currencies,
    loading,
    error,
    refresh: fetchCurrencies,
  };
}

