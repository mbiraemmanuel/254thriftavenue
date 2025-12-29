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
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  CircularProgress,
  IconButton,
  Tooltip,
  Grid,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Close as CloseIcon,
  Save as SaveIcon,
} from '@mui/icons-material';
import apiClient from '../../../services/apiClient';
import { Currency } from '../../../types/currency';
import toast from 'react-hot-toast';

interface CreateCurrencyRequest {
  code: string;
  name: string;
}

interface UpdateCurrencyRequest {
  name?: string;
}

const CurrenciesTab: React.FC = () => {
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCurrency, setEditingCurrency] = useState<Currency | null>(null);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    code: '',
    name: '',
  });

  useEffect(() => {
    loadCurrencies();
  }, []);

  const loadCurrencies = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/api/currencies');
      if (response.data.success) {
        setCurrencies(response.data.data || []);
      }
    } catch (error: any) {
      console.error('Error loading currencies:', error);
      toast.error(error.response?.data?.error?.message || 'Failed to load currencies');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDialog = (currency?: Currency) => {
    if (currency) {
      setEditingCurrency(currency);
      setFormData({
        code: currency.code,
        name: currency.name,
      });
    } else {
      setEditingCurrency(null);
      setFormData({
        code: '',
        name: '',
      });
    }
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setEditingCurrency(null);
    setFormData({
      code: '',
      name: '',
    });
  };

  const handleSave = async () => {
    try {
      setSaving(true);

      if (!formData.code || !formData.name) {
        toast.error('Code and name are required');
        return;
      }

      if (editingCurrency) {
        // Update existing currency
        const updateData: UpdateCurrencyRequest = {};
        if (formData.name !== editingCurrency.name) updateData.name = formData.name;

        if (Object.keys(updateData).length === 0) {
          toast('No changes to save', { icon: 'ℹ️' });
          handleCloseDialog();
          return;
        }

        await apiClient.patch(`/api/currencies/${editingCurrency.code}`, updateData);
        toast.success('Currency updated successfully');
      } else {
        // Create new currency
        const createData: CreateCurrencyRequest = {
          code: formData.code.toUpperCase(),
          name: formData.name,
        };

        await apiClient.post('/api/currencies', createData);
        toast.success('Currency created successfully');
      }

      handleCloseDialog();
      await loadCurrencies();
    } catch (error: any) {
      console.error('Error saving currency:', error);
      toast.error(error.response?.data?.error?.message || 'Failed to save currency');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (currency: Currency) => {
    if (!window.confirm(`Are you sure you want to delete "${currency.code} - ${currency.name}"? This action cannot be undone.`)) {
      return;
    }

    try {
      await apiClient.delete(`/api/currencies/${currency.code}`);
      toast.success('Currency deleted successfully');
      await loadCurrencies();
    } catch (error: any) {
      console.error('Error deleting currency:', error);
      toast.error(error.response?.data?.error?.message || 'Failed to delete currency');
    }
  };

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
        <Typography variant="h6">
          Currencies
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => handleOpenDialog()}
        >
          New Currency
        </Button>
      </Box>

      <Paper>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell><strong>Code</strong></TableCell>
                <TableCell><strong>Name</strong></TableCell>
                <TableCell><strong>Actions</strong></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {currencies.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} align="center">
                    <Typography variant="body2" color="text.secondary">
                      No currencies found. Add currencies to enable currency selection throughout the application.
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                currencies.map((currency) => (
                  <TableRow key={currency.code}>
                    <TableCell>
                      <Typography variant="body2" fontWeight="medium">
                        {currency.code}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">
                        {currency.name}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Box display="flex" gap={1}>
                        <Tooltip title="Edit Currency">
                          <IconButton size="small" onClick={() => handleOpenDialog(currency)}>
                            <EditIcon />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete Currency">
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => handleDelete(currency)}
                          >
                            <DeleteIcon />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
        <DialogTitle>
          <Box display="flex" justifyContent="space-between" alignItems="center">
            <Typography variant="h6">
              {editingCurrency ? 'Edit Currency' : 'New Currency'}
            </Typography>
            <IconButton size="small" onClick={handleCloseDialog}>
              <CloseIcon />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent>
          <Box sx={{ mt: 2 }}>
            <Grid container spacing={3}>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Currency Code"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                  required
                  disabled={!!editingCurrency}
                  helperText={editingCurrency ? "Currency code cannot be changed" : "ISO currency code (e.g., USD, KES, CNY)"}
                  inputProps={{ style: { textTransform: 'uppercase' }, maxLength: 3 }}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Currency Name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                  helperText="Full name of the currency (e.g., US Dollar, Kenyan Shilling)"
                />
              </Grid>
            </Grid>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog} disabled={saving}>
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            variant="contained"
            startIcon={<SaveIcon />}
            disabled={saving || !formData.code || !formData.name}
          >
            {saving ? 'Saving...' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default CurrenciesTab;

