import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  CircularProgress,
  Card,
  CardContent,
  Grid,
  Chip,
  LinearProgress,
  Alert,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  Tab,
  TextField,
  Checkbox,
  FormControlLabel,
} from '@mui/material';
import {
  CheckCircle as CheckCircleIcon,
  Print as PrintIcon,
  Refresh as RefreshIcon,
  Visibility as PreviewIcon,
} from '@mui/icons-material';
import { useLocation, useNavigate } from 'react-router-dom';
import Barcode from 'react-barcode';
import '../../styles/bale-labels-print.css';
import apiClient from '../../services/apiClient';
import ScanInput from '../../components/ScanInput';
import { Shipment, ShipmentLine } from '../../types/shipment';
import { SKU } from '../../types/sku';
import { Bale } from '../../types/bale';
import { Container } from '../../types/container';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';

interface ReceivingStatus {
  shipment: Shipment;
  shipment_lines: Array<{
    id: string;
    sku_id: string;
    planned_quantity: number;
    received_count: number;
    remaining: number;
    progress_percent: number;
    skus?: SKU;
  }>;
  summary: {
    total_planned: number;
    total_received: number;
    total_remaining: number;
    progress_percent: number;
  };
}

const ReceivingPage: React.FC = () => {
  const { profile } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  
  // Get current tab from URL query params, default to 'receive'
  const currentTab = new URLSearchParams(location.search).get('tab') || 'receive';
  
  // Receiving tab state
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [selectedShipmentId, setSelectedShipmentId] = useState<string>('');
  const [receivingStatus, setReceivingStatus] = useState<ReceivingStatus | null>(null);
  const [skus, setSkus] = useState<SKU[]>([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [lastScanned, setLastScanned] = useState<string | null>(null);
  
  // Bale Labels tab state
  const [bales, setBales] = useState<Bale[]>([]);
  const [containers, setContainers] = useState<Container[]>([]);
  const [baleLabelsLoading, setBaleLabelsLoading] = useState(true);
  const [filters, setFilters] = useState({
    container_id: '',
    warehouse_id: '',
    status: '',
    sku_id: '',
  });
  const [selectedBales, setSelectedBales] = useState<Set<string>>(new Set());
  const [selectAll, setSelectAll] = useState(false);
  const [printPreview, setPrintPreview] = useState(false);
  
  const handleTabChange = (_event: React.SyntheticEvent, newValue: string) => {
    navigate(`/receiving?tab=${newValue}`);
  };

  useEffect(() => {
    if (currentTab === 'receive') {
      loadShipments();
      loadSKUs();
    } else if (currentTab === 'labels') {
      loadContainers();
      loadSKUs();
      loadBales();
    }
  }, [currentTab]);

  useEffect(() => {
    if (selectedShipmentId && currentTab === 'receive') {
      loadReceivingStatus();
      // Poll for updates every 2 seconds while receiving
      const interval = setInterval(() => {
        if (scanning) {
          loadReceivingStatus();
        }
      }, 2000);
      return () => clearInterval(interval);
    }
  }, [selectedShipmentId, scanning, currentTab]);

  useEffect(() => {
    if (currentTab === 'labels') {
      loadBales();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, currentTab]);

  const loadShipments = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/api/shipments?direction=inbound');
      // Filter to only show shipments that are in receiving, planned, or in_transit status
      const filtered = (response.data.data || []).filter(
        (s: Shipment) => s.status === 'receiving' || s.status === 'planned' || s.status === 'in_transit'
      );
      setShipments(filtered);
    } catch (error: any) {
      console.error('Error loading shipments:', error);
      toast.error('Failed to load shipments');
    } finally {
      setLoading(false);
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

  const loadReceivingStatus = async () => {
    if (!selectedShipmentId) return;
    try {
      const response = await apiClient.get(`/api/shipments/${selectedShipmentId}`);
      const shipment = response.data.data;
      
      if (shipment && shipment.shipment_lines) {
        const lines = shipment.shipment_lines.map((line: ShipmentLine) => {
          const planned = line.planned_quantity || line.quantity;
          const received = line.received_count || 0;
          const remaining = Math.max(0, planned - received);
          const progress = planned > 0 ? (received / planned) * 100 : 0;
          
          return {
            id: line.id,
            sku_id: line.sku_id,
            planned_quantity: planned,
            received_count: received,
            remaining,
            progress_percent: progress,
            skus: line.skus,
          };
        });
        
        const totalPlanned = lines.reduce((sum: number, line: any) => sum + line.planned_quantity, 0);
        const totalReceived = lines.reduce((sum: number, line: any) => sum + line.received_count, 0);
        const totalRemaining = totalPlanned - totalReceived;
        const overallProgress = totalPlanned > 0 ? (totalReceived / totalPlanned) * 100 : 0;
        
        setReceivingStatus({
          shipment,
          shipment_lines: lines,
          summary: {
            total_planned: totalPlanned,
            total_received: totalReceived,
            total_remaining: totalRemaining,
            progress_percent: overallProgress,
          },
        });
      }
    } catch (error: any) {
      console.error('Error loading receiving status:', error);
      toast.error('Failed to load receiving status');
    }
  };

  const handleScan = async (barcode: string) => {
    if (!selectedShipmentId) {
      toast.error('Please select a shipment first');
      return;
    }

    if (!profile?.default_warehouse_id) {
      toast.error('No default warehouse set for your profile');
      return;
    }

    setScanning(true);
    setLastScanned(barcode);

    try {
      // First, find the bale
      const baleResponse = await apiClient.get(`/api/bales?bale_code=${barcode}`);
      const bales = baleResponse.data.data || [];
      
      if (bales.length === 0) {
        toast.error('Bale not found');
        return;
      }
      
      const bale = bales[0];
      
      // Find the matching shipment line for this SKU
      if (!receivingStatus) {
        await loadReceivingStatus();
        return;
      }
      
      const matchingLine = receivingStatus.shipment_lines.find(
        (line) => line.sku_id === bale.sku_id && line.remaining > 0
      );
      
      if (!matchingLine) {
        toast.error('No matching shipment line found or all bales already received for this SKU');
        return;
      }
      
      // Link bale to shipment and update received_count
      await apiClient.patch(`/api/bales/${bale.id}`, {
        shipment_id: selectedShipmentId,
        shipment_line_id: matchingLine.id,
        deal_line_id: bale.deal_line_id || null,
        status: 'in_stock',
        warehouse_id: profile.default_warehouse_id,
      });
      
      // Update shipment line received_count
      await apiClient.patch(`/api/shipments/${selectedShipmentId}/lines/${matchingLine.id}`, {
        received_count: matchingLine.received_count + 1,
        bale_id: bale.id,
      });
      
      // Update shipment status to 'receiving' if it's still 'planned' or 'in_transit'
      if (receivingStatus.shipment.status === 'planned' || receivingStatus.shipment.status === 'in_transit') {
        await apiClient.patch(`/api/shipments/${selectedShipmentId}`, {
          status: 'receiving',
        });
      }
      
      toast.success('Bale received successfully!');
      
      // Reload status
      await loadReceivingStatus();
    } catch (error: any) {
      console.error('Error scanning bale:', error);
      toast.error(error.response?.data?.error?.message || 'Failed to scan bale');
    } finally {
      setScanning(false);
    }
  };

  const handleShipmentChange = (shipmentId: string) => {
    setSelectedShipmentId(shipmentId);
    setReceivingStatus(null);
    if (shipmentId) {
      loadReceivingStatus();
    }
  };

  // Bale Labels functions
  const loadContainers = async () => {
    try {
      const response = await apiClient.get('/api/containers');
      setContainers(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading containers:', error);
    }
  };

  const loadBales = async () => {
    try {
      setBaleLabelsLoading(true);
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
      setBaleLabelsLoading(false);
    }
  };

  const handlePrint = () => {
    const balesToPrint = selectedBales.size > 0
      ? bales.filter(bale => selectedBales.has(bale.id))
      : bales;

    if (balesToPrint.length === 0) {
      toast.error('No bales selected for printing');
      return;
    }

    setPrintPreview(true);
    
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        setPrintPreview(false);
      }, 1000);
    }, 100);
  };

  const handleFilterChange = (field: string, value: string) => {
    setFilters(prev => ({ ...prev, [field]: value }));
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
      const response = await apiClient.get(`/api/bales?container_id=${containerId}`);
      const containerBales = response.data.data || [];
      
      if (containerBales.length === 0) {
        toast.error('No bales found for this container');
        return;
      }

      setFilters(prev => ({ ...prev, container_id: containerId }));
      setSelectedBales(new Set(containerBales.map((b: Bale) => b.id)));
      setSelectAll(true);
      
      toast.success(`Selected ${containerBales.length} bales from container for printing`);
    } catch (error: any) {
      console.error('Error loading container bales:', error);
      toast.error('Failed to load container bales');
    }
  };

  const selectedShipment = shipments.find(s => s.id === selectedShipmentId);

  const renderReceiveShipmentTab = () => {
    if (loading) {
      return (
        <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
          <CircularProgress />
        </Box>
      );
    }

    return (
      <Box>

      <Grid container spacing={3}>
        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <FormControl fullWidth sx={{ mb: 2 }}>
                <InputLabel>Select Shipment</InputLabel>
                <Select
                  value={selectedShipmentId}
                  onChange={(e) => handleShipmentChange(e.target.value)}
                  label="Select Shipment"
                >
                  <MenuItem value="">None</MenuItem>
                  {shipments.map((shipment) => (
                    <MenuItem key={shipment.id} value={shipment.id}>
                      {shipment.display_number || shipment.shipment_number} - {shipment.status}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              {selectedShipment && (
                <Box>
                  <Typography variant="body2" color="text.secondary">
                    <strong>Status:</strong> {selectedShipment.status}
                  </Typography>
                  {selectedShipment.companies && (
                    <Typography variant="body2" color="text.secondary">
                      <strong>Company:</strong> {selectedShipment.companies.name}
                    </Typography>
                  )}
                  {selectedShipment.arrival_date && (
                    <Typography variant="body2" color="text.secondary">
                      <strong>Arrival Date:</strong> {new Date(selectedShipment.arrival_date).toLocaleDateString()}
                    </Typography>
                  )}
                </Box>
              )}
            </CardContent>
          </Card>

          {selectedShipmentId && (
            <Card sx={{ mt: 2 }}>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Scan Bale
                </Typography>
                <ScanInput
                  onScan={handleScan}
                  disabled={!selectedShipmentId || scanning}
                  placeholder="Scan barcode..."
                />
                {lastScanned && (
                  <Alert severity="info" sx={{ mt: 2 }}>
                    Last scanned: <strong>{lastScanned}</strong>
                  </Alert>
                )}
              </CardContent>
            </Card>
          )}
        </Grid>

        <Grid item xs={12} md={8}>
          {receivingStatus ? (
            <Box>
              <Card sx={{ mb: 2 }}>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Receiving Progress
                  </Typography>
                  <Box sx={{ mb: 2 }}>
                    <Box display="flex" justifyContent="space-between" mb={1}>
                      <Typography variant="body2">
                        {receivingStatus.summary.total_received} / {receivingStatus.summary.total_planned} bales
                      </Typography>
                      <Typography variant="body2" fontWeight="bold">
                        {receivingStatus.summary.progress_percent.toFixed(1)}%
                      </Typography>
                    </Box>
                    <LinearProgress
                      variant="determinate"
                      value={receivingStatus.summary.progress_percent}
                      sx={{ height: 10, borderRadius: 5 }}
                    />
                  </Box>
                  <Box display="flex" gap={2}>
                    <Chip
                      label={`Remaining: ${receivingStatus.summary.total_remaining}`}
                      color={receivingStatus.summary.total_remaining > 0 ? 'warning' : 'success'}
                    />
                    {receivingStatus.summary.total_remaining === 0 && (
                      <Chip
                        icon={<CheckCircleIcon />}
                        label="Complete"
                        color="success"
                      />
                    )}
                  </Box>
                </CardContent>
              </Card>

              <TableContainer component={Paper}>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>SKU</TableCell>
                      <TableCell>Planned</TableCell>
                      <TableCell>Received</TableCell>
                      <TableCell>Remaining</TableCell>
                      <TableCell>Progress</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {receivingStatus.shipment_lines.map((line) => {
                      const sku = line.skus || skus.find(s => s.id === line.sku_id);
                      return (
                        <TableRow key={line.id}>
                          <TableCell>
                            {sku ? `${sku.sku_code} - ${sku.name}` : 'Unknown SKU'}
                          </TableCell>
                          <TableCell>{line.planned_quantity}</TableCell>
                          <TableCell>
                            <Chip
                              label={line.received_count}
                              color={line.received_count === line.planned_quantity ? 'success' : 'default'}
                              size="small"
                            />
                          </TableCell>
                          <TableCell>
                            {line.remaining > 0 ? (
                              <Chip label={line.remaining} color="warning" size="small" />
                            ) : (
                              <Chip label="0" color="success" size="small" />
                            )}
                          </TableCell>
                          <TableCell>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <Box sx={{ width: 100, height: 8, backgroundColor: 'grey.300', borderRadius: 1, overflow: 'hidden' }}>
                                <Box
                                  sx={{
                                    width: `${Math.min(line.progress_percent, 100)}%`,
                                    height: '100%',
                                    backgroundColor: line.progress_percent >= 100 ? 'success.main' : 'primary.main',
                                  }}
                                />
                              </Box>
                              <Typography variant="caption">
                                {line.progress_percent.toFixed(0)}%
                              </Typography>
                            </Box>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
          ) : selectedShipmentId ? (
            <Box display="flex" justifyContent="center" alignItems="center" minHeight="200px">
              <CircularProgress />
            </Box>
          ) : (
            <Alert severity="info">
              Please select a shipment to begin receiving
            </Alert>
          )}
        </Grid>
      </Grid>
      </Box>
    );
  };

  const renderBaleLabelsTab = () => {
    if (baleLabelsLoading) {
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
          <Box display="flex" justifyContent="flex-end" alignItems="center" mb={2}>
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
                  <Typography variant="h6" align="center" gutterBottom>
                    BaleStream
                  </Typography>
                  <Typography variant="h5" fontWeight="bold" gutterBottom>
                    {bale.bale_code}
                  </Typography>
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

  return (
    <Box>
      <Typography variant="h4" component="h1" gutterBottom>
        Receiving
      </Typography>
      
      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
        <Tabs value={currentTab} onChange={handleTabChange}>
          <Tab label="Receive Shipment" value="receive" />
          <Tab label="Bale Labels" value="labels" />
        </Tabs>
      </Box>

      {currentTab === 'receive' && renderReceiveShipmentTab()}
      {currentTab === 'labels' && renderBaleLabelsTab()}
    </Box>
  );
};

export default ReceivingPage;
