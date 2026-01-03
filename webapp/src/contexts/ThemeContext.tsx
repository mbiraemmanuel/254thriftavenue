import React, { createContext, useContext, useState, ReactNode, useMemo } from 'react';
import { createTheme, Theme } from '@mui/material/styles';
import { useAppSettings } from './AppSettingsContext';

interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
  isDark: boolean;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

interface ThemeProviderProps {
  children: ReactNode;
}

export const ThemeProvider: React.FC<ThemeProviderProps> = ({ children }) => {
  const [isDark, setIsDark] = useState(false);
  const { settings } = useAppSettings();

  // Get colors from app_settings, with fallback to defaults
  const primaryColor = settings?.primary_color || '#000000';
  const secondaryColor = settings?.secondary_color || '#FFFFFF';

  // Recreate theme when colors change
  const theme = useMemo(() => {
    return createTheme({
      palette: {
        mode: isDark ? 'dark' : 'light',
        primary: {
          main: primaryColor,
        },
        secondary: {
          main: secondaryColor,
        },
      },
    });
  }, [isDark, primaryColor, secondaryColor]);

  const toggleTheme = () => {
    setIsDark(!isDark);
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, isDark }}>
      {children}
    </ThemeContext.Provider>
  );
};

