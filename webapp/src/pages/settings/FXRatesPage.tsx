import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  CircularProgress,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Alert,
  Chip,
  Grid,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  TrendingUp as TrendingUpIcon,
  CloudDownload as CloudDownloadIcon,
} from '@mui/icons-material';
import apiClient from '../../services/apiClient';
import { useAuth } from '../../contexts/AuthContext';
import { DailyFXRate, CreateFXRateRequest } from '../../types/fx';
import { useCurrencies } from '../../hooks/useCurrencies';
import toast from 'react-hot-toast';

const FXRatesPage: React.FC = () => {
  const { profile } = useAuth();
  const { currencies, loading: currenciesLoading } = useCurrencies();
  const [rates, setRates] = useState<DailyFXRate[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRate, setEditingRate] = useState<DailyFXRate | null>(null);
  const [formData, setFormData] = useState<CreateFXRateRequest>({
    rate_date: new Date().toISOString().split('T')[0],
    rates: {},
  });

  // All currencies including USD (USD will show as 1.0)
  const allCurrencies = currencies;
  const nonUsdCurrencies = currencies.filter(c => c.code !== 'USD');

  // Check if user can view (all allowed roles)
  const canView = profile && ['Administrator', 'Manager', 'Super Administrator', 'Accountant', 'Viewer'].includes(profile.role);
  // Check if user can create/edit (Manager, Administrator, Super Administrator)
  const canCreateEdit = profile && ['Administrator', 'Manager', 'Super Administrator'].includes(profile.role);
  // Check if user can delete (only Administrator and Super Administrator)
  const canDelete = profile && ['Administrator', 'Super Administrator'].includes(profile.role);

  useEffect(() => {
    if (canView) {
      loadRates();
    }
  }, [profile]);

  const loadRates = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/api/fx-rates');
      setRates(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading FX rates:', error);
      toast.error('Failed to load FX rates');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDialog = (rate?: DailyFXRate) => {
    if (rate) {
      setEditingRate(rate);
      // Extract rates, excluding USD (USD is always 1.0 and not editable)
      const editableRates: { [key: string]: number | null } = {};
      Object.keys(rate.rates || {}).forEach(code => {
        if (code !== 'USD') {
          editableRates[code] = rate.rates[code];
        }
      });
      setFormData({
        rate_date: rate.rate_date,
        rates: editableRates,
      });
    } else {
      setEditingRate(null);
      setFormData({
        rate_date: new Date().toISOString().split('T')[0],
        rates: {},
      });
    }
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setEditingRate(null);
    setFormData({
      rate_date: new Date().toISOString().split('T')[0],
      rates: {},
    });
  };

  const handleRateChange = (currencyCode: string, value: string) => {
    setFormData({
      ...formData,
      rates: {
        ...formData.rates,
        [currencyCode]: value ? parseFloat(value) : null,
      },
    });
  };

  const handleSubmit = async () => {
    try {
      // Validate at least one rate is provided
      if (!formData.rates || Object.keys(formData.rates).length === 0) {
        toast.error('At least one exchange rate must be provided');
        return;
      }

      // Validate that USD is not in rates (USD is the base currency)
      if (formData.rates.USD !== undefined) {
        toast.error('USD cannot be included in rates. USD is the base currency.');
        return;
      }

      // Validate date format
      if (!/^\d{4}-\d{2}-\d{2}$/.test(formData.rate_date)) {
        toast.error('Invalid date format. Use YYYY-MM-DD');
        return;
      }

      const response = await apiClient.post('/api/fx-rates', formData);

      if (response.data.success) {
        toast.success(response.data.message || 'FX rate saved successfully');
        handleCloseDialog();
        loadRates();
      }
    } catch (error: any) {
      console.error('Error saving FX rate:', error);
      toast.error(error.response?.data?.error?.message || 'Failed to save FX rate');
    }
  };

  const handleFetchFromAPI = async () => {
    try {
      setFetching(true);
      const response = await apiClient.post('/api/fx-rates/fetch-from-api');

      if (response.data.success) {
        toast.success(response.data.message || 'FX rates fetched from API successfully');
        loadRates();
      }
    } catch (error: any) {
      console.error('Error fetching FX rates from API:', error);
      toast.error(error.response?.data?.error?.message || 'Failed to fetch FX rates from API');
    } finally {
      setFetching(false);
    }
  };

  const formatNumber = (value: number | null | undefined) => {
    if (value === null || value === undefined) return '—';
    return value.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 6,
    });
  };

  const getRateValue = (rate: DailyFXRate, currencyCode: string): number | null => {
    // USD is always 1.0
    if (currencyCode === 'USD') {
      return 1.0;
    }
    // Get rate from rates object
    if (rate.rates && rate.rates[currencyCode] !== undefined) {
      return rate.rates[currencyCode];
    }
    return null;
  };

  if (!canView) {
    return (
      <Box>
        <Alert severity="error">
          You do not have permission to access this page. Administrator, Manager, Super Administrator, Accountant, or Viewer access required.
        </Alert>
      </Box>
    );
  }

  if (loading || currenciesLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  if (nonUsdCurrencies.length === 0) {
    return (
      <Box>
        <Alert severity="warning">
          No currencies configured. Please add currencies in Global Settings first. USD is the base currency and will not appear in the list.
        </Alert>
      </Box>
    );
  }

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Box display="flex" alignItems="center" gap={2}>
          <TrendingUpIcon fontSize="large" color="primary" />
          <Typography variant="h4" component="h1">
            FX Rates Management
          </Typography>
        </Box>
        {canCreateEdit && (
          <Box display="flex" gap={2}>
            <Button
              variant="outlined"
              startIcon={fetching ? <CircularProgress size={16} /> : <CloudDownloadIcon />}
              onClick={handleFetchFromAPI}
              disabled={fetching || nonUsdCurrencies.length === 0}
            >
              {fetching ? 'Fetching...' : "Fetch Today's FX Rates"}
            </Button>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => handleOpenDialog()}
              disabled={nonUsdCurrencies.length === 0}
            >
              Add FX Rate
            </Button>
          </Box>
        )}
      </Box>

      <Alert severity="info" sx={{ mb: 3 }}>
        <Typography variant="body2">
          <strong>USD is the base currency.</strong> All rates are stored as USD to X (where X is any other currency).
          The system automatically calculates conversions between non-USD currencies through USD.
        </Typography>
      </Alert>

      <Paper>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell><strong>Date</strong></TableCell>
                <TableCell align="right"><strong>USD</strong></TableCell>
                {nonUsdCurrencies.map((currency) => (
                  <TableCell key={currency.code} align="right">
                    <strong>USD → {currency.code}</strong>
                  </TableCell>
                ))}
                <TableCell><strong>Created</strong></TableCell>
                <TableCell><strong>Updated</strong></TableCell>
                <TableCell align="center"><strong>Actions</strong></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rates.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={allCurrencies.length + 4} align="center">
                    <Typography variant="body2" color="text.secondary">
                      No FX rates found. Add your first rate to get started.
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                rates.map((rate, index) => {
                  // Get today's date in both UTC and local timezone
                  const now = new Date();
                  const todayUTC = now.toISOString().split('T')[0]; // YYYY-MM-DD in UTC
                  const todayLocal = now.toLocaleDateString('en-CA'); // YYYY-MM-DD in local timezone
                  
                  // Check if it's today - check both UTC (backend logic) and local (user expectation)
                  const isToday = rate.rate_date === todayUTC || rate.rate_date === todayLocal;
                  
                  // Format date for display - parse as local date to show user's local date
                  // Append T00:00:00 to avoid timezone conversion when displaying
                  const displayDate = new Date(rate.rate_date + 'T00:00:00').toLocaleDateString();
                  
                  return (
                    <TableRow key={`${rate.rate_date}-${index}`} sx={isToday ? { bgcolor: 'action.selected' } : {}}>
                      <TableCell>
                        <Box display="flex" alignItems="center" gap={1}>
                          {displayDate}
                          {isToday && (
                            <Chip label="Today" size="small" color="primary" />
                          )}
                        </Box>
                      </TableCell>
                      {/* USD column - always 1.0 */}
                      <TableCell align="right">
                        {formatNumber(1.0)}
                      </TableCell>
                      {/* Other currencies */}
                      {nonUsdCurrencies.map((currency) => (
                        <TableCell key={currency.code} align="right">
                          {formatNumber(getRateValue(rate, currency.code))}
                        </TableCell>
                      ))}
                      <TableCell>
                        {rate.created_at ? new Date(rate.created_at).toLocaleDateString() : '—'}
                      </TableCell>
                      <TableCell>
                        {rate.updated_at ? new Date(rate.updated_at).toLocaleDateString() : '—'}
                      </TableCell>
                      <TableCell align="center">
                        {canCreateEdit && (
                          <IconButton
                            size="small"
                            onClick={() => handleOpenDialog(rate)}
                            title="Edit FX Rate"
                          >
                            <EditIcon />
                          </IconButton>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
        <DialogTitle>
          {editingRate ? 'Edit FX Rate' : 'Add New FX Rate'}
        </DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
            <TextField
              label="Rate Date"
              type="date"
              value={formData.rate_date}
              onChange={(e) => setFormData({ ...formData, rate_date: e.target.value })}
              InputLabelProps={{ shrink: true }}
              fullWidth
              required
              disabled={!!editingRate} // Can't change date when editing
            />
            {nonUsdCurrencies.map((currency) => (
              <TextField
                key={currency.code}
                label={`USD → ${currency.code} (${currency.name})`}
                type="number"
                value={formData.rates?.[currency.code] || ''}
                onChange={(e) => handleRateChange(currency.code, e.target.value)}
                InputLabelProps={{ shrink: true }}
                inputProps={{ step: '0.000001', min: '0' }}
                fullWidth
                helperText={`Exchange rate from USD to ${currency.name}`}
              />
            ))}
            <Alert severity="info" sx={{ mt: 1 }}>
              Enter USD to X rates for each currency. At least one rate must be provided.
              USD is the base currency and cannot be included in the rates.
            </Alert>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button 
            onClick={handleSubmit} 
            variant="contained" 
            color="primary"
            disabled={!formData.rates || Object.keys(formData.rates).length === 0}
          >
            {editingRate ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default FXRatesPage;
