import React, { useState, useEffect } from 'react';
import '../../styles/bale-labels-print.css';
import {
  Box,
  Paper,
  Typography,
  Button,
  CircularProgress,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField,
  Alert,
} from '@mui/material';
import {
  Print as PrintIcon,
  Refresh as RefreshIcon,
} from '@mui/icons-material';
import Barcode from 'react-barcode';
import apiClient from '../../services/apiClient';
import { Bale } from '../../types/bale';
import { Container } from '../../types/container';
import { SKU } from '../../types/sku';
import toast from 'react-hot-toast';

const BaleLabelsPage: React.FC = () => {
  const [bales, setBales] = useState<Bale[]>([]);
  const [containers, setContainers] = useState<Container[]>([]);
  const [skus, setSkus] = useState<SKU[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    container_id: '',
    warehouse_id: '',
    status: '',
    sku_id: '',
  });

  useEffect(() => {
    loadContainers();
    loadSKUs();
    loadBales();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadBales();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  const loadContainers = async () => {
    try {
      const response = await apiClient.get('/api/containers');
      setContainers(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading containers:', error);
    }
  };

  const loadSKUs = async () => {
    try {
      const response = await apiClient.get('/api/skus');
      setSkus(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading SKUs:', error);
    }
  };

  const loadBales = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (filters.container_id) params.append('container_id', filters.container_id);
      if (filters.warehouse_id) params.append('warehouse_id', filters.warehouse_id);
      if (filters.status) params.append('status', filters.status);
      if (filters.sku_id) params.append('sku_id', filters.sku_id);

      const response = await apiClient.get(`/api/bales?${params.toString()}`);
      setBales(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading bales:', error);
      toast.error('Failed to load bales');
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleFilterChange = (field: string, value: string) => {
    setFilters(prev => ({ ...prev, [field]: value }));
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
      {/* Controls - hidden when printing */}
      <Box sx={{ mb: 3, '@media print': { display: 'none' } }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
          <Typography variant="h4" component="h1">
            Bale Labels
          </Typography>
          <Box display="flex" gap={2}>
            <Button
              variant="outlined"
              startIcon={<RefreshIcon />}
              onClick={loadBales}
            >
              Refresh
            </Button>
            <Button
              variant="contained"
              startIcon={<PrintIcon />}
              onClick={handlePrint}
              disabled={bales.length === 0}
            >
              Print Labels
            </Button>
          </Box>
        </Box>

        <Paper sx={{ p: 2, mb: 2 }}>
          <Typography variant="h6" gutterBottom>
            Filters
          </Typography>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6} md={3}>
              <FormControl fullWidth size="small">
                <InputLabel>Container</InputLabel>
                <Select
                  value={filters.container_id}
                  label="Container"
                  onChange={(e) => handleFilterChange('container_id', e.target.value)}
                >
                  <MenuItem value="">All Containers</MenuItem>
                  {containers.map((container) => (
                    <MenuItem key={container.id} value={container.id}>
                      {container.container_code}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <FormControl fullWidth size="small">
                <InputLabel>Status</InputLabel>
                <Select
                  value={filters.status}
                  label="Status"
                  onChange={(e) => handleFilterChange('status', e.target.value)}
                >
                  <MenuItem value="">All Statuses</MenuItem>
                  <MenuItem value="in_transit">In Transit</MenuItem>
                  <MenuItem value="in_stock">In Stock</MenuItem>
                  <MenuItem value="reserved">Reserved</MenuItem>
                  <MenuItem value="sold">Sold</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <FormControl fullWidth size="small">
                <InputLabel>SKU</InputLabel>
                <Select
                  value={filters.sku_id}
                  label="SKU"
                  onChange={(e) => handleFilterChange('sku_id', e.target.value)}
                >
                  <MenuItem value="">All SKUs</MenuItem>
                  {skus.map((sku) => (
                    <MenuItem key={sku.id} value={sku.id}>
                      {sku.sku_code} - {sku.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <TextField
                fullWidth
                size="small"
                label="Warehouse ID"
                value={filters.warehouse_id}
                onChange={(e) => handleFilterChange('warehouse_id', e.target.value)}
              />
            </Grid>
          </Grid>
        </Paper>

        {bales.length === 0 && (
          <Alert severity="info">
            No bales found matching the selected filters.
          </Alert>
        )}
      </Box>

      {/* Labels - visible when printing */}
      <Box
        className="bale-labels-container"
        sx={{
          '@media print': {
            display: 'block',
          },
        }}
      >
        <Grid container spacing={2}>
          {bales.map((bale) => (
            <Grid item xs={12} sm={6} md={4} key={bale.id}>
              <Paper
                className="bale-label"
                sx={{
                  p: 2,
                  border: '1px solid #ccc',
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  '@media print': {
                    pageBreakInside: 'avoid',
                    border: '1px solid #000',
                    minHeight: '200px',
                  },
                }}
              >
                {/* Company/Header */}
                <Typography variant="h6" align="center" gutterBottom>
                  254 Thrift Avenue
                </Typography>

                {/* Bale Code - Large and Bold */}
                <Typography variant="h5" fontWeight="bold" gutterBottom>
                  {bale.bale_code}
                </Typography>

                {/* Barcode */}
                <Box sx={{ my: 1, display: 'flex', justifyContent: 'center' }}>
                  <Barcode
                    value={bale.bale_code}
                    format="CODE128"
                    width={2}
                    height={50}
                    displayValue={true}
                    fontSize={12}
                  />
                </Box>

                {/* Details */}
                <Box sx={{ width: '100%', mt: 1 }}>
                  <Typography variant="body2">
                    <strong>SKU:</strong> {bale.skus?.sku_code || 'N/A'}
                  </Typography>
                  <Typography variant="body2">
                    <strong>Name:</strong> {bale.skus?.name || 'N/A'}
                  </Typography>
                  {bale.grade && (
                    <Typography variant="body2">
                      <strong>Grade:</strong> {bale.grade}
                    </Typography>
                  )}
                  {bale.warehouses?.name && (
                    <Typography variant="body2">
                      <strong>Warehouse:</strong> {bale.warehouses.name}
                    </Typography>
                  )}
                  {bale.containers?.container_code && (
                    <Typography variant="body2">
                      <strong>Container:</strong> {bale.containers.container_code}
                    </Typography>
                  )}
                  {bale.bale_weight_kg && (
                    <Typography variant="body2">
                      <strong>Weight:</strong> {bale.bale_weight_kg} kg
                    </Typography>
                  )}
                  <Typography variant="body2">
                    <strong>Status:</strong> {bale.status}
                  </Typography>
                </Box>
              </Paper>
            </Grid>
          ))}
        </Grid>
      </Box>
    </Box>
  );
};

export default BaleLabelsPage;

