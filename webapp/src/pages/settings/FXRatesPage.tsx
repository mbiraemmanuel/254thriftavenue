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
import toast from 'react-hot-toast';

const FXRatesPage: React.FC = () => {
  const { profile } = useAuth();
  const [rates, setRates] = useState<DailyFXRate[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRate, setEditingRate] = useState<DailyFXRate | null>(null);
  const [formData, setFormData] = useState<CreateFXRateRequest>({
    rate_date: new Date().toISOString().split('T')[0],
    usd_to_kes: null,
    usd_to_cny: null,
    kes_to_cny: null,
  });

  useEffect(() => {
    if (profile && ['admin', 'manager'].includes(profile.role)) {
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
      setFormData({
        rate_date: rate.rate_date,
        usd_to_kes: rate.usd_to_kes,
        usd_to_cny: rate.usd_to_cny,
        kes_to_cny: rate.kes_to_cny,
      });
    } else {
      setEditingRate(null);
      setFormData({
        rate_date: new Date().toISOString().split('T')[0],
        usd_to_kes: null,
        usd_to_cny: null,
        kes_to_cny: null,
      });
    }
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setEditingRate(null);
  };

  const handleSubmit = async () => {
    try {
      // Validate at least one rate is provided
      if (!formData.usd_to_kes && !formData.usd_to_cny && !formData.kes_to_cny) {
        toast.error('At least one exchange rate must be provided');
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

  const formatNumber = (value: number | null) => {
    if (value === null || value === undefined) return '—';
    return value.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 6,
    });
  };

  if (!profile || !['admin', 'manager'].includes(profile.role)) {
    return (
      <Box>
        <Alert severity="error">
          You do not have permission to access this page. Admin or Manager access required.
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
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Box display="flex" alignItems="center" gap={2}>
          <TrendingUpIcon fontSize="large" color="primary" />
          <Typography variant="h4" component="h1">
            FX Rates Management
          </Typography>
        </Box>
        <Box display="flex" gap={2}>
          <Button
            variant="outlined"
            startIcon={fetching ? <CircularProgress size={16} /> : <CloudDownloadIcon />}
            onClick={handleFetchFromAPI}
            disabled={fetching}
          >
            {fetching ? 'Fetching...' : "Fetch Today's FX Rates"}
          </Button>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => handleOpenDialog()}
          >
            Add FX Rate
          </Button>
        </Box>
      </Box>

      <Paper>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell><strong>Date</strong></TableCell>
                <TableCell align="right"><strong>USD → KES</strong></TableCell>
                <TableCell align="right"><strong>USD → CNY</strong></TableCell>
                <TableCell align="right"><strong>KES → CNY</strong></TableCell>
                <TableCell><strong>Created</strong></TableCell>
                <TableCell><strong>Updated</strong></TableCell>
                <TableCell align="center"><strong>Actions</strong></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rates.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} align="center">
                    <Typography variant="body2" color="text.secondary">
                      No FX rates found. Add your first rate to get started.
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                rates.map((rate) => {
                  const isToday = rate.rate_date === new Date().toISOString().split('T')[0];
                  return (
                    <TableRow key={rate.id} sx={isToday ? { bgcolor: 'action.selected' } : {}}>
                      <TableCell>
                        <Box display="flex" alignItems="center" gap={1}>
                          {new Date(rate.rate_date).toLocaleDateString()}
                          {isToday && (
                            <Chip label="Today" size="small" color="primary" />
                          )}
                        </Box>
                      </TableCell>
                      <TableCell align="right">
                        {formatNumber(rate.usd_to_kes)}
                      </TableCell>
                      <TableCell align="right">
                        {formatNumber(rate.usd_to_cny)}
                      </TableCell>
                      <TableCell align="right">
                        {formatNumber(rate.kes_to_cny)}
                      </TableCell>
                      <TableCell>
                        {new Date(rate.created_at).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        {new Date(rate.updated_at).toLocaleDateString()}
                      </TableCell>
                      <TableCell align="center">
                        <IconButton
                          size="small"
                          onClick={() => handleOpenDialog(rate)}
                          title="Edit FX Rate"
                        >
                          <EditIcon />
                        </IconButton>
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
            <TextField
              label="USD to KES"
              type="number"
              value={formData.usd_to_kes || ''}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  usd_to_kes: e.target.value ? parseFloat(e.target.value) : null,
                })
              }
              InputLabelProps={{ shrink: true }}
              inputProps={{ step: '0.01', min: '0' }}
              fullWidth
              helperText="Exchange rate from USD to Kenyan Shilling"
            />
            <TextField
              label="USD to CNY"
              type="number"
              value={formData.usd_to_cny || ''}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  usd_to_cny: e.target.value ? parseFloat(e.target.value) : null,
                })
              }
              InputLabelProps={{ shrink: true }}
              inputProps={{ step: '0.01', min: '0' }}
              fullWidth
              helperText="Exchange rate from USD to Chinese Yuan"
            />
            <TextField
              label="KES to CNY"
              type="number"
              value={formData.kes_to_cny || ''}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  kes_to_cny: e.target.value ? parseFloat(e.target.value) : null,
                })
              }
              InputLabelProps={{ shrink: true }}
              inputProps={{ step: '0.01', min: '0' }}
              fullWidth
              helperText="Exchange rate from Kenyan Shilling to Chinese Yuan"
            />
            <Alert severity="info" sx={{ mt: 1 }}>
              At least one exchange rate must be provided. The system can calculate cross-rates automatically.
            </Alert>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button onClick={handleSubmit} variant="contained" color="primary">
            {editingRate ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default FXRatesPage;

