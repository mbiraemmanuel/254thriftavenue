import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Grid,
  CircularProgress,
  Alert,
  Divider,
} from '@mui/material';
import { Save as SaveIcon } from '@mui/icons-material';
import apiClient from '../../services/apiClient';
import { useAuth } from '../../contexts/AuthContext';
import { useAppSettings } from '../../contexts/AppSettingsContext';
import { AppSettings, UpdateAppSettingsRequest } from '../../types/appSettings';
import { useCurrencies } from '../../hooks/useCurrencies';
import toast from 'react-hot-toast';

interface SystemSettingsPageProps {
  hideHeader?: boolean;
}

const SystemSettingsPage: React.FC<SystemSettingsPageProps> = ({ hideHeader = false }) => {
  const { profile } = useAuth();
  const { reloadSettings, updateSettings } = useAppSettings();
  const { currencies, loading: currenciesLoading } = useCurrencies();
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<UpdateAppSettingsRequest>({
    brand_name: '',
    primary_color: '#000000',
    secondary_color: '#FFFFFF',
    logo_url: null,
    default_reporting_currency: 'USD',
    default_supply_currency: 'USD',
    default_sales_currency: 'KES',
    invoice_footer_text: null,
  });

  useEffect(() => {
    if (profile && ['Administrator', 'Manager', 'Super Administrator'].includes(profile.role)) {
      loadSettings();
    }
  }, [profile]);

  const loadSettings = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/api/app-settings');
      const data = response.data.data;
      setSettings(data);
      
      // Default brand_name to organization name if not set
      const defaultBrandName = data.brand_name || profile?.organization?.name || '';
      
      setFormData({
        brand_name: defaultBrandName,
        primary_color: data.primary_color || '#000000',
        secondary_color: data.secondary_color || '#FFFFFF',
        logo_url: data.logo_url || null,
        default_reporting_currency: data.default_reporting_currency || 'USD',
        default_supply_currency: data.default_supply_currency || 'USD',
        default_sales_currency: data.default_sales_currency || 'KES',
        invoice_footer_text: data.invoice_footer_text || null,
      });
    } catch (error: any) {
      console.error('Error loading app settings:', error);
      toast.error('Failed to load system settings');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const response = await apiClient.put('/api/app-settings', formData);
      const savedData = response.data.data;
      setSettings(savedData);
      
      // Update the AppSettingsContext so theme updates immediately
      updateSettings({
        primary_color: savedData.primary_color,
        secondary_color: savedData.secondary_color,
        brand_name: savedData.brand_name,
        logo_url: savedData.logo_url,
      });
      
      // Reload settings to ensure everything is in sync
      await reloadSettings();
      
      toast.success('System settings saved successfully');
    } catch (error: any) {
      console.error('Error saving app settings:', error);
      toast.error(error.response?.data?.error?.message || 'Failed to save system settings');
    } finally {
      setSaving(false);
    }
  };

  const handleChange = (field: keyof UpdateAppSettingsRequest, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  if (!profile || !['Administrator', 'Manager', 'Super Administrator'].includes(profile.role)) {
    return (
      <Box>
        <Alert severity="error">
          You do not have permission to access system settings. Admin, Manager, or Super Administrator role required.
        </Alert>
      </Box>
    );
  }

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      {!hideHeader && (
        <Box mb={3}>
          <Typography variant="h4" component="h1">
            System Settings
          </Typography>
        </Box>
      )}

      <Paper sx={{ p: 3 }}>
        <Grid container spacing={3}>
          {/* Organization Info Section */}
          <Grid item xs={12}>
            <Typography variant="h6" gutterBottom>
              Organization Information
            </Typography>
            <Divider sx={{ mb: 2 }} />
          </Grid>

          <Grid item xs={12} md={6}>
            <TextField
              fullWidth
              label="Organization Name"
              value={settings?.organization_name || profile?.organization?.name || 'N/A'}
              disabled
              helperText="Organization name from your profile"
            />
          </Grid>

          {/* Branding Section */}
          <Grid item xs={12}>
            <Typography variant="h6" gutterBottom sx={{ mt: 2 }}>
              Branding
            </Typography>
            <Divider sx={{ mb: 2 }} />
          </Grid>

          <Grid item xs={12} md={6}>
            <TextField
              fullWidth
              label="Brand Name"
              value={formData.brand_name || ''}
              onChange={(e) => handleChange('brand_name', e.target.value)}
              helperText={`Defaults to organization name (${profile?.organization?.name || 'N/A'}) if not set`}
              required
            />
          </Grid>

          <Grid item xs={12} md={6}>
            <TextField
              fullWidth
              label="Logo URL"
              value={formData.logo_url || ''}
              onChange={(e) => handleChange('logo_url', e.target.value || null)}
              placeholder="https://example.com/logo.png"
              helperText="URL to your company logo image"
            />
          </Grid>

          <Grid item xs={12} md={6}>
            <TextField
              fullWidth
              label="Primary Color"
              type="color"
              value={formData.primary_color || '#000000'}
              onChange={(e) => handleChange('primary_color', e.target.value)}
              InputLabelProps={{ shrink: true }}
              helperText="Main brand color"
            />
          </Grid>

          <Grid item xs={12} md={6}>
            <TextField
              fullWidth
              label="Secondary Color"
              type="color"
              value={formData.secondary_color || '#FFFFFF'}
              onChange={(e) => handleChange('secondary_color', e.target.value)}
              InputLabelProps={{ shrink: true }}
              helperText="Secondary brand color"
            />
          </Grid>

          {/* Currency Settings Section */}
          <Grid item xs={12}>
            <Typography variant="h6" gutterBottom sx={{ mt: 2 }}>
              Default Currency Settings
            </Typography>
            <Divider sx={{ mb: 2 }} />
          </Grid>

          <Grid item xs={12} md={4}>
            <FormControl fullWidth>
              <InputLabel>Default Reporting Currency</InputLabel>
              <Select
                value={formData.default_reporting_currency || 'USD'}
                label="Default Reporting Currency"
                onChange={(e) => handleChange('default_reporting_currency', e.target.value)}
                disabled={currencies.length === 0 || currenciesLoading}
              >
                {currencies.length === 0 ? (
                  <MenuItem disabled>No currencies available</MenuItem>
                ) : (
                  currencies.map((currency) => (
                    <MenuItem key={currency.code} value={currency.code}>
                      {currency.code} - {currency.name}
                    </MenuItem>
                  ))
                )}
              </Select>
              {currencies.length === 0 && (
                <Typography variant="caption" color="error" sx={{ mt: 0.5, display: 'block' }}>
                  No currencies configured. Please add currencies to the database.
                </Typography>
              )}
            </FormControl>
          </Grid>

          <Grid item xs={12} md={4}>
            <FormControl fullWidth>
              <InputLabel>Default Supply Currency</InputLabel>
              <Select
                value={formData.default_supply_currency || 'USD'}
                label="Default Supply Currency"
                onChange={(e) => handleChange('default_supply_currency', e.target.value)}
                disabled={currencies.length === 0 || currenciesLoading}
              >
                {currencies.length === 0 ? (
                  <MenuItem disabled>No currencies available</MenuItem>
                ) : (
                  currencies.map((currency) => (
                    <MenuItem key={currency.code} value={currency.code}>
                      {currency.code} - {currency.name}
                    </MenuItem>
                  ))
                )}
              </Select>
            </FormControl>
          </Grid>

          <Grid item xs={12} md={4}>
            <FormControl fullWidth>
              <InputLabel>Default Sales Currency</InputLabel>
              <Select
                value={formData.default_sales_currency || 'KES'}
                label="Default Sales Currency"
                onChange={(e) => handleChange('default_sales_currency', e.target.value)}
                disabled={currencies.length === 0 || currenciesLoading}
              >
                {currencies.length === 0 ? (
                  <MenuItem disabled>No currencies available</MenuItem>
                ) : (
                  currencies.map((currency) => (
                    <MenuItem key={currency.code} value={currency.code}>
                      {currency.code} - {currency.name}
                    </MenuItem>
                  ))
                )}
              </Select>
            </FormControl>
          </Grid>

          {/* Invoice Settings Section */}
          <Grid item xs={12}>
            <Typography variant="h6" gutterBottom sx={{ mt: 2 }}>
              Invoice Settings
            </Typography>
            <Divider sx={{ mb: 2 }} />
          </Grid>

          <Grid item xs={12}>
            <TextField
              fullWidth
              label="Invoice Footer Text"
              value={formData.invoice_footer_text || ''}
              onChange={(e) => handleChange('invoice_footer_text', e.target.value || null)}
              multiline
              rows={3}
              placeholder="Thank you for your business!"
              helperText="Text to display at the bottom of invoices"
            />
          </Grid>
        </Grid>
        <Box display="flex" justifyContent="flex-end" alignItems="center" sx={{ mt: 4, pt: 3, borderTop: 1, borderColor: 'divider' }}>
          <Button
            variant="contained"
            startIcon={<SaveIcon />}
            onClick={handleSave}
            disabled={saving}
            size="large"
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </Button>
        </Box>
      </Paper>
    </Box>
  );
};

export default SystemSettingsPage;

