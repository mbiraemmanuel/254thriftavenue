import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Box,
  Button,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  IconButton,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  CircularProgress,
  FormControl,
  InputLabel,
  Select,
  Grid,
  Tabs,
  Tab,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Visibility as ViewIcon,
} from '@mui/icons-material';
import apiClient from '../../services/apiClient';
import { useAuth } from '../../contexts/AuthContext';
import {
  Shipment,
  ShipmentLine,
  CreateShipmentRequest,
  UpdateShipmentRequest,
  CreateShipmentLineRequest,
  SHIPMENT_DIRECTIONS,
  SHIPMENT_STATUSES,
} from '../../types/shipment';
import { Company } from '../../types/company';
import { SKU } from '../../types/sku';
import { Deal } from '../../types/deal';
import { exportToCSV, exportToExcel } from '../../utils/export';
import toast from 'react-hot-toast';

const ShipmentsPage: React.FC = () => {
  const { profile } = useAuth();
  const [searchParams] = useSearchParams();
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [skus, setSkus] = useState<SKU[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [bales, setBales] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [openShipmentDialog, setOpenShipmentDialog] = useState(false);
  const [openShipmentLineDialog, setOpenShipmentLineDialog] = useState(false);
  const [editingShipment, setEditingShipment] = useState<Shipment | null>(null);
  const [selectedShipment, setSelectedShipment] = useState<Shipment | null>(null);
  const [editingShipmentLine, setEditingShipmentLine] = useState<ShipmentLine | null>(null);
  const [tabValue, setTabValue] = useState(0);
  
  // Get direction from URL params, default to empty (show all)
  const urlDirection = searchParams.get('direction') || '';
  const [filters, setFilters] = useState({
    direction: urlDirection,
    status: '',
    company_id: '',
    warehouse_id: '',
  });

  const [shipmentFormData, setShipmentFormData] = useState<any>({
    company_id: '',
    warehouse_id: '',
    direction: urlDirection || 'inbound',
    status: 'planned',
    planned_ship_date: '',
    actual_ship_date: '',
    arrival_date: '',
    reference_code: '',
    notes: '',
    freight_cost_amount: undefined,
    freight_cost_currency: '',
    duty_cost_amount: undefined,
    duty_cost_currency: '',
    clearing_cost_amount: undefined,
    clearing_cost_currency: '',
    port_fees_amount: undefined,
    port_fees_currency: '',
    local_transport_cost_amount: undefined,
    local_transport_cost_currency: '',
    shipping_address: '',
    shipping_city: '',
    shipping_country: '',
    shipping_postal_code: '',
  });

  const [shipmentLineFormData, setShipmentLineFormData] = useState<CreateShipmentLineRequest>({
    sku_id: '',
    bale_id: '',
    quantity: 1,
  });

  const canEdit = profile?.role === 'Administrator' || profile?.role === 'Manager' || profile?.role === 'Warehouse Staff';

  useEffect(() => {
    loadCompanies();
    loadDeals();
    loadSKUs();
    loadWarehouses();
  }, []);

  useEffect(() => {
    loadShipments();
  }, [filters]);

  const loadCompanies = async () => {
    try {
      const response = await apiClient.get('/api/companies');
      setCompanies(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading companies:', error);
    }
  };

  const loadDeals = async () => {
    try {
      const response = await apiClient.get('/api/deals');
      setDeals(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading deals:', error);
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

  const loadWarehouses = async () => {
    try {
      const response = await apiClient.get('/api/warehouses');
      setWarehouses(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading warehouses:', error);
    }
  };

  const loadBales = async (warehouseId?: string) => {
    try {
      const params = new URLSearchParams();
      params.append('status', 'in_stock');
      if (warehouseId) params.append('warehouse_id', warehouseId);
      const response = await apiClient.get(`/api/inventory/bales?${params.toString()}`);
      setBales(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading bales:', error);
    }
  };

  const loadShipments = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (filters.direction) params.append('direction', filters.direction);
      if (filters.status) params.append('status', filters.status);
      if (filters.company_id) params.append('company_id', filters.company_id);
      if (filters.warehouse_id) params.append('warehouse_id', filters.warehouse_id);

      const response = await apiClient.get(`/api/shipments?${params.toString()}`);
      setShipments(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading shipments:', error);
      toast.error('Failed to load shipments');
    } finally {
      setLoading(false);
    }
  };

  const loadShipmentDetails = async (shipmentId: string) => {
    try {
      const response = await apiClient.get(`/api/shipments/${shipmentId}`);
      return response.data.data;
    } catch (error: any) {
      console.error('Error loading shipment details:', error);
      toast.error('Failed to load shipment details');
      return null;
    }
  };

  const handleOpenShipmentDialog = async (shipment?: Shipment) => {
    if (shipment) {
      const fullShipment = await loadShipmentDetails(shipment.id);
      setEditingShipment(fullShipment || shipment);
      setShipmentFormData({
        deal_id: shipment.deal_id || '',
        company_id: shipment.company_id,
        warehouse_id: shipment.warehouse_id || '',
        direction: shipment.direction,
        status: shipment.status,
        planned_ship_date: shipment.planned_ship_date || '',
        actual_ship_date: shipment.actual_ship_date || '',
        arrival_date: shipment.arrival_date || '',
        reference_code: shipment.reference_code || '',
        notes: shipment.notes || '',
      });
    } else {
      setEditingShipment(null);
      setShipmentFormData({
        company_id: '',
        warehouse_id: '',
        direction: 'inbound',
        status: 'planned',
        planned_ship_date: '',
        actual_ship_date: '',
        arrival_date: '',
        reference_code: '',
        notes: '',
      });
    }
    setOpenShipmentDialog(true);
  };

  const handleCloseShipmentDialog = () => {
    setOpenShipmentDialog(false);
    setEditingShipment(null);
  };

  const handleSubmitShipment = async () => {
    try {
      if (editingShipment) {
        await apiClient.patch(`/api/shipments/${editingShipment.id}`, shipmentFormData);
        toast.success('Shipment updated successfully');
      } else {
        await apiClient.post('/api/shipments', shipmentFormData);
        toast.success('Shipment created successfully');
      }
      handleCloseShipmentDialog();
      loadShipments();
    } catch (error: any) {
      console.error('Error saving shipment:', error);
      toast.error(error.response?.data?.error || 'Failed to save shipment');
    }
  };

  const handleDeleteShipment = async (shipment: Shipment) => {
    if (!window.confirm(`Are you sure you want to delete shipment ${shipment.shipment_number}?`)) {
      return;
    }

    try {
      await apiClient.delete(`/api/shipments/${shipment.id}`);
      toast.success('Shipment deleted successfully');
      loadShipments();
    } catch (error: any) {
      console.error('Error deleting shipment:', error);
      toast.error(error.response?.data?.error || 'Failed to delete shipment');
    }
  };

  const handleViewShipment = async (shipment: Shipment) => {
    const fullShipment = await loadShipmentDetails(shipment.id);
    if (fullShipment) {
      setSelectedShipment(fullShipment);
      setTabValue(0);
      if (fullShipment.warehouse_id) {
        loadBales(fullShipment.warehouse_id);
      }
    }
  };

  const handleOpenShipmentLineDialog = (shipmentLine?: ShipmentLine) => {
    if (shipmentLine) {
      setEditingShipmentLine(shipmentLine);
      setShipmentLineFormData({
        sku_id: shipmentLine.sku_id,
        bale_id: shipmentLine.bale_id || '',
        quantity: shipmentLine.quantity,
      });
    } else {
      setEditingShipmentLine(null);
      setShipmentLineFormData({
        sku_id: '',
        bale_id: '',
        quantity: 1,
      });
    }
    setOpenShipmentLineDialog(true);
  };

  const handleCloseShipmentLineDialog = () => {
    setOpenShipmentLineDialog(false);
    setEditingShipmentLine(null);
  };

  const handleSubmitShipmentLine = async () => {
    if (!selectedShipment) return;

    try {
      if (editingShipmentLine) {
        await apiClient.patch(
          `/api/shipments/${selectedShipment.id}/lines/${editingShipmentLine.id}`,
          shipmentLineFormData
        );
        toast.success('Shipment line updated successfully');
      } else {
        await apiClient.post(`/api/shipments/${selectedShipment.id}/lines`, shipmentLineFormData);
        toast.success('Shipment line added successfully');
      }
      handleCloseShipmentLineDialog();
      const updatedShipment = await loadShipmentDetails(selectedShipment.id);
      if (updatedShipment) {
        setSelectedShipment(updatedShipment);
      }
    } catch (error: any) {
      console.error('Error saving shipment line:', error);
      toast.error(error.response?.data?.error || 'Failed to save shipment line');
    }
  };

  const handleDeleteShipmentLine = async (shipmentLine: ShipmentLine) => {
    if (!selectedShipment) return;
    if (!window.confirm(`Are you sure you want to delete this shipment line?`)) {
      return;
    }

    try {
      await apiClient.delete(`/api/shipments/${selectedShipment.id}/lines/${shipmentLine.id}`);
      toast.success('Shipment line deleted successfully');
      const updatedShipment = await loadShipmentDetails(selectedShipment.id);
      if (updatedShipment) {
        setSelectedShipment(updatedShipment);
      }
    } catch (error: any) {
      console.error('Error deleting shipment line:', error);
      toast.error(error.response?.data?.error || 'Failed to delete shipment line');
    }
  };

  const handleExportCSV = () => {
    const headers = ['Shipment Number', 'Company', 'Direction', 'Status', 'Planned Ship Date', 'Arrival Date'];
    const rows = shipments.map(shipment => [
      shipment.shipment_number,
      shipment.companies?.name || 'N/A',
      shipment.direction,
      shipment.status,
      shipment.planned_ship_date || 'N/A',
      shipment.arrival_date || 'N/A',
    ]);
    exportToCSV(headers, rows, 'shipments');
  };

  const handleExportExcel = () => {
    const headers = ['Shipment Number', 'Company', 'Direction', 'Status', 'Planned Ship Date', 'Arrival Date'];
    const rows = shipments.map(shipment => [
      shipment.shipment_number,
      shipment.companies?.name || 'N/A',
      shipment.direction,
      shipment.status,
      shipment.planned_ship_date || 'N/A',
      shipment.arrival_date || 'N/A',
    ]);
    exportToExcel(headers, rows, 'shipments');
  };

  const formatDate = (dateString: string | null | undefined) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  if (selectedShipment) {
    return (
      <Box>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
          <Box>
            <Typography variant="h4" component="h1">
              {selectedShipment.shipment_number}
            </Typography>
            <Typography variant="subtitle1" color="text.secondary">
              {selectedShipment.companies?.name || 'N/A'}
            </Typography>
          </Box>
          <Box>
            <Button
              variant="outlined"
              onClick={() => setSelectedShipment(null)}
              sx={{ mr: 1 }}
            >
              Back to List
            </Button>
            {canEdit && (
              <Button
                variant="contained"
                startIcon={<EditIcon />}
                onClick={() => {
                  setSelectedShipment(null);
                  handleOpenShipmentDialog(selectedShipment);
                }}
              >
                Edit Shipment
              </Button>
            )}
          </Box>
        </Box>

        <Paper sx={{ p: 3, mb: 3 }}>
          <Grid container spacing={2}>
            <Grid item xs={12} md={6}>
              <Typography variant="subtitle2" color="text.secondary">Direction</Typography>
              <Chip
                label={SHIPMENT_DIRECTIONS.find(d => d.value === selectedShipment.direction)?.label || selectedShipment.direction}
                size="small"
                color={selectedShipment.direction === 'inbound' ? 'primary' : 'success'}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <Typography variant="subtitle2" color="text.secondary">Status</Typography>
              <Chip
                label={SHIPMENT_STATUSES.find(s => s.value === selectedShipment.status)?.label || selectedShipment.status}
                size="small"
                color={
                  selectedShipment.status === 'delivered' ? 'success' :
                  selectedShipment.status === 'cancelled' ? 'error' :
                  'default'
                }
              />
            </Grid>
            {selectedShipment.warehouses && (
              <Grid item xs={12} md={6}>
                <Typography variant="subtitle2" color="text.secondary">Warehouse</Typography>
                <Typography variant="body1">{selectedShipment.warehouses.name}</Typography>
              </Grid>
            )}
            {selectedShipment.planned_ship_date && (
              <Grid item xs={12} md={6}>
                <Typography variant="subtitle2" color="text.secondary">Planned Ship Date</Typography>
                <Typography variant="body1">{formatDate(selectedShipment.planned_ship_date)}</Typography>
              </Grid>
            )}
            {selectedShipment.arrival_date && (
              <Grid item xs={12} md={6}>
                <Typography variant="subtitle2" color="text.secondary">Arrival Date</Typography>
                <Typography variant="body1">{formatDate(selectedShipment.arrival_date)}</Typography>
              </Grid>
            )}
            {selectedShipment.notes && (
              <Grid item xs={12}>
                <Typography variant="subtitle2" color="text.secondary">Notes</Typography>
                <Typography variant="body1">{selectedShipment.notes}</Typography>
              </Grid>
            )}
          </Grid>
        </Paper>

        <Paper>
          <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
            <Tabs value={tabValue} onChange={(_, newValue) => setTabValue(newValue)}>
              <Tab label="Shipment Lines" />
            </Tabs>
          </Box>
          <Box sx={{ p: 3 }}>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
              <Typography variant="h6">Shipment Lines</Typography>
              {canEdit && (
                <Button
                  variant="contained"
                  startIcon={<AddIcon />}
                  onClick={() => handleOpenShipmentLineDialog()}
                >
                  Add Shipment Line
                </Button>
              )}
            </Box>
            {selectedShipment.shipment_lines && selectedShipment.shipment_lines.length > 0 ? (
              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>SKU</TableCell>
                      <TableCell>Bale</TableCell>
                      <TableCell>Quantity</TableCell>
                      {selectedShipment.direction === 'inbound' && (
                        <>
                          <TableCell>Planned Qty</TableCell>
                          <TableCell>Received</TableCell>
                          <TableCell>Progress</TableCell>
                        </>
                      )}
                      {canEdit && <TableCell>Actions</TableCell>}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {selectedShipment.shipment_lines.map((line) => (
                      <TableRow key={line.id}>
                        <TableCell>
                          {line.skus?.sku_code || 'N/A'}
                          {line.skus?.name && (
                            <Typography variant="caption" display="block" color="text.secondary">
                              {line.skus.name}
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell>{line.bales?.bale_code || 'N/A'}</TableCell>
                        <TableCell>{line.quantity}</TableCell>
                        {selectedShipment.direction === 'inbound' && (
                          <>
                            <TableCell>{line.planned_quantity || line.quantity}</TableCell>
                            <TableCell>{line.received_count || 0}</TableCell>
                            <TableCell>
                              {line.planned_quantity > 0 
                                ? `${Math.round((line.received_count / line.planned_quantity) * 100)}%`
                                : '0%'}
                            </TableCell>
                          </>
                        )}
                        {canEdit && (
                          <TableCell>
                            <IconButton
                              size="small"
                              onClick={() => handleOpenShipmentLineDialog(line)}
                            >
                              <EditIcon fontSize="small" />
                            </IconButton>
                            <IconButton
                              size="small"
                              onClick={() => handleDeleteShipmentLine(line)}
                              color="error"
                            >
                              <DeleteIcon fontSize="small" />
                            </IconButton>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            ) : (
              <Typography variant="body2" color="text.secondary">
                No shipment lines found. {canEdit && 'Add a shipment line to get started.'}
              </Typography>
            )}
          </Box>
        </Paper>

        {/*Shipment Line Dialog*/}
        <Dialog open={openShipmentLineDialog} onClose={handleCloseShipmentLineDialog} maxWidth="sm" fullWidth>
          <DialogTitle>{editingShipmentLine ? 'Edit Shipment Line' : 'Add Shipment Line'}</DialogTitle>
          <DialogContent>
            <Grid container spacing={2} sx={{ mt: 1 }}>
              <Grid item xs={12}>
                <FormControl fullWidth required>
                  <InputLabel>SKU *</InputLabel>
                  <Select
                    value={shipmentLineFormData.sku_id}
                    label="SKU *"
                    onChange={(e) => setShipmentLineFormData({ ...shipmentLineFormData, sku_id: e.target.value })}
                  >
                    {skus.map(sku => (
                      <MenuItem key={sku.id} value={sku.id}>{sku.sku_code} - {sku.name}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              {selectedShipment?.direction === 'outbound' && (
                <Grid item xs={12}>
                  <FormControl fullWidth>
                    <InputLabel>Bale</InputLabel>
                    <Select
                      value={shipmentLineFormData.bale_id}
                      label="Bale"
                      onChange={(e) => setShipmentLineFormData({ ...shipmentLineFormData, bale_id: e.target.value })}
                    >
                      <MenuItem value="">None</MenuItem>
                      {bales
                        .filter(bale => bale.sku_id === shipmentLineFormData.sku_id)
                        .map(bale => (
                          <MenuItem key={bale.id} value={bale.id}>{bale.bale_code}</MenuItem>
                        ))}
                    </Select>
                  </FormControl>
                </Grid>
              )}
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Quantity *"
                  type="number"
                  value={shipmentLineFormData.quantity}
                  onChange={(e) => setShipmentLineFormData({ ...shipmentLineFormData, quantity: parseInt(e.target.value) || 1 })}
                  required
                  inputProps={{ min: 1 }}
                />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={handleCloseShipmentLineDialog}>Cancel</Button>
            <Button
              onClick={handleSubmitShipmentLine}
              variant="contained"
              disabled={!shipmentLineFormData.sku_id || !shipmentLineFormData.quantity}
            >
              {editingShipmentLine ? 'Update' : 'Add'}
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
    );
  }

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" component="h1">
          Shipments
        </Typography>
        <Box>
          <Button
            variant="outlined"
            startIcon={<AddIcon />}
            onClick={handleExportCSV}
            sx={{ mr: 1 }}
          >
            Export CSV
          </Button>
          <Button
            variant="outlined"
            startIcon={<AddIcon />}
            onClick={handleExportExcel}
            sx={{ mr: 1 }}
          >
            Export Excel
          </Button>
          {canEdit && (
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => handleOpenShipmentDialog()}
            >
              Add Shipment
            </Button>
          )}
        </Box>
      </Box>

      {/*Filters*/}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth>
              <InputLabel>Direction</InputLabel>
              <Select
                value={filters.direction}
                label="Direction"
                onChange={(e) => setFilters({ ...filters, direction: e.target.value })}
              >
                <MenuItem value="">All Directions</MenuItem>
                {SHIPMENT_DIRECTIONS.map(direction => (
                  <MenuItem key={direction.value} value={direction.value}>{direction.label}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth>
              <InputLabel>Status</InputLabel>
              <Select
                value={filters.status}
                label="Status"
                onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              >
                <MenuItem value="">All Statuses</MenuItem>
                {SHIPMENT_STATUSES.map(status => (
                  <MenuItem key={status.value} value={status.value}>{status.label}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth>
              <InputLabel>Company</InputLabel>
              <Select
                value={filters.company_id}
                label="Company"
                onChange={(e) => setFilters({ ...filters, company_id: e.target.value })}
              >
                <MenuItem value="">All Companies</MenuItem>
                {companies.map(company => (
                  <MenuItem key={company.id} value={company.id}>{company.name}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth>
              <InputLabel>Warehouse</InputLabel>
              <Select
                value={filters.warehouse_id}
                label="Warehouse"
                onChange={(e) => setFilters({ ...filters, warehouse_id: e.target.value })}
              >
                <MenuItem value="">All Warehouses</MenuItem>
                {warehouses.map(warehouse => (
                  <MenuItem key={warehouse.id} value={warehouse.id}>{warehouse.name}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
        </Grid>
      </Paper>

      {/*Shipments Table*/}
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Shipment Number</TableCell>
              <TableCell>Company</TableCell>
              <TableCell>Direction</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Planned Ship Date</TableCell>
              <TableCell>Arrival Date</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={7} align="center">
                  <CircularProgress />
                </TableCell>
              </TableRow>
            ) : shipments.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} align="center">
                  <Typography variant="body2" color="text.secondary">
                    No shipments found
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              shipments.map((shipment) => (
                <TableRow key={shipment.id}>
                  <TableCell>{shipment.shipment_number}</TableCell>
                  <TableCell>{shipment.companies?.name || 'N/A'}</TableCell>
                  <TableCell>
                    <Chip
                      label={SHIPMENT_DIRECTIONS.find(d => d.value === shipment.direction)?.label || shipment.direction}
                      size="small"
                      color={shipment.direction === 'inbound' ? 'primary' : 'success'}
                    />
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={SHIPMENT_STATUSES.find(s => s.value === shipment.status)?.label || shipment.status}
                      size="small"
                      color={
                        shipment.status === 'delivered' ? 'success' :
                        shipment.status === 'cancelled' ? 'error' :
                        'default'
                      }
                    />
                  </TableCell>
                  <TableCell>{formatDate(shipment.planned_ship_date)}</TableCell>
                  <TableCell>{formatDate(shipment.arrival_date)}</TableCell>
                  <TableCell>
                    <IconButton
                      size="small"
                      onClick={() => handleViewShipment(shipment)}
                      title="View Details"
                    >
                      <ViewIcon fontSize="small" />
                    </IconButton>
                    {canEdit && (
                      <>
                        <IconButton
                          size="small"
                          onClick={() => handleOpenShipmentDialog(shipment)}
                          title="Edit"
                        >
                          <EditIcon fontSize="small" />
                        </IconButton>
                        <IconButton
                          size="small"
                          onClick={() => handleDeleteShipment(shipment)}
                          color="error"
                          title="Delete"
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/*Shipment Dialog*/}
      <Dialog open={openShipmentDialog} onClose={handleCloseShipmentDialog} maxWidth="md" fullWidth>
        <DialogTitle>{editingShipment ? 'Edit Shipment' : 'Add Shipment'}</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth required>
                <InputLabel>Company *</InputLabel>
                <Select
                  value={shipmentFormData.company_id}
                  label="Company *"
                  onChange={(e) => setShipmentFormData({ ...shipmentFormData, company_id: e.target.value })}
                >
                  {companies.map(company => (
                    <MenuItem key={company.id} value={company.id}>{company.name}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth required>
                <InputLabel>Direction *</InputLabel>
                <Select
                  value={shipmentFormData.direction}
                  label="Direction *"
                  onChange={(e) => setShipmentFormData({ ...shipmentFormData, direction: e.target.value as any })}
                >
                  {SHIPMENT_DIRECTIONS.map(direction => (
                    <MenuItem key={direction.value} value={direction.value}>{direction.label}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Warehouse</InputLabel>
                <Select
                  value={shipmentFormData.warehouse_id}
                  label="Warehouse"
                  onChange={(e) => setShipmentFormData({ ...shipmentFormData, warehouse_id: e.target.value })}
                >
                  <MenuItem value="">None</MenuItem>
                  {warehouses.map(warehouse => (
                    <MenuItem key={warehouse.id} value={warehouse.id}>{warehouse.name}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Status</InputLabel>
                <Select
                  value={shipmentFormData.status}
                  label="Status"
                  onChange={(e) => setShipmentFormData({ ...shipmentFormData, status: e.target.value as any })}
                >
                  {SHIPMENT_STATUSES.map(status => (
                    <MenuItem key={status.value} value={status.value}>{status.label}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Planned Ship Date"
                type="date"
                value={shipmentFormData.planned_ship_date}
                onChange={(e) => setShipmentFormData({ ...shipmentFormData, planned_ship_date: e.target.value })}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Arrival Date"
                type="date"
                value={shipmentFormData.arrival_date}
                onChange={(e) => setShipmentFormData({ ...shipmentFormData, arrival_date: e.target.value })}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Reference Code"
                value={shipmentFormData.reference_code}
                onChange={(e) => setShipmentFormData({ ...shipmentFormData, reference_code: e.target.value })}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Notes"
                value={shipmentFormData.notes}
                onChange={(e) => setShipmentFormData({ ...shipmentFormData, notes: e.target.value })}
                multiline
                rows={3}
              />
            </Grid>
            
            {/* Cost Fields Section */}
            <Grid item xs={12}>
              <Typography variant="h6" sx={{ mt: 2, mb: 1 }}>Cost Information</Typography>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Freight Cost Amount"
                type="number"
                value={shipmentFormData.freight_cost_amount || ''}
                onChange={(e) => setShipmentFormData({ ...shipmentFormData, freight_cost_amount: e.target.value ? parseFloat(e.target.value) : undefined })}
                inputProps={{ step: 0.01, min: 0 }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Freight Currency</InputLabel>
                <Select
                  value={shipmentFormData.freight_cost_currency}
                  label="Freight Currency"
                  onChange={(e) => setShipmentFormData({ ...shipmentFormData, freight_cost_currency: e.target.value })}
                >
                  <MenuItem value="">None</MenuItem>
                  <MenuItem value="USD">USD</MenuItem>
                  <MenuItem value="KES">KES</MenuItem>
                  <MenuItem value="CNY">CNY</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            
            {/* Shipping Address Section (for outbound shipments) */}
            {shipmentFormData.direction === 'outbound' && (
              <>
                <Grid item xs={12}>
                  <Typography variant="h6" sx={{ mt: 2, mb: 1 }}>Shipping Address</Typography>
                </Grid>
                <Grid item xs={12}>
                  <TextField
                    fullWidth
                    label="Shipping Address"
                    value={shipmentFormData.shipping_address}
                    onChange={(e) => setShipmentFormData({ ...shipmentFormData, shipping_address: e.target.value })}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="City"
                    value={shipmentFormData.shipping_city}
                    onChange={(e) => setShipmentFormData({ ...shipmentFormData, shipping_city: e.target.value })}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Country"
                    value={shipmentFormData.shipping_country}
                    onChange={(e) => setShipmentFormData({ ...shipmentFormData, shipping_country: e.target.value })}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Postal Code"
                    value={shipmentFormData.shipping_postal_code}
                    onChange={(e) => setShipmentFormData({ ...shipmentFormData, shipping_postal_code: e.target.value })}
                  />
                </Grid>
              </>
            )}
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseShipmentDialog}>Cancel</Button>
          <Button
            onClick={handleSubmitShipment}
            variant="contained"
            disabled={!shipmentFormData.company_id || !shipmentFormData.direction}
          >
            {editingShipment ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default ShipmentsPage;
