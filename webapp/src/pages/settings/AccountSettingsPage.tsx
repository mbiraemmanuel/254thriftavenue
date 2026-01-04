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
import { CurrencyCode } from '../../types/currency';
import { useCurrencies } from '../../hooks/useCurrencies';
import toast from 'react-hot-toast';

interface Warehouse {
  id: string;
  name: string;
  code: string;
  location?: string | null;
  is_active: boolean;
}

interface AccountSettingsPageProps {
  hideHeader?: boolean;
}

const AccountSettingsPage: React.FC<AccountSettingsPageProps> = ({ hideHeader = false }) => {
  const { profile, user, loadProfile } = useAuth();
  const { currencies, loading: currenciesLoading } = useCurrencies();
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    first_name: '',
    middle_initial: '',
    last_name: '',
    default_warehouse_id: '',
    preferred_supply_currency: 'USD' as CurrencyCode,
    preferred_sales_currency: 'KES' as CurrencyCode,
    preferred_reporting_currency: 'USD' as CurrencyCode,
  });

  // Fetch latest data only once when component mounts
  useEffect(() => {
    let isMounted = true;
    
    const fetchLatestData = async () => {
      setLoading(true);
      try {
        // Fetch latest profile data from server
        if (loadProfile && user?.id) {
          await loadProfile();
        }
        await loadWarehouses();
      } catch (error) {
        console.error('Error fetching latest data:', error);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };
    
    fetchLatestData();
    
    return () => {
      isMounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Only run once on mount

  // Update form data when profile is loaded/updated
  useEffect(() => {
    if (profile) {
      setFormData({
        first_name: profile.first_name || '',
        middle_initial: profile.middle_initial || '',
        last_name: profile.last_name || '',
        default_warehouse_id: profile.default_warehouse_id || '',
        preferred_supply_currency: profile.preferred_supply_currency || 'USD',
        preferred_sales_currency: profile.preferred_sales_currency || 'KES',
        preferred_reporting_currency: profile.preferred_reporting_currency || 'USD',
      });
      if (loading) {
        setLoading(false);
      }
    }
  }, [profile, loading]);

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
      
      // Normalize values for comparison (treat null and empty string as the same)
      const normalizeValue = (val: string | null | undefined) => (val || '').trim() || null;
      const profileFirst = normalizeValue(profile?.first_name);
      const profileMiddle = normalizeValue(profile?.middle_initial);
      const profileLast = normalizeValue(profile?.last_name);
      const formFirst = normalizeValue(formData.first_name);
      const formMiddle = normalizeValue(formData.middle_initial);
      const formLast = normalizeValue(formData.last_name);
      
      if (formFirst !== profileFirst) {
        updateData.first_name = formFirst;
      }
      if (formMiddle !== profileMiddle) {
        updateData.middle_initial = formMiddle;
      }
      if (formLast !== profileLast) {
        updateData.last_name = formLast;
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
        setSaving(false);
        return;
      }

      console.log('Saving account settings with data:', updateData);
      const response = await apiClient.patch('/api/users/me', updateData);
      console.log('Save response:', response.data);
      
      // Update profile from response if available, otherwise reload
      if (response.data?.data) {
        // Profile is already updated in response, update form data directly
        setFormData(prev => ({
          ...prev,
          first_name: response.data.data.first_name || '',
          middle_initial: response.data.data.middle_initial || '',
          last_name: response.data.data.last_name || '',
          default_warehouse_id: response.data.data.default_warehouse_id || '',
          preferred_supply_currency: response.data.data.preferred_supply_currency || 'USD',
          preferred_sales_currency: response.data.data.preferred_sales_currency || 'KES',
          preferred_reporting_currency: response.data.data.preferred_reporting_currency || 'USD',
        }));
      } else if (loadProfile && user?.id) {
        // Fallback: reload profile if response doesn't include updated data
        // Use a small delay to avoid rate limiting
        setTimeout(async () => {
          await loadProfile();
        }, 500);
      }
      
      toast.success('Account settings saved successfully');
    } catch (error: any) {
      console.error('Error saving account settings:', error);
      console.error('Error response:', error.response?.data);
      console.error('Error status:', error.response?.status);
      const errorMessage = error.response?.data?.error?.message || error.message || 'Failed to save account settings';
      toast.error(errorMessage);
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
      {!hideHeader && (
        <Box mb={3}>
          <Typography variant="h4" component="h1">
            Personal Settings
          </Typography>
        </Box>
      )}

      <Paper sx={{ p: 3 }}>
        <Grid container spacing={3}>
          {/* Personal Information Section */}
          <Grid item xs={12}>
            <Typography variant="h6" gutterBottom>
              Personal Information
            </Typography>
            <Divider sx={{ mb: 2 }} />
          </Grid>

          <Grid item xs={12} md={4}>
            <TextField
              fullWidth
              label="First Name"
              value={formData.first_name || ''}
              onChange={(e) => handleChange('first_name', e.target.value)}
              helperText="Your first name"
            />
          </Grid>

          <Grid item xs={12} md={2}>
            <TextField
              fullWidth
              label="Middle Initial"
              value={formData.middle_initial || ''}
              onChange={(e) => handleChange('middle_initial', e.target.value.toUpperCase().substring(0, 1))}
              helperText="M.I."
              inputProps={{ maxLength: 1 }}
            />
          </Grid>

          <Grid item xs={12} md={6}>
            <TextField
              fullWidth
              label="Last Name"
              value={formData.last_name || ''}
              onChange={(e) => handleChange('last_name', e.target.value)}
              helperText="Your last name"
            />
          </Grid>

          <Grid item xs={12} md={6}>
            <TextField
              fullWidth
              label="Email"
              value={user?.email || ''}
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

          <Grid item xs={12} md={6}>
            <TextField
              fullWidth
              label="Organization"
              value={profile.organization?.name || profile.organization_id || 'N/A'}
              disabled
              helperText="Your organization assignment"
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
              <InputLabel>Preferred Sales Currency</InputLabel>
              <Select
                value={formData.preferred_sales_currency || 'KES'}
                label="Preferred Sales Currency"
                onChange={(e) => handleChange('preferred_sales_currency', e.target.value)}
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
              <InputLabel>Preferred Reporting Currency</InputLabel>
              <Select
                value={formData.preferred_reporting_currency || 'USD'}
                label="Preferred Reporting Currency"
                onChange={(e) => handleChange('preferred_reporting_currency', e.target.value)}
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
              {profile.role !== 'Administrator' && (
                <Typography variant="body2" sx={{ mt: 1 }}>
                  Test mode can only be changed by an administrator. Contact your admin if you need to change this setting.
                </Typography>
              )}
            </Alert>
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
            {saving ? 'Saving...' : 'Save Changes'}
          </Button>
        </Box>
      </Paper>
    </Box>
  );
};

export default AccountSettingsPage;

