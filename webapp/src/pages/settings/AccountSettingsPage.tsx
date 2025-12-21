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
import { CurrencyCode } from '../../types/profile';
import { CURRENCIES } from '../../types/appSettings';
import toast from 'react-hot-toast';

interface Warehouse {
  id: string;
  name: string;
  code: string;
  location?: string | null;
  is_active: boolean;
}

const AccountSettingsPage: React.FC = () => {
  const { profile, loadProfile } = useAuth();
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    full_name: '',
    default_warehouse_id: '',
    preferred_supply_currency: 'USD' as CurrencyCode,
    preferred_sales_currency: 'KES' as CurrencyCode,
    preferred_reporting_currency: 'USD' as CurrencyCode,
  });

  useEffect(() => {
    loadWarehouses();
    if (profile) {
      setFormData({
        full_name: profile.full_name || '',
        default_warehouse_id: profile.default_warehouse_id || '',
        preferred_supply_currency: profile.preferred_supply_currency || 'USD',
        preferred_sales_currency: profile.preferred_sales_currency || 'KES',
        preferred_reporting_currency: profile.preferred_reporting_currency || 'USD',
      });
      setLoading(false);
    }
  }, [profile]);

  const loadWarehouses = async () => {
    try {
      const response = await apiClient.get('/api/warehouses');
      setWarehouses(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading warehouses:', error);
      // Don't show error toast - warehouses might not be critical for account settings
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const updateData: any = {};
      
      if (formData.full_name !== profile?.full_name) {
        updateData.full_name = formData.full_name || null;
      }
      if (formData.default_warehouse_id !== (profile?.default_warehouse_id || '')) {
        updateData.default_warehouse_id = formData.default_warehouse_id || null;
      }
      if (formData.preferred_supply_currency !== profile?.preferred_supply_currency) {
        updateData.preferred_supply_currency = formData.preferred_supply_currency;
      }
      if (formData.preferred_sales_currency !== profile?.preferred_sales_currency) {
        updateData.preferred_sales_currency = formData.preferred_sales_currency;
      }
      if (formData.preferred_reporting_currency !== profile?.preferred_reporting_currency) {
        updateData.preferred_reporting_currency = formData.preferred_reporting_currency;
      }

      // Only send request if there are changes
      if (Object.keys(updateData).length === 0) {
        toast('No changes to save', { icon: 'ℹ️' });
        return;
      }

      await apiClient.patch('/api/users/me', updateData);
      
      // Reload profile to get updated data
      if (loadProfile) {
        await loadProfile();
      }
      
      toast.success('Account settings saved successfully');
    } catch (error: any) {
      console.error('Error saving account settings:', error);
      toast.error(error.response?.data?.error?.message || 'Failed to save account settings');
    } finally {
      setSaving(false);
    }
  };

  const handleChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  if (!profile) {
    return (
      <Box>
        <Alert severity="error">
          Unable to load your profile. Please refresh the page.
        </Alert>
      </Box>
    );
  }

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" component="h1">
          Account Settings
        </Typography>
        <Button
          variant="contained"
          startIcon={<SaveIcon />}
          onClick={handleSave}
          disabled={saving}
        >
          {saving ? 'Saving...' : 'Save Changes'}
        </Button>
      </Box>

      <Paper sx={{ p: 3 }}>
        <Grid container spacing={3}>
          {/* Personal Information Section */}
          <Grid item xs={12}>
            <Typography variant="h6" gutterBottom>
              Personal Information
            </Typography>
            <Divider sx={{ mb: 2 }} />
          </Grid>

          <Grid item xs={12} md={6}>
            <TextField
              fullWidth
              label="Full Name"
              value={formData.full_name || ''}
              onChange={(e) => handleChange('full_name', e.target.value)}
              helperText="Your display name in the application"
            />
          </Grid>

          <Grid item xs={12} md={6}>
            <TextField
              fullWidth
              label="Email"
              value={profile.id ? 'Loaded from profile' : ''}
              disabled
              helperText="Email is managed by your authentication provider"
            />
          </Grid>

          <Grid item xs={12} md={6}>
            <TextField
              fullWidth
              label="Role"
              value={profile.role}
              disabled
              helperText="Your role is assigned by an administrator"
            />
          </Grid>

          {/* Preferences Section */}
          <Grid item xs={12}>
            <Typography variant="h6" gutterBottom sx={{ mt: 2 }}>
              Preferences
            </Typography>
            <Divider sx={{ mb: 2 }} />
          </Grid>

          <Grid item xs={12} md={6}>
            <FormControl fullWidth>
              <InputLabel>Default Warehouse</InputLabel>
              <Select
                value={formData.default_warehouse_id || ''}
                label="Default Warehouse"
                onChange={(e) => handleChange('default_warehouse_id', e.target.value)}
              >
                <MenuItem value="">None</MenuItem>
                {warehouses.map((warehouse) => (
                  <MenuItem key={warehouse.id} value={warehouse.id}>
                    {warehouse.name} {warehouse.code && `(${warehouse.code})`}
                  </MenuItem>
                ))}
              </Select>
              <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
                Your preferred default warehouse for operations
              </Typography>
            </FormControl>
          </Grid>

          {/* Currency Preferences Section */}
          <Grid item xs={12}>
            <Typography variant="h6" gutterBottom sx={{ mt: 2 }}>
              Currency Preferences
            </Typography>
            <Divider sx={{ mb: 2 }} />
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              These preferences will be used as defaults when creating new records
            </Typography>
          </Grid>

          <Grid item xs={12} md={4}>
            <FormControl fullWidth>
              <InputLabel>Preferred Supply Currency</InputLabel>
              <Select
                value={formData.preferred_supply_currency || 'USD'}
                label="Preferred Supply Currency"
                onChange={(e) => handleChange('preferred_supply_currency', e.target.value)}
              >
                {CURRENCIES.map((currency) => (
                  <MenuItem key={currency.value} value={currency.value}>
                    {currency.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>

          <Grid item xs={12} md={4}>
            <FormControl fullWidth>
              <InputLabel>Preferred Sales Currency</InputLabel>
              <Select
                value={formData.preferred_sales_currency || 'KES'}
                label="Preferred Sales Currency"
                onChange={(e) => handleChange('preferred_sales_currency', e.target.value)}
              >
                {CURRENCIES.map((currency) => (
                  <MenuItem key={currency.value} value={currency.value}>
                    {currency.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>

          <Grid item xs={12} md={4}>
            <FormControl fullWidth>
              <InputLabel>Preferred Reporting Currency</InputLabel>
              <Select
                value={formData.preferred_reporting_currency || 'USD'}
                label="Preferred Reporting Currency"
                onChange={(e) => handleChange('preferred_reporting_currency', e.target.value)}
              >
                {CURRENCIES.map((currency) => (
                  <MenuItem key={currency.value} value={currency.value}>
                    {currency.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>

          {/* Test Mode Section (Read-only for non-admins) */}
          <Grid item xs={12}>
            <Typography variant="h6" gutterBottom sx={{ mt: 2 }}>
              Test Mode
            </Typography>
            <Divider sx={{ mb: 2 }} />
          </Grid>

          <Grid item xs={12}>
            <Alert severity={profile.test_mode_enabled ? 'warning' : 'info'}>
              Test Mode: {profile.test_mode_enabled ? 'Enabled' : 'Disabled'}
              {profile.role !== 'admin' && (
                <Typography variant="body2" sx={{ mt: 1 }}>
                  Test mode can only be changed by an administrator. Contact your admin if you need to change this setting.
                </Typography>
              )}
            </Alert>
          </Grid>
        </Grid>
      </Paper>
    </Box>
  );
};

export default AccountSettingsPage;

