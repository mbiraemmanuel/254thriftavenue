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
  Checkbox,
  FormControlLabel,
  Chip,
} from '@mui/material';
import {
  Print as PrintIcon,
  Refresh as RefreshIcon,
  Visibility as PreviewIcon,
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
  const [selectedBales, setSelectedBales] = useState<Set<string>>(new Set());
  const [selectAll, setSelectAll] = useState(false);
  const [printPreview, setPrintPreview] = useState(false);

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
    // If specific bales are selected, filter them
    const balesToPrint = selectedBales.size > 0
      ? bales.filter(bale => selectedBales.has(bale.id))
      : bales;

    if (balesToPrint.length === 0) {
      toast.error('No bales selected for printing');
      return;
    }

    // Store bales to print in a temporary state for print view
    setPrintPreview(true);
    
    // Use setTimeout to ensure state update completes before print
    setTimeout(() => {
      window.print();
      // Reset after print dialog closes
      setTimeout(() => {
        setPrintPreview(false);
      }, 1000);
    }, 100);
  };

  const handleFilterChange = (field: string, value: string) => {
    setFilters(prev => ({ ...prev, [field]: value }));
    // Clear selections when filters change
    setSelectedBales(new Set());
    setSelectAll(false);
  };

  const handleSelectBale = (baleId: string) => {
    const newSelected = new Set(selectedBales);
    if (newSelected.has(baleId)) {
      newSelected.delete(baleId);
    } else {
      newSelected.add(baleId);
    }
    setSelectedBales(newSelected);
    setSelectAll(newSelected.size === bales.length && bales.length > 0);
  };

  const handleSelectAll = () => {
    if (selectAll) {
      setSelectedBales(new Set());
      setSelectAll(false);
    } else {
      setSelectedBales(new Set(bales.map(b => b.id)));
      setSelectAll(true);
    }
  };

  const handlePrintContainerLot = async (containerId: string) => {
    try {
      // Get all bales for this container
      const response = await apiClient.get(`/api/bales?container_id=${containerId}`);
      const containerBales = response.data.data || [];
      
      if (containerBales.length === 0) {
        toast.error('No bales found for this container');
        return;
      }

      // Set filters to show only this container's bales
      setFilters(prev => ({ ...prev, container_id: containerId }));
      setSelectedBales(new Set(containerBales.map((b: Bale) => b.id)));
      setSelectAll(true);
      
      toast.success(`Selected ${containerBales.length} bales from container for printing`);
    } catch (error: any) {
      console.error('Error loading container bales:', error);
      toast.error('Failed to load container bales');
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
              variant="outlined"
              startIcon={<PreviewIcon />}
              onClick={() => setPrintPreview(!printPreview)}
              disabled={bales.length === 0}
            >
              {printPreview ? 'Hide Preview' : 'Print Preview'}
            </Button>
            <Button
              variant="contained"
              startIcon={<PrintIcon />}
              onClick={handlePrint}
              disabled={bales.length === 0 || (selectedBales.size > 0 && selectedBales.size === 0)}
            >
              Print {selectedBales.size > 0 ? `(${selectedBales.size})` : `(${bales.length})`}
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

        {bales.length > 0 && (
          <Paper sx={{ p: 2, mb: 2 }}>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={selectAll}
                    onChange={handleSelectAll}
                  />
                }
                label={`Select All (${bales.length} bales)`}
              />
              <Chip
                label={`${selectedBales.size} selected`}
                color="primary"
                variant={selectedBales.size > 0 ? 'filled' : 'outlined'}
              />
            </Box>
            <Box display="flex" gap={1} flexWrap="wrap">
              {containers.map(container => (
                <Button
                  key={container.id}
                  size="small"
                  variant="outlined"
                  onClick={() => handlePrintContainerLot(container.id)}
                >
                  Print {container.container_code}
                </Button>
              ))}
            </Box>
          </Paper>
        )}
      </Box>

      {/* Labels - visible when printing or in preview */}
      <Box
        className="bale-labels-container"
        sx={{
          display: printPreview ? 'block' : 'none',
          '@media print': {
            display: 'block',
          },
        }}
      >
        <Grid container spacing={2}>
          {(selectedBales.size > 0
            ? bales.filter(bale => selectedBales.has(bale.id))
            : bales
          ).map((bale) => (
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
                  position: 'relative',
                  '@media print': {
                    pageBreakInside: 'avoid',
                    border: '1px solid #000',
                    minHeight: '200px',
                    width: '100%',
                  },
                }}
              >
                {!printPreview && (
                  <Checkbox
                    checked={selectedBales.has(bale.id)}
                    onChange={() => handleSelectBale(bale.id)}
                    sx={{
                      position: 'absolute',
                      top: 8,
                      right: 8,
                      '@media print': { display: 'none' },
                    }}
                  />
                )}
                {/* Company/Header */}
                <Typography variant="h6" align="center" gutterBottom>
                  254 Thrift Avenue
                </Typography>

                {/* Bale Code - Large and Bold */}
                <Typography variant="h5" fontWeight="bold" gutterBottom>
                  {bale.bale_code}
                </Typography>

                {/* Barcode - Code 128 format for maximum scanner compatibility */}
                <Box 
                  sx={{ 
                    my: 1, 
                    display: 'flex', 
                    justifyContent: 'center',
                    '@media print': {
                      my: 0.5,
                    },
                  }}
                >
                  <Barcode
                    value={bale.bale_code}
                    format="CODE128"
                    width={2}
                    height={60}
                    displayValue={true}
                    fontSize={14}
                    fontOptions="bold"
                    font="monospace"
                    textMargin={4}
                    margin={10}
                  />
                </Box>

                {/* Details - Optimized for label size */}
                <Box 
                  sx={{ 
                    width: '100%', 
                    mt: 1,
                    fontSize: '0.75rem',
                    '@media print': {
                      fontSize: '10pt',
                    },
                  }}
                >
                  <Typography variant="body2" sx={{ fontWeight: 'bold', mb: 0.5 }}>
                    {bale.skus?.sku_code || 'N/A'} - {bale.skus?.name || 'N/A'}
                  </Typography>
                  {bale.grade && (
                    <Typography variant="body2" sx={{ mb: 0.25 }}>
                      Grade: {bale.grade}
                    </Typography>
                  )}
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 0.5, mt: 0.5 }}>
                    {bale.warehouses?.name && (
                      <Typography variant="caption">
                        WH: {bale.warehouses.name}
                      </Typography>
                    )}
                    {bale.containers?.container_code && (
                      <Typography variant="caption">
                        CNTR: {bale.containers.container_code}
                      </Typography>
                    )}
                    {bale.bale_weight_kg && (
                      <Typography variant="caption">
                        Wt: {bale.bale_weight_kg}kg
                      </Typography>
                    )}
                  </Box>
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

