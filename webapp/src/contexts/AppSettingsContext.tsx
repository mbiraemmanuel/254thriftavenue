import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import apiClient from '../services/apiClient';
import { AppSettings } from '../types/appSettings';
import { useAuth } from './AuthContext';

interface AppSettingsContextType {
  settings: AppSettings | null;
  loading: boolean;
  reloadSettings: () => Promise<void>;
  updateSettings: (updates: Partial<AppSettings>) => void;
}

const AppSettingsContext = createContext<AppSettingsContextType | undefined>(undefined);

export const useAppSettings = () => {
  const context = useContext(AppSettingsContext);
  if (!context) {
    throw new Error('useAppSettings must be used within an AppSettingsProvider');
  }
  return context;
};

interface AppSettingsProviderProps {
  children: ReactNode;
}

export const AppSettingsProvider: React.FC<AppSettingsProviderProps> = ({ children }) => {
  const { profile } = useAuth();
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [loading, setLoading] = useState(true);

  const loadSettings = useCallback(async () => {
    if (!profile) {
      setLoading(false);
      return;
    }

    try {
      const response = await apiClient.get('/api/app-settings');
      if (response.data?.success && response.data?.data) {
        setSettings(response.data.data);
      }
    } catch (error: any) {
      console.error('Error loading app settings:', error);
      // Set defaults if loading fails
      setSettings({
        id: null,
        brand_name: profile?.organization?.name || 'BaleStream',
        primary_color: '#000000',
        secondary_color: '#FFFFFF',
        default_reporting_currency: 'USD',
        default_supply_currency: 'USD',
        default_sales_currency: 'KES',
      } as AppSettings);
    } finally {
      setLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const updateSettings = useCallback((updates: Partial<AppSettings>) => {
    setSettings(prev => prev ? { ...prev, ...updates } : null);
  }, []);

  return (
    <AppSettingsContext.Provider value={{ settings, loading, reloadSettings: loadSettings, updateSettings }}>
      {children}
    </AppSettingsContext.Provider>
  );
};

